import { App, TFile, normalizePath } from "obsidian";
import { GrammarExercise } from "./types";

export const AI_BOOK_PACK_PATH = "_system/book-grammar-ai.json";

const AI_TYPES = new Set(["nuance", "proofread", "chunks", "error"]);

export interface AiPackStatus {
  exists: boolean;
  count: number;
  updatedAt: string;
}

interface AiPackCache {
  mtime: number;
  items: unknown[];
  updatedAt: string;
}

let cache: AiPackCache | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function strArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  return items.length === value.length ? items.map((v) => v.trim()) : undefined;
}

function sanitize(raw: unknown, topicIds: ReadonlySet<string>): GrammarExercise | null {
  if (!isRecord(raw)) return null;

  const id = str(raw.id);
  const type = str(raw.type);
  const topicId = str(raw.topicId);
  const prompt = str(raw.prompt);
  const explanation = str(raw.explanation);
  if (!id || !type || !AI_TYPES.has(type) || !topicId || !prompt || !explanation) return null;
  if (!topicIds.has(topicId)) return null;

  const exercise: GrammarExercise = {
    id,
    topicId,
    type: type as GrammarExercise["type"],
    prompt,
    answer: str(raw.answer) ?? "",
    explanation,
    hint: str(raw.hint),
    sourceBook: str(raw.sourceBook),
    sourceBookPath: str(raw.sourceBookPath),
    sourceCfi: str(raw.sourceCfi),
    origin: "ai-book"
  };

  if (type === "nuance") {
    const pair = strArray(raw.pair);
    const options = strArray(raw.options);
    if (!pair || pair.length !== 2 || !options || options.length < 2 || options.length > 3) return null;
    if (!options.includes(exercise.answer)) return null;
    exercise.pair = [pair[0], pair[1]];
    exercise.options = options;
    return exercise;
  }

  if (type === "chunks") {
    const chunks = strArray(raw.chunks);
    if (!chunks || chunks.length < 3) return null;
    exercise.chunks = chunks;
    exercise.answer = chunks.join(" ");
    return exercise;
  }

  const words = prompt.split(/\s+/);

  if (type === "error") {
    const idx = raw.errorWordIndex;
    const options = strArray(raw.options);
    if (typeof idx !== "number" || !Number.isInteger(idx) || idx < 0 || idx >= words.length) return null;
    if (!options || !options.includes(exercise.answer)) return null;
    exercise.errorWordIndex = idx;
    exercise.options = options;
    return exercise;
  }

  if (!Array.isArray(raw.fixes) || raw.fixes.length === 0) return null;
  const fixes = [];
  for (const fix of raw.fixes) {
    if (!isRecord(fix)) return null;
    const wordIndex = fix.wordIndex;
    const options = strArray(fix.options);
    const answer = str(fix.answer);
    if (typeof wordIndex !== "number" || !Number.isInteger(wordIndex)) return null;
    if (wordIndex < 0 || wordIndex >= words.length) return null;
    if (!options || !answer || !options.includes(answer)) return null;
    fixes.push({ wordIndex, options, answer, explanation: str(fix.explanation) ?? "" });
  }
  exercise.fixes = fixes;
  exercise.answer = exercise.answer || fixes.map((f) => f.answer).join(" / ");
  return exercise;
}

export async function loadAiBookExercises(
  app: App,
  topicIds: ReadonlySet<string>
): Promise<{ exercises: GrammarExercise[]; status: AiPackStatus }> {
  const file = app.vault.getAbstractFileByPath(normalizePath(AI_BOOK_PACK_PATH));
  if (!(file instanceof TFile)) {
    cache = null;
    return { exercises: [], status: { exists: false, count: 0, updatedAt: "" } };
  }

  if (!cache || cache.mtime !== file.stat.mtime) {
    let items: unknown[] = [];
    let updatedAt = "";
    try {
      const parsed: unknown = JSON.parse(await app.vault.cachedRead(file));
      if (Array.isArray(parsed)) {
        items = parsed;
      } else if (isRecord(parsed) && Array.isArray(parsed.exercises)) {
        items = parsed.exercises;
        updatedAt = typeof parsed.updatedAt === "string" ? parsed.updatedAt : "";
      }
    } catch (err) {
      console.error("[my-grammar-trainer] Failed to parse book-grammar-ai.json:", err);
    }
    cache = { mtime: file.stat.mtime, items, updatedAt };
  }

  const exercises: GrammarExercise[] = [];
  const seen = new Set<string>();
  for (const item of cache.items) {
    const ex = sanitize(item, topicIds);
    if (ex && !seen.has(ex.id)) {
      seen.add(ex.id);
      exercises.push(ex);
    }
  }

  return {
    exercises,
    status: { exists: true, count: exercises.length, updatedAt: cache.updatedAt }
  };
}
