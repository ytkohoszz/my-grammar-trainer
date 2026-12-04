import { App, Notice, TFile, normalizePath } from "obsidian";
import { GrammarExercise } from "./types";

const EPUB_READER_PLUGIN_ID = "my-epub-reader";

interface PluginRegistry {
  plugins?: { enabledPlugins?: Set<string> };
}

function isEpubReaderEnabled(app: App): boolean {
  const registry = (app as unknown as PluginRegistry).plugins;
  return registry?.enabledPlugins?.has(EPUB_READER_PLUGIN_ID) ?? false;
}

function resolveVaultFile(app: App, path: string): TFile | null {
  const direct = app.vault.getAbstractFileByPath(normalizePath(path));
  if (direct instanceof TFile) return direct;
  return app.metadataCache.getFirstLinkpathDest(path, "");
}

function linkTarget(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const wiki = /^\[\[([^\]|#]+)/.exec(raw.trim());
  const target = (wiki ? wiki[1] : raw).trim();
  return target.length > 0 ? target : null;
}

function findBookNote(
  app: App,
  exercise: GrammarExercise,
  epub: TFile | null,
  booksFolderPath: string
): TFile | null {
  const prefix = normalizePath(booksFolderPath.trim()).replace(/\/+$/, "");
  const notes = app.vault
    .getMarkdownFiles()
    .filter((f) => !prefix || f.path.startsWith(`${prefix}/`));

  if (epub) {
    for (const note of notes) {
      const fm = app.metadataCache.getFileCache(note)?.frontmatter as
        | Record<string, unknown>
        | undefined;
      const target = linkTarget(fm?.["книга"]);
      if (!target) continue;
      const dest = app.metadataCache.getFirstLinkpathDest(target, note.path);
      if (dest?.path === epub.path) return note;
    }
  }

  const title = exercise.sourceBook?.trim().toLowerCase();
  if (title) {
    return notes.find((n) => n.basename.toLowerCase() === title) ?? null;
  }
  return null;
}

export async function openBookSource(
  app: App,
  exercise: GrammarExercise,
  booksFolderPath: string
): Promise<void> {
  const bookPath = exercise.sourceBookPath;
  if (!bookPath) return;

  const resolved = resolveVaultFile(app, bookPath);
  const epub = resolved && resolved.extension.toLowerCase() === "epub" ? resolved : null;

  if (epub && exercise.sourceCfi && isEpubReaderEnabled(app)) {
    const params = [
      `vault=${encodeURIComponent(app.vault.getName())}`,
      `file=${encodeURIComponent(epub.path)}`,
      `cfi=${encodeURIComponent(exercise.sourceCfi)}`
    ].join("&");
    try {
      window.open(`obsidian://my-epub?${params}`);
      return;
    } catch {
      // Fall through to the book note
    }
  }

  const note =
    resolved && resolved.extension.toLowerCase() === "md"
      ? resolved
      : findBookNote(app, exercise, epub, booksFolderPath);

  if (!note) {
    new Notice("Заметка книги не найдена");
    return;
  }
  await app.workspace.getLeaf("tab").openFile(note);
}
