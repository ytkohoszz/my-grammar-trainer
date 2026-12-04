import { strFromU8, unzipSync } from "fflate";
import { App, TFile, normalizePath } from "obsidian";
import { extractExercisesFromSentence, splitIntoSentencesWithContext } from "./patternExtractor";
import { GrammarExercise } from "./types";

const CACHE_PATH = "_system/grammar-books-cache.json";
const CACHE_VERSION = 1;
// Bump when extraction output changes so stale books are re-parsed without dropping the old cache
const EXTRACTOR_VERSION = 3;
const MAX_EPUB_BYTES = 40 * 1024 * 1024;
const MAX_EXERCISES_PER_BOOK = 40;
const MAX_PER_TOPIC_PER_BOOK = 4;
const SPOILER_BUFFER_PCT = 5;

interface CachedBookEntry {
  epubPath: string;
  mtime: number;
  progressPct: number;
  status: string;
  title: string;
  extractor?: number;
  exercises: GrammarExercise[];
}

interface BooksCacheFile {
  version: number;
  updatedAt: number;
  books: Record<string, CachedBookEntry>;
}

interface BookCandidate {
  notePath: string;
  epubFile: TFile;
  title: string;
  status: "читаю" | "прочитано";
  progressPct: number;
}

export interface EpubSyncResult {
  exercises: GrammarExercise[];
  parsedBooks: number;
  totalBooks: number;
}

function parseProgressPct(fm: Record<string, unknown>, status: string): number {
  if (status === "прочитано") return 100;

  const rawProgress = fm["прогресс"];
  let pct: number | null = null;

  if (typeof rawProgress === "number" && Number.isFinite(rawProgress)) {
    pct = rawProgress;
  } else if (typeof rawProgress === "string") {
    const cleaned = rawProgress.replace("%", "").replace(",", ".").trim();
    const num = Number(cleaned);
    if (Number.isFinite(num)) pct = num;
  }

  const readPages = Number(fm["прочитано"]);
  const totalPages = Number(fm["страниц"]);
  const ratioPct =
    Number.isFinite(readPages) &&
    Number.isFinite(totalPages) &&
    totalPages > 0 &&
    readPages >= 0
      ? (readPages / totalPages) * 100
      : null;

  if (pct !== null) {
    // Handle fraction format (e.g. 0.45 instead of 45)
    if (pct > 0 && pct <= 1 && (ratioPct === null || ratioPct > 5)) {
      pct = pct * 100;
    }
    return Math.max(0, Math.min(100, Math.round(pct)));
  }

  if (ratioPct !== null) {
    return Math.max(0, Math.min(100, Math.round(ratioPct)));
  }

  return 0;
}

function extractLinkTarget(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const wikiMatch = /^\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]$/.exec(trimmed);
  if (wikiMatch) {
    return wikiMatch[1].trim();
  }
  return trimmed;
}

function collectBookCandidates(app: App, booksFolderPath: string): BookCandidate[] {
  const folderPrefix = normalizePath(booksFolderPath.trim()).replace(/\/+$/, "");
  if (!folderPrefix) return [];

  const mdFiles = app.vault
    .getMarkdownFiles()
    .filter((f) => f.path.startsWith(`${folderPrefix}/`));

  const candidates: BookCandidate[] = [];

  for (const mdFile of mdFiles) {
    const fm = app.metadataCache.getFileCache(mdFile)?.frontmatter as
      | Record<string, unknown>
      | undefined;
    if (!fm) continue;

    const rawStatus =
      typeof fm["статус"] === "string" ? fm["статус"].trim().toLowerCase() : "";
    if (rawStatus !== "читаю" && rawStatus !== "прочитано") continue;

    const linkTarget = extractLinkTarget(fm["книга"]);
    if (!linkTarget) continue;

    const resolved = app.metadataCache.getFirstLinkpathDest(linkTarget, mdFile.path);
    if (!(resolved instanceof TFile) || resolved.extension.toLowerCase() !== "epub") {
      continue;
    }

    const title =
      typeof fm["название"] === "string" && fm["название"].trim().length > 0
        ? fm["название"].trim()
        : mdFile.basename;

    const progressPct = parseProgressPct(fm, rawStatus);

    candidates.push({
      notePath: mdFile.path,
      epubFile: resolved,
      title,
      status: rawStatus,
      progressPct
    });
  }

  return candidates;
}

function normalizeZipPath(path: string): string {
  const parts = path.replace(/\\/g, "/").replace(/^\/+/, "").split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join("/");
}

function resolveZipPath(baseDir: string, href: string): string {
  const withoutHash = href.split("#")[0];
  let decoded = withoutHash;
  try {
    decoded = decodeURIComponent(withoutHash);
  } catch {
    // Keep original if malformed URI encoding
  }
  const combined = baseDir ? `${baseDir}/${decoded}` : decoded;
  return normalizeZipPath(combined);
}

function parseOpfSpine(containerXml: string, metaEntries: Record<string, Uint8Array>): string[] {
  let opfPath: string | null = null;

  try {
    const doc = new DOMParser().parseFromString(containerXml, "text/xml");
    const rootfile = doc.getElementsByTagName("rootfile")[0];
    opfPath = rootfile?.getAttribute("full-path") ?? null;
  } catch {
    // Fallback to regex below
  }

  if (!opfPath) {
    const m = /full-path\s*=\s*["']([^"']+)["']/i.exec(containerXml);
    opfPath = m ? m[1] : null;
  }

  const normalizedOpf = opfPath ? normalizeZipPath(opfPath) : null;
  const opfKey = Object.keys(metaEntries).find((key) => {
    const norm = normalizeZipPath(key);
    return normalizedOpf
      ? norm.toLowerCase() === normalizedOpf.toLowerCase()
      : /\.opf$/i.test(norm);
  });
  if (!opfKey) return [];

  const opfXml = strFromU8(metaEntries[opfKey]);
  const slashIdx = opfKey.lastIndexOf("/");
  const baseDir = slashIdx >= 0 ? opfKey.slice(0, slashIdx) : "";

  const manifest = new Map<string, { href: string; mediaType: string }>();
  const spineIds: string[] = [];

  try {
    const doc = new DOMParser().parseFromString(opfXml, "text/xml");
    const items = Array.from(doc.getElementsByTagName("item"));
    for (const item of items) {
      const id = item.getAttribute("id");
      const href = item.getAttribute("href");
      const mediaType = item.getAttribute("media-type") ?? "";
      if (id && href) {
        manifest.set(id, { href, mediaType });
      }
    }

    const itemrefs = Array.from(doc.getElementsByTagName("itemref"));
    for (const ref of itemrefs) {
      if (ref.getAttribute("linear") === "no") continue;
      const idref = ref.getAttribute("idref");
      if (idref) spineIds.push(idref);
    }
  } catch {
    return [];
  }

  const paths: string[] = [];
  for (const id of spineIds) {
    const entry = manifest.get(id);
    if (!entry) continue;
    const isHtml =
      entry.mediaType.toLowerCase().includes("html") ||
      /\.(x?html?|htm)$/i.test(entry.href);
    if (!isHtml) continue;
    paths.push(resolveZipPath(baseDir, entry.href));
  }

  return paths;
}

function decodeHtmlEntities(text: string): string {
  const named: Record<string, string> = {
    nbsp: " ",
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    rsquo: "'",
    lsquo: "'",
    ldquo: '"',
    rdquo: '"',
    mdash: " — ",
    ndash: " – ",
    hellip: "..."
  };

  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    const lower = code.toLowerCase();
    if (lower in named) return named[lower];
    if (lower.startsWith("#x")) {
      const cp = parseInt(lower.slice(2), 16);
      if (Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff) {
        try {
          return String.fromCodePoint(cp);
        } catch {
          return " ";
        }
      }
    } else if (lower.startsWith("#")) {
      const cp = parseInt(lower.slice(1), 10);
      if (Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff) {
        try {
          return String.fromCodePoint(cp);
        } catch {
          return " ";
        }
      }
    }
    return match;
  });
}

function extractTextFromHtml(html: string): string {
  const withoutNoise = html
    .replace(/<head[\s\S]*?<\/head>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ");

  const withBreaks = withoutNoise.replace(
    /<\/?(?:p|div|br|li|blockquote|h[1-6]|tr|section|article)[^>]*>/gi,
    "\n"
  );

  return decodeHtmlEntities(withBreaks.replace(/<[^>]+>/g, " "));
}

async function extractExercisesFromEpub(
  app: App,
  candidate: BookCandidate
): Promise<GrammarExercise[]> {
  if (candidate.epubFile.stat.size > MAX_EPUB_BYTES) {
    return [];
  }

  const isFinished = candidate.status === "прочитано" || candidate.progressPct >= 98;
  const safePct = isFinished
    ? 100
    : Math.max(0, candidate.progressPct - SPOILER_BUFFER_PCT);

  if (!isFinished && safePct <= 0) {
    return [];
  }

  const buffer = await app.vault.readBinary(candidate.epubFile);
  const bytes = new Uint8Array(buffer);

  // Pass 1: unpack only container.xml and *.opf metadata
  const metaEntries = unzipSync(bytes, {
    filter: (file) =>
      /container\.xml$/i.test(file.name) || /\.opf$/i.test(file.name)
  });

  const containerKey = Object.keys(metaEntries).find((k) =>
    /container\.xml$/i.test(k)
  );
  if (!containerKey) return [];

  const spinePaths = parseOpfSpine(strFromU8(metaEntries[containerKey]), metaEntries);
  if (spinePaths.length === 0) return [];

  const allowedCount = isFinished
    ? spinePaths.length
    : Math.floor(spinePaths.length * (safePct / 100));

  if (allowedCount <= 0) return [];

  const allowedPaths = spinePaths.slice(0, allowedCount);
  const wantedLower = new Set(allowedPaths.map((p) => p.toLowerCase()));

  // Pass 2: unpack only read XHTML chapters (skipping images, fonts, CSS, unread chapters)
  const chapterEntries = unzipSync(bytes, {
    filter: (file) => wantedLower.has(normalizeZipPath(file.name).toLowerCase())
  });

  const entryByLower = new Map<string, Uint8Array>();
  for (const [name, data] of Object.entries(chapterEntries)) {
    entryByLower.set(normalizeZipPath(name).toLowerCase(), data);
  }

  const result: GrammarExercise[] = [];
  const seenIds = new Set<string>();
  const topicCounts = new Map<string, number>();
  const perChapterCap = Math.max(
    3,
    Math.ceil(MAX_EXERCISES_PER_BOOK / Math.max(1, allowedPaths.length))
  );

  for (const chapterPath of allowedPaths) {
    if (result.length >= MAX_EXERCISES_PER_BOOK) break;
    const rawChapter = entryByLower.get(chapterPath.toLowerCase());
    if (!rawChapter) continue;

    const text = extractTextFromHtml(strFromU8(rawChapter));
    const blocks = text.split(/\n+/);
    let chapterPicked = 0;

    for (const block of blocks) {
      if (result.length >= MAX_EXERCISES_PER_BOOK || chapterPicked >= perChapterCap) {
        break;
      }
      const units = splitIntoSentencesWithContext(block);
      for (const unit of units) {
        if (result.length >= MAX_EXERCISES_PER_BOOK || chapterPicked >= perChapterCap) {
          break;
        }
        const exercises = extractExercisesFromSentence(unit.sentence, candidate.title, {
          contextBefore: unit.contextBefore,
          contextAfter: unit.contextAfter,
          sourceBookPath: candidate.epubFile.path,
          origin: "epub"
        });

        for (const ex of exercises) {
          if (result.length >= MAX_EXERCISES_PER_BOOK || chapterPicked >= perChapterCap) {
            break;
          }
          if (seenIds.has(ex.id)) continue;

          const usedForTopic = topicCounts.get(ex.topicId) ?? 0;
          if (usedForTopic >= MAX_PER_TOPIC_PER_BOOK) continue;

          seenIds.add(ex.id);
          topicCounts.set(ex.topicId, usedForTopic + 1);
          result.push(ex);
          chapterPicked++;
        }
      }
    }
  }

  return result;
}

async function loadCacheFile(app: App): Promise<BooksCacheFile> {
  const path = normalizePath(CACHE_PATH);
  const file = app.vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) {
    return { version: CACHE_VERSION, updatedAt: 0, books: {} };
  }

  try {
    const raw = await app.vault.cachedRead(file);
    const parsed = JSON.parse(raw) as Partial<BooksCacheFile>;
    if (
      parsed &&
      parsed.version === CACHE_VERSION &&
      parsed.books &&
      typeof parsed.books === "object"
    ) {
      return {
        version: CACHE_VERSION,
        updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
        books: parsed.books
      };
    }
  } catch {
    // Ignore corrupted cache and rebuild cleanly
  }

  return { version: CACHE_VERSION, updatedAt: 0, books: {} };
}

async function saveCacheFile(app: App, data: BooksCacheFile): Promise<void> {
  const path = normalizePath(CACHE_PATH);
  const slashIdx = path.lastIndexOf("/");
  if (slashIdx > 0) {
    const folder = path.slice(0, slashIdx);
    if (!app.vault.getAbstractFileByPath(folder)) {
      try {
        await app.vault.createFolder(folder);
      } catch {
        // Folder may already exist
      }
    }
  }

  const serialized = JSON.stringify(data);
  const existing = app.vault.getAbstractFileByPath(path);
  if (existing instanceof TFile) {
    await app.vault.modify(existing, serialized);
  } else {
    await app.vault.create(path, serialized);
  }
}

function flattenCacheExercises(cache: BooksCacheFile): GrammarExercise[] {
  const out: GrammarExercise[] = [];
  const seen = new Set<string>();
  for (const entry of Object.values(cache.books)) {
    if (!Array.isArray(entry.exercises)) continue;
    for (const ex of entry.exercises) {
      if (ex && typeof ex.id === "string" && !seen.has(ex.id)) {
        seen.add(ex.id);
        out.push({
          ...ex,
          origin: ex.origin ?? "epub",
          sourceBookPath: ex.sourceBookPath ?? entry.epubPath
        });
      }
    }
  }
  return out;
}

export async function readCachedEpubExercises(app: App): Promise<GrammarExercise[]> {
  const cache = await loadCacheFile(app);
  return flattenCacheExercises(cache);
}

export async function syncEpubExercises(
  app: App,
  booksFolderPath: string,
  force = false
): Promise<EpubSyncResult> {
  const candidates = collectBookCandidates(app, booksFolderPath);
  const cache = await loadCacheFile(app);

  const activePaths = new Set(candidates.map((c) => c.epubFile.path));
  let dirty = false;

  for (const key of Object.keys(cache.books)) {
    if (!activePaths.has(key)) {
      delete cache.books[key];
      dirty = true;
    }
  }

  let parsedBooks = 0;

  for (const candidate of candidates) {
    const key = candidate.epubFile.path;
    const prev = cache.books[key];
    const isFresh =
      !force &&
      prev &&
      prev.mtime === candidate.epubFile.stat.mtime &&
      prev.status === candidate.status &&
      Math.abs(prev.progressPct - candidate.progressPct) < 2 &&
      prev.title === candidate.title &&
      prev.extractor === EXTRACTOR_VERSION;

    if (isFresh) continue;

    try {
      const exercises = await extractExercisesFromEpub(app, candidate);
      cache.books[key] = {
        epubPath: key,
        mtime: candidate.epubFile.stat.mtime,
        progressPct: candidate.progressPct,
        status: candidate.status,
        title: candidate.title,
        extractor: EXTRACTOR_VERSION,
        exercises
      };
      parsedBooks++;
      dirty = true;
    } catch (err) {
      console.error(`[my-grammar-trainer] Failed to parse EPUB ${key}:`, err);
    }

    // Yield to UI thread so mobile stays responsive between books
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
  }

  if (dirty) {
    cache.updatedAt = Date.now();
    await saveCacheFile(app, cache);
  }

  return {
    exercises: flattenCacheExercises(cache),
    parsedBooks,
    totalBooks: candidates.length
  };
}