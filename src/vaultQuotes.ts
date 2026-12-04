import { App, TFile, normalizePath } from "obsidian";
import { extractExercisesFromSentence, splitIntoSentencesWithContext } from "./patternExtractor";
import { GrammarExercise } from "./types";

interface QuotesCache {
  path: string;
  mtime: number;
  exercises: GrammarExercise[];
}

let cache: QuotesCache | null = null;

function extractBalancedField(line: string, fieldName: string): string | null {
  const markers: Array<{ open: string; close: string; token: string }> = [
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

    if (depth === 0) {
      return line.slice(startIdx + token.length, i - 1).trim();
    }
  }

  return null;
}

function cleanBookTitle(raw: string | null): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw.trim();

  // Extract display text from [[Path/Book#cfi|Display]] or [[Book]]
  const wikiMatch = /^\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]$/.exec(cleaned);
  if (wikiMatch) {
    cleaned = (wikiMatch[2] || wikiMatch[1]).trim();
  }

  const slashIdx = cleaned.lastIndexOf("/");
  if (slashIdx >= 0) {
    cleaned = cleaned.slice(slashIdx + 1);
  }

  cleaned = cleaned.replace(/\.(epub|md)$/i, "").trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

function decodeInline(value: string): string {
  return value.replace(/⟩/g, ")").replace(/⟨/g, "(").trim();
}

function extractLinkPath(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const wikiMatch = /^\[\[([^\]|#]+)/.exec(decodeInline(raw));
  const path = wikiMatch ? wikiMatch[1].trim() : "";
  return path.length > 0 ? path : undefined;
}

function extractCfi(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const cfi = decodeInline(raw);
  return cfi.startsWith("epubcfi(") && cfi.endsWith(")") ? cfi : undefined;
}

export async function loadQuoteExercises(
  app: App,
  quotesFilePath: string
): Promise<GrammarExercise[]> {
  const normalized = normalizePath(quotesFilePath.trim());
  if (!normalized) {
    cache = null;
    return [];
  }

  const file = app.vault.getAbstractFileByPath(normalized);
  if (!(file instanceof TFile)) {
    cache = null;
    return [];
  }

  const mtime = file.stat.mtime;
  if (cache && cache.path === normalized && cache.mtime === mtime) {
    return cache.exercises;
  }

  const content = await app.vault.cachedRead(file);
  const lines = content.split(/\r?\n/);

  const exercises: GrammarExercise[] = [];
  const seenIds = new Set<string>();

  for (const line of lines) {
    if (!line.includes("цитата::")) continue;

    const quoteRaw = extractBalancedField(line, "цитата");
    if (!quoteRaw) continue;

    const bookLink = extractBalancedField(line, "книга_ссылка");
    const bookTitle =
      cleanBookTitle(extractBalancedField(line, "книга")) ?? cleanBookTitle(bookLink);
    const sourceBookPath = extractLinkPath(bookLink);
    const sourceCfi = extractCfi(extractBalancedField(line, "позиция"));

    const units = splitIntoSentencesWithContext(quoteRaw);
    for (const unit of units) {
      const extracted = extractExercisesFromSentence(unit.sentence, bookTitle, {
        contextBefore: unit.contextBefore,
        contextAfter: unit.contextAfter,
        sourceCfi,
        sourceBookPath,
        origin: "quote"
      });
      for (const ex of extracted) {
        if (!seenIds.has(ex.id)) {
          seenIds.add(ex.id);
          exercises.push(ex);
        }
      }
    }
  }

  cache = { path: normalized, mtime, exercises };
  return exercises;
}

export function clearQuotesCache(): void {
  cache = null;
}