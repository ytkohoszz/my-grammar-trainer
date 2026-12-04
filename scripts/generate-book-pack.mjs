#!/usr/bin/env node
/**
 * Offline generator of deep book-based grammar exercises (nuance, proofread, chunks, error).
 *
 * Reads English quotes from the vault ("Знания/Цитаты из книг.md"), asks an LLM for strict JSON
 * exercises bound to existing topics of packs/grammar-pack.json and appends the validated result
 * to "<vault>/_system/book-grammar-ai.json". The plugin picks that file up on desktop and mobile.
 *
 * Usage:
 *   node scripts/generate-book-pack.mjs --vault "D:/Vault" [--quotes "Знания/Цитаты из книг.md"]
 *        [--out "_system/book-grammar-ai.json"] [--limit 10] [--dry-run]
 *
 * Environment (the key is never printed or stored):
 *   LLM_API_KEY   API key (required unless --dry-run)
 *   LLM_API_URL   OpenAI-compatible base or chat/completions URL, or Gemini endpoint
 *                 (default: https://api.openai.com/v1/chat/completions)
 *   LLM_MODEL     model name (default: gpt-4o-mini; for Gemini e.g. gemini-1.5-flash)
 *   VAULT_PATH, QUOTES_PATH — optional alternatives to --vault / --quotes
 */

import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");

const DEFAULT_QUOTES = "Знания/Цитаты из книг.md";
const DEFAULT_OUT = "_system/book-grammar-ai.json";
const DEFAULT_LIMIT = 10;
const MAX_QUOTE_CHARS = 700;
const MAX_PER_QUOTE = 4;
const REQUEST_TIMEOUT_MS = 90_000;
const FILE_VERSION = 1;
const ALLOWED_TYPES = new Set(["nuance", "proofread", "chunks", "error"]);

// ---------- CLI ----------

function parseArgs(argv) {
  const args = { flags: new Set(), values: {} };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args.flags.add(key);
    } else {
      args.values[key] = next;
      i++;
    }
  }
  return args;
}

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

// ---------- text helpers ----------

const hasCyrillic = (text) => /[а-яёА-ЯЁ]/.test(text);
const decodeInline = (text) => text.replace(/⟩/g, ")").replace(/⟨/g, "(").trim();

function normText(text) {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9']+/g, " ")
    .trim();
}

function stripWord(token) {
  return normText(token);
}

function quoteHash(text) {
  return createHash("sha1").update(normText(text)).digest("hex").slice(0, 10);
}

function isLikelyEnglish(text) {
  if (hasCyrillic(text) || /https?:\/\/|www\./i.test(text)) return false;
  const letters = text.match(/\p{L}/gu);
  if (!letters || letters.length < 30) return false;
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  return latin / letters.length >= 0.9;
}

// ---------- quotes file ----------

function extractBalancedField(line, fieldName) {
  const markers = [
    { open: "(", close: ")", token: `(${fieldName}::` },
    { open: "[", close: "]", token: `[${fieldName}::` }
  ];
  for (const { open, close, token } of markers) {
    const startIdx = line.indexOf(token);
    if (startIdx < 0) continue;
    let depth = 1;
    let i = startIdx + token.length;
    while (i < line.length && depth > 0) {
      const ch = line[i];
      if (ch === open) depth++;
      else if (ch === close) depth--;
      i++;
    }
    if (depth === 0) return line.slice(startIdx + token.length, i - 1).trim();
  }
  return null;
}

function cleanBookTitle(raw) {
  if (!raw) return undefined;
  let cleaned = decodeInline(raw);
  const wiki = /^\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]$/.exec(cleaned);
  if (wiki) cleaned = (wiki[2] || wiki[1]).trim();
  const slash = cleaned.lastIndexOf("/");
  if (slash >= 0) cleaned = cleaned.slice(slash + 1);
  cleaned = cleaned.replace(/\.(epub|md)$/i, "").trim();
  return cleaned || undefined;
}

function linkPath(raw) {
  if (!raw) return undefined;
  const wiki = /^\[\[([^\]|#]+)/.exec(decodeInline(raw));
  return wiki ? wiki[1].trim() : undefined;
}

function parseQuotes(content) {
  const quotes = [];
  const seen = new Set();
  for (const line of content.split(/\r?\n/)) {
    if (!line.includes("цитата::")) continue;
    const raw = extractBalancedField(line, "цитата");
    if (!raw) continue;

    const text = decodeInline(raw).replace(/\s+/g, " ").trim();
    if (!isLikelyEnglish(text)) continue;

    const hash = quoteHash(text);
    if (seen.has(hash)) continue;
    seen.add(hash);

    const bookLink = extractBalancedField(line, "книга_ссылка");
    const cfiRaw = extractBalancedField(line, "позиция");
    const cfi = cfiRaw ? decodeInline(cfiRaw) : "";

    quotes.push({
      hash,
      text: text.slice(0, MAX_QUOTE_CHARS),
      book: cleanBookTitle(extractBalancedField(line, "книга")) ?? cleanBookTitle(bookLink),
      bookPath: linkPath(bookLink),
      cfi: cfi.startsWith("epubcfi(") && cfi.endsWith(")") ? cfi : undefined
    });
  }
  return quotes;
}

// ---------- output file ----------

async function readStore(filePath) {
  if (!existsSync(filePath)) {
    return { version: FILE_VERSION, updatedAt: "", processed: [], exercises: [] };
  }
  const raw = await readFile(filePath, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    // Refuse to overwrite a file we cannot read: it may hold hand-made data
    fail(`${filePath} is not valid JSON (${err.message}). Fix or move it first.`);
  }
  if (Array.isArray(parsed)) {
    return { version: FILE_VERSION, updatedAt: "", processed: [], exercises: parsed };
  }
  return {
    version: FILE_VERSION,
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    processed: Array.isArray(parsed.processed) ? parsed.processed.filter((x) => typeof x === "string") : [],
    exercises: Array.isArray(parsed.exercises) ? parsed.exercises : []
  };
}

async function writeStore(filePath, store) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  store.updatedAt = new Date().toISOString();
  await writeFile(tmp, JSON.stringify(store, null, 2), "utf8");
  await rename(tmp, filePath);
}

// ---------- LLM ----------

function resolveLlmConfig() {
  const apiKey = process.env.LLM_API_KEY ?? "";
  const model = process.env.LLM_MODEL ?? "gpt-4o-mini";
  let url = (process.env.LLM_API_URL ?? "https://api.openai.com/v1/chat/completions").trim();
  const isGemini = /generativelanguage\.googleapis\.com/i.test(url);

  if (isGemini) {
    if (!/:generateContent/i.test(url)) {
      url = `${url.replace(/\/+$/, "").replace(/\/models\/[^/]+$/, "")}/models/${model}:generateContent`;
    }
  } else if (!/\/chat\/completions\/?$/i.test(url)) {
    url = `${url.replace(/\/+$/, "")}/chat/completions`;
  }
  return { apiKey, model, url, isGemini };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function postJson(url, headers, body) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      const text = await response.text();
      if (response.ok) return JSON.parse(text);
      const error = new Error(`HTTP ${response.status}: ${text.slice(0, 300)}`);
      error.status = response.status;
      if (response.status === 429 || response.status >= 500) {
        lastError = error;
        await sleep(1500 * attempt);
        continue;
      }
      throw error;
    } catch (err) {
      if (err.status && err.status < 500 && err.status !== 429) throw err;
      lastError = err;
      await sleep(1500 * attempt);
    }
  }
  throw lastError;
}

async function callLlm(config, systemPrompt, userPrompt) {
  if (config.isGemini) {
    const data = await postJson(
      config.url,
      { "x-goog-api-key": config.apiKey },
      {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.4, responseMimeType: "application/json" }
      }
    );
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    return parts.map((p) => p.text ?? "").join("");
  }

  const headers = { Authorization: `Bearer ${config.apiKey}` };
  const body = {
    model: config.model,
    temperature: 0.4,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt }
    ]
  };

  let data;
  try {
    data = await postJson(config.url, headers, { ...body, response_format: { type: "json_object" } });
  } catch (err) {
    // Some OpenAI-compatible servers reject response_format; the prompt still demands strict JSON
    if (err.status === 400) data = await postJson(config.url, headers, body);
    else throw err;
  }
  return data?.choices?.[0]?.message?.content ?? "";
}

function extractJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(cleaned);
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.exercises)) return parsed.exercises;
  throw new Error("Response has no 'exercises' array");
}

// ---------- prompts ----------

function buildSystemPrompt(topics) {
  const topicList = topics.map((t) => `${t.id} | ${t.level} | ${t.title}`).join("\n");
  return `You are a CEFR B2-C1 English grammar item writer for Russian-speaking learners.
From ONE book quote, write 2-${MAX_PER_QUOTE} deep grammar exercises that use the quote's real language.
Answer with strict JSON only: {"exercises":[ ... ]}. No markdown, no comments.

Every exercise has: "type", "topicId", "prompt", "explanation" (1-2 short sentences in RUSSIAN).
"topicId" MUST be one of these ids (id | level | title):
${topicList}

Allowed types and their exact shapes:
1. "nuance": two near-identical English sentences differing in meaning.
   {"type":"nuance","topicId":"...","prompt":"<short question in Russian>","pair":["<A>","<B>"],"options":["<Russian answer>","<Russian answer>"],"answer":"<exactly one of options>","explanation":"..."}
   2-3 options. Sentence A should be based on the quote.
2. "chunks": rebuild one sentence of the quote from 4-6 meaningful phrase blocks (not single words), in the ORIGINAL order.
   {"type":"chunks","topicId":"...","prompt":"Собери фразу","hint":"<short Russian hint about the construction>","chunks":["...","..."],"answer":"<chunks joined with single spaces>","explanation":"..."}
   The answer MUST be copied verbatim from the quote.
3. "proofread": a 1-3 sentence English text based on the quote with 1-2 deliberate grammar errors.
   {"type":"proofread","topicId":"...","prompt":"<text with errors>","fixes":[{"wordIndex":<0-based index of the wrong word when the prompt is split by whitespace>,"options":["<correct>","<wrong>","<wrong>"],"answer":"<correct>","explanation":"<Russian>"}],"answer":"<answers joined with ' / '>","explanation":"..."}
4. "error": one English sentence from the quote with ONE wrong word.
   {"type":"error","topicId":"...","prompt":"<sentence with the wrong word>","errorWordIndex":<0-based>,"options":["<correct>","<wrong>","<wrong>"],"answer":"<correct word>","explanation":"..."}
Pick topics that really match the grammar in the quote. Never invent topic ids. Never add other fields.`;
}

// ---------- validation ----------

function isString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function uniqueStrings(value) {
  if (!Array.isArray(value)) return null;
  const items = value.filter(isString).map((s) => s.trim());
  return new Set(items.map((s) => s.toLowerCase())).size === items.length ? items : null;
}

function validateExercise(raw, topicIds, quote) {
  if (!raw || typeof raw !== "object") return "not an object";
  const type = raw.type;
  if (!ALLOWED_TYPES.has(type)) return `unsupported type "${type}"`;
  if (!isString(raw.topicId) || !topicIds.has(raw.topicId.trim())) return `unknown topicId "${raw.topicId}"`;
  if (!isString(raw.explanation) || !hasCyrillic(raw.explanation) || raw.explanation.length > 500) {
    return "explanation must be a short Russian text";
  }

  const base = { type, topicId: raw.topicId.trim(), explanation: raw.explanation.trim() };

  if (type === "nuance") {
    const pair = Array.isArray(raw.pair) && raw.pair.length === 2 ? raw.pair.map((s) => String(s).trim()) : null;
    if (!pair || pair.some((s) => s.length < 8 || s.length > 220 || hasCyrillic(s))) return "bad pair";
    if (normText(pair[0]) === normText(pair[1])) return "pair sentences are identical";
    const options = uniqueStrings(raw.options);
    if (!options || options.length < 2 || options.length > 3) return "need 2-3 unique options";
    const answer = options.find((o) => o.toLowerCase() === String(raw.answer ?? "").trim().toLowerCase());
    if (!answer) return "answer is not one of options";
    if (!isString(raw.prompt) || !hasCyrillic(raw.prompt)) return "prompt must be a Russian question";
    return { ...base, prompt: raw.prompt.trim(), pair, options, answer };
  }

  if (type === "chunks") {
    const chunks = Array.isArray(raw.chunks) ? raw.chunks.map((s) => String(s).trim()) : null;
    if (!chunks || chunks.length < 4 || chunks.length > 6 || chunks.some((c) => !c)) return "need 4-6 chunks";
    const answer = chunks.join(" ");
    if (isString(raw.answer) && normText(raw.answer) !== normText(answer)) return "answer differs from chunks";
    if (hasCyrillic(answer)) return "chunks must be English";
    if (!normText(quote.text).includes(normText(answer))) return "sentence is not taken from the quote";
    return {
      ...base,
      prompt: "Собери фразу",
      hint: isString(raw.hint) && hasCyrillic(raw.hint) ? raw.hint.trim() : undefined,
      chunks,
      answer
    };
  }

  if (!isString(raw.prompt) || hasCyrillic(raw.prompt) || raw.prompt.length < 20 || raw.prompt.length > 500) {
    return "prompt must be an English text";
  }
  const prompt = raw.prompt.trim().replace(/\s+/g, " ");
  const words = prompt.split(" ");

  if (type === "error") {
    const idx = raw.errorWordIndex;
    if (!Number.isInteger(idx) || idx < 0 || idx >= words.length) return "errorWordIndex out of range";
    const options = uniqueStrings(raw.options);
    if (!options || options.length < 3 || options.length > 4) return "need 3-4 unique options";
    const answer = options.find((o) => o.toLowerCase() === String(raw.answer ?? "").trim().toLowerCase());
    if (!answer) return "answer is not one of options";
    if (stripWord(words[idx]) === normText(answer)) return "marked word is already correct";
    return { ...base, prompt, errorWordIndex: idx, options, answer };
  }

  // proofread
  if (!Array.isArray(raw.fixes) || raw.fixes.length < 1 || raw.fixes.length > 3) return "need 1-3 fixes";
  const fixes = [];
  const usedIdx = new Set();
  for (const fix of raw.fixes) {
    const idx = fix?.wordIndex;
    if (!Number.isInteger(idx) || idx < 0 || idx >= words.length || usedIdx.has(idx)) return "bad fix wordIndex";
    const options = uniqueStrings(fix.options);
    if (!options || options.length < 2 || options.length > 4) return "bad fix options";
    const answer = options.find((o) => o.toLowerCase() === String(fix.answer ?? "").trim().toLowerCase());
    if (!answer) return "fix answer is not one of options";
    if (stripWord(words[idx]) === normText(answer)) return "fixed word is already correct";
    if (!isString(fix.explanation) || !hasCyrillic(fix.explanation)) return "fix explanation must be Russian";
    usedIdx.add(idx);
    fixes.push({ wordIndex: idx, options, answer, explanation: fix.explanation.trim() });
  }
  return { ...base, prompt, fixes, answer: fixes.map((f) => f.answer).join(" / ") };
}

// ---------- main ----------

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.flags.has("help") || args.flags.has("h")) {
    console.log("See the header of scripts/generate-book-pack.mjs for usage.");
    return;
  }

  const dryRun = args.flags.has("dry-run");
  const vault = path.resolve(args.values.vault ?? process.env.VAULT_PATH ?? process.cwd());
  const quotesRel = args.values.quotes ?? process.env.QUOTES_PATH ?? DEFAULT_QUOTES;
  const outRel = args.values.out ?? DEFAULT_OUT;
  const limit = Math.max(1, Number.parseInt(args.values.limit ?? "", 10) || DEFAULT_LIMIT);

  const quotesPath = path.isAbsolute(quotesRel) ? quotesRel : path.join(vault, quotesRel);
  const outPath = path.isAbsolute(outRel) ? outRel : path.join(vault, outRel);

  if (!existsSync(quotesPath)) fail(`Quotes file not found: ${quotesPath}`);

  const pack = JSON.parse(await readFile(path.join(REPO_ROOT, "packs", "grammar-pack.json"), "utf8"));
  const topics = pack.topics.map(({ id, title, level }) => ({ id, title, level }));
  const topicIds = new Set(topics.map((t) => t.id));

  const store = await readStore(outPath);
  const processed = new Set(store.processed);
  for (const ex of store.exercises) {
    const match = /^ai-([0-9a-f]{10})-/.exec(String(ex?.id ?? ""));
    if (match) processed.add(match[1]);
  }

  const allQuotes = parseQuotes(await readFile(quotesPath, "utf8"));
  // Newest quotes are appended to the end of the file, so process them first
  const fresh = allQuotes.filter((q) => !processed.has(q.hash)).reverse();
  const batch = fresh.slice(0, limit);

  console.log(`Quotes: ${allQuotes.length} English, ${fresh.length} new, processing ${batch.length}`);
  if (batch.length === 0) return;
  if (dryRun) {
    for (const q of batch) console.log(`- [${q.book ?? "?"}] ${q.text.slice(0, 90)}`);
    console.log("Dry run: nothing was sent or written.");
    return;
  }

  const config = resolveLlmConfig();
  if (!config.apiKey) fail("LLM_API_KEY is not set");

  const systemPrompt = buildSystemPrompt(topics);
  const existingIds = new Set(store.exercises.map((e) => e?.id));
  let added = 0;
  let rejected = 0;

  for (const [n, quote] of batch.entries()) {
    process.stdout.write(`[${n + 1}/${batch.length}] ${quote.text.slice(0, 60)}… `);
    try {
      const reply = await callLlm(
        config,
        systemPrompt,
        `Book: ${quote.book ?? "unknown"}\nQuote:\n"""${quote.text}"""`
      );
      const items = extractJson(reply).slice(0, MAX_PER_QUOTE);

      let accepted = 0;
      for (const item of items) {
        const result = validateExercise(item, topicIds, quote);
        if (typeof result === "string") {
          rejected++;
          console.log(`\n  rejected: ${result}`);
          continue;
        }
        const id = `ai-${quote.hash}-${accepted + 1}`;
        if (existingIds.has(id)) continue;
        existingIds.add(id);
        accepted++;
        store.exercises.push({
          id,
          ...result,
          sourceBook: quote.book,
          sourceBookPath: quote.bookPath,
          sourceCfi: quote.cfi,
          origin: "ai-book"
        });
      }

      store.processed = [...new Set([...store.processed, quote.hash])];
      await writeStore(outPath, store);
      added += accepted;
      console.log(`+${accepted}`);
    } catch (err) {
      // Not marked as processed, so the quote is retried on the next run
      console.log(`failed: ${err.message}`);
    }
    await sleep(400);
  }

  console.log(`Done: ${added} added, ${rejected} rejected. Total in file: ${store.exercises.length}`);
  console.log(`File: ${outPath}`);
}

main().catch((err) => fail(err.message));
