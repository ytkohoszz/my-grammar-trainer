import { Notice, Plugin, TFile, WorkspaceLeaf, normalizePath } from "obsidian";
import { AiPackStatus, loadAiBookExercises } from "./aiBookPack";
import { openBookSource } from "./bookLinks";
import {
  getLocalDateKey,
  getMistakeCount,
  getOverallMastery,
  getWeakestTopics,
  migrateProgressSrs,
  recordExerciseAnswer,
  setExerciseMuted
} from "./engine";
import {
  deriveRulesUrl,
  fetchAndCachePack,
  fetchAndCacheRulesPack,
  getActivePack
} from "./packLoader";
import {
  EpubSyncResult,
  readCachedEpubExercises,
  syncEpubExercises
} from "./epubExtractor";
import { GrammarTrainerSettingTab } from "./settings";
import { stopSpeech } from "./tts";
import { loadQuoteExercises } from "./vaultQuotes";
import {
  DEFAULT_PLUGIN_DATA,
  GrammarDashboardSnapshot,
  GrammarExercise,
  PluginData,
  SHARED_GRAMMAR_STATE_KEY,
  SessionMode
} from "./types";
import { GRAMMAR_VIEW_TYPE, GrammarTrainerView } from "./view";

const DIARY_ROOT = "Ежедневник";
const MONTHS_RU = [
  "январь",
  "февраль",
  "март",
  "апрель",
  "май",
  "июнь",
  "июль",
  "август",
  "сентябрь",
  "октябрь",
  "ноябрь",
  "декабрь"
];

export default class GrammarTrainerPlugin extends Plugin {
  data: PluginData = { ...DEFAULT_PLUGIN_DATA };
  private dailySyncQueue: Promise<void> = Promise.resolve();
  private quoteExercisesCache: GrammarExercise[] = [];
  private aiExercisesCache: GrammarExercise[] = [];
  private aiPackStatus: AiPackStatus = { exists: false, count: 0, updatedAt: "" };
  private epubExercisesCache: GrammarExercise[] = [];
  private bookExercisesCache: GrammarExercise[] = [];
  private epubSyncTimer: number | null = null;

  async onload(): Promise<void> {
    await this.loadPluginData();

    this.addSettingTab(new GrammarTrainerSettingTab(this.app, this));

    this.registerView(
      GRAMMAR_VIEW_TYPE,
      (leaf: WorkspaceLeaf) => new GrammarTrainerView(leaf, this)
    );

    this.addRibbonIcon("graduation-cap", "Открыть тренажёр грамматики", () => {
      void this.activateView();
    });

    this.addCommand({
      id: "open-grammar-trainer",
      name: "Открыть тренажёр грамматики",
      callback: () => {
        void this.activateView();
      }
    });

    this.registerObsidianProtocolHandler("grammar-trainer", (params) => {
      const rawMode = params.mode;
      const mode: SessionMode =
        rawMode === "mistakes" ||
        rawMode === "topic" ||
        rawMode === "smart" ||
        rawMode === "traps" ||
        rawMode === "books"
          ? rawMode
          : "focus";
      const topicId = params.topicId || undefined;
      void this.openTrainer(mode, topicId);
    });

    this.syncDashboardSnapshot();

    this.app.workspace.onLayoutReady(() => {
      void this.loadBookExercises().then(() => {
        this.syncDashboardSnapshot();
      });

      if (this.data.settings.enableEpubExtraction) {
        this.epubSyncTimer = window.setTimeout(() => {
          this.epubSyncTimer = null;
          void this.syncEpubBookExercises(false);
        }, 1500);
      }
    });
  }

  private mergeBookExercises(): GrammarExercise[] {
    const merged: GrammarExercise[] = [];
    const seen = new Set<string>();

    // Priority: AI-generated deep exercises, then hand-picked quotes, then auto-extracted EPUB lines
    for (const ex of this.aiExercisesCache) {
      if (!seen.has(ex.id)) {
        seen.add(ex.id);
        merged.push(ex);
      }
    }
    for (const ex of this.quoteExercisesCache) {
      if (!seen.has(ex.id)) {
        seen.add(ex.id);
        merged.push(ex);
      }
    }
    if (this.data.settings.enableEpubExtraction) {
      for (const ex of this.epubExercisesCache) {
        if (!seen.has(ex.id)) {
          seen.add(ex.id);
          merged.push(ex);
        }
      }
    }

    this.bookExercisesCache = merged;
    return merged;
  }

  async loadBookExercises(): Promise<GrammarExercise[]> {
    try {
      const topicIds = new Set(getActivePack(this.data).pack.topics.map((t) => t.id));
      const ai = await loadAiBookExercises(this.app, topicIds);
      this.aiExercisesCache = ai.exercises;
      this.aiPackStatus = ai.status;
    } catch (err) {
      console.error("[my-grammar-trainer] Failed to read AI book pack:", err);
      this.aiExercisesCache = [];
      this.aiPackStatus = { exists: false, count: 0, updatedAt: "" };
    }

    try {
      this.quoteExercisesCache = await loadQuoteExercises(
        this.app,
        this.data.settings.quotesFilePath
      );
    } catch (err) {
      console.error("[my-grammar-trainer] Failed to parse book quotes:", err);
      this.quoteExercisesCache = [];
    }

    if (this.data.settings.enableEpubExtraction) {
      try {
        this.epubExercisesCache = await readCachedEpubExercises(this.app);
      } catch (err) {
        console.error("[my-grammar-trainer] Failed to read EPUB cache:", err);
        this.epubExercisesCache = [];
      }
    } else {
      this.epubExercisesCache = [];
    }

    return this.mergeBookExercises();
  }

  async syncEpubBookExercises(force = false): Promise<EpubSyncResult> {
    if (!this.data.settings.enableEpubExtraction) {
      this.epubExercisesCache = [];
      this.mergeBookExercises();
      this.syncDashboardSnapshot();
      return { exercises: [], parsedBooks: 0, totalBooks: 0 };
    }

    const res = await syncEpubExercises(
      this.app,
      this.data.settings.booksFolderPath,
      force
    );
    this.epubExercisesCache = res.exercises;
    this.mergeBookExercises();
    this.syncDashboardSnapshot();
    return res;
  }

  getCachedBookExercises(): GrammarExercise[] {
    return this.bookExercisesCache;
  }

  getAiPackStatus(): AiPackStatus {
    return this.aiPackStatus;
  }

  getBookSourcesStats(): { quotes: number; epub: number } {
    return {
      quotes: this.quoteExercisesCache.length,
      epub: this.data.settings.enableEpubExtraction
        ? this.epubExercisesCache.length
        : 0
    };
  }

  onunload(): void {
    stopSpeech();
    if (this.epubSyncTimer !== null) {
      window.clearTimeout(this.epubSyncTimer);
      this.epubSyncTimer = null;
    }
  }

  async openTrainer(mode: SessionMode = "focus", topicId?: string): Promise<void> {
    await this.activateView(mode, topicId);
  }

  async activateView(mode?: SessionMode, topicId?: string): Promise<void> {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(GRAMMAR_VIEW_TYPE);

    let targetLeaf: WorkspaceLeaf;
    if (existing.length > 0) {
      targetLeaf = existing[0];
      workspace.revealLeaf(targetLeaf);
    } else {
      targetLeaf = workspace.getLeaf(false);
      await targetLeaf.setViewState({
        type: GRAMMAR_VIEW_TYPE,
        active: true
      });
      workspace.revealLeaf(targetLeaf);
    }

    if (mode && targetLeaf.view instanceof GrammarTrainerView) {
      targetLeaf.view.startSession(mode, topicId);
    }
  }

  async syncRemotePack(): Promise<void> {
    const url = this.data.settings.packSourceUrl.trim();
    if (!url) {
      this.data.cachedPack = null;
      this.data.cachedRules = null;
      await this.savePluginData();
      this.syncDashboardSnapshot();
      this.refreshOpenViews();
      return;
    }

    const cached = await fetchAndCachePack(url);
    this.data.cachedPack = cached;

    const rulesUrl = deriveRulesUrl(url);
    if (rulesUrl) {
      try {
        this.data.cachedRules = await fetchAndCacheRulesPack(rulesUrl);
      } catch {
        // Keep existing cached rules or starter fallback if remote rules-pack is unavailable
      }
    }

    await this.savePluginData();
    this.syncDashboardSnapshot();
    this.refreshOpenViews();
  }

  refreshOpenViews(): void {
    const leaves = this.app.workspace.getLeavesOfType(GRAMMAR_VIEW_TYPE);
    for (const leaf of leaves) {
      if (leaf.view instanceof GrammarTrainerView) {
        leaf.view.refresh();
      }
    }
  }

  async setExerciseMuted(exercise: GrammarExercise, muted: boolean): Promise<void> {
    setExerciseMuted(this.data.progress, exercise.id, muted);
    await this.savePluginData();
    this.syncDashboardSnapshot();
  }

  async openExerciseSource(exercise: GrammarExercise): Promise<void> {
    try {
      await openBookSource(this.app, exercise, this.data.settings.booksFolderPath);
    } catch (err) {
      console.error("[my-grammar-trainer] Failed to open book source:", err);
      new Notice("Не удалось открыть книгу");
    }
  }

  async recordExerciseResult(
    exercise: GrammarExercise,
    isCorrect: boolean
  ): Promise<void> {
    recordExerciseAnswer(this.data.progress, exercise, isCorrect);
    await this.savePluginData();
    this.syncDashboardSnapshot();

    const todayKey = getLocalDateKey();
    const todayAnswered = this.data.progress.daily[todayKey]?.answered ?? 1;
    this.enqueueDailyNoteSync(todayKey, todayAnswered);
  }

  private enqueueDailyNoteSync(dateKey: string, todayAnswered: number): void {
    this.dailySyncQueue = this.dailySyncQueue
      .then(() => this.syncDailyGrammarCount(dateKey, todayAnswered))
      .catch((err) => {
        console.error("[my-grammar-trainer] Failed to update daily note:", err);
      });
  }

  private async syncDailyGrammarCount(
    dateKey: string,
    todayAnswered: number
  ): Promise<void> {
    const file = await this.findOrCreateDailyNote(dateKey, todayAnswered);
    if (!file) return;

    await this.app.fileManager.processFrontMatter(file, (fm) => {
      if (!fm["дата"]) {
        fm["дата"] = dateKey;
      }
      const prev = Number(fm["грамматика_упражнений"]);
      const current = Number.isFinite(prev) && prev > 0 ? Math.floor(prev) : 0;
      fm["грамматика_упражнений"] = Math.max(current + 1, todayAnswered);
    });
  }

  private async findOrCreateDailyNote(
    dateKey: string,
    initialCount: number
  ): Promise<TFile | null> {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
    if (!match) return null;

    const [, year, month] = match;
    const monthIdx = Number(month) - 1;
    const monthName = MONTHS_RU[monthIdx] ?? month;

    const nestedFolder = normalizePath(`${DIARY_ROOT}/${year}/${month} - ${monthName}`);
    const nestedPath = normalizePath(`${nestedFolder}/${dateKey}.md`);
    const flatPath = normalizePath(`${DIARY_ROOT}/${dateKey}.md`);

    const directNested = this.app.vault.getAbstractFileByPath(nestedPath);
    if (directNested instanceof TFile) return directNested;

    const directFlat = this.app.vault.getAbstractFileByPath(flatPath);
    if (directFlat instanceof TFile) return directFlat;

    const existing = this.app.vault
      .getMarkdownFiles()
      .find(
        (f) =>
          f.basename === dateKey &&
          (f.path.startsWith(`${DIARY_ROOT}/`) || f.path === flatPath)
      );
    if (existing) return existing;

    await this.ensureFolderExists(nestedFolder);
    const content = `---\nдата: ${dateKey}\nграмматика_упражнений: ${Math.max(0, initialCount - 1)}\n---\n`;
    return await this.app.vault.create(nestedPath, content);
  }

  private async ensureFolderExists(folderPath: string): Promise<void> {
    const parts = normalizePath(folderPath).split("/");
    let current = "";
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      if (!this.app.vault.getAbstractFileByPath(current)) {
        try {
          await this.app.vault.createFolder(current);
        } catch {
          // Ignore if folder was created concurrently
        }
      }
    }
  }

  getDashboardSnapshot(): GrammarDashboardSnapshot {
    const { pack } = getActivePack(this.data);
    const todayKey = getLocalDateKey();
    const today = this.data.progress.daily[todayKey];

    return {
      updatedAt: Date.now(),
      overallMastery: getOverallMastery(pack, this.data.progress),
      mistakesCount: getMistakeCount(pack, this.data.progress, this.bookExercisesCache),
      todayAnswered: today?.answered ?? 0,
      todayCorrect: today?.correct ?? 0,
      totalTopics: pack.topics.length,
      weakestTopics: getWeakestTopics(pack, this.data.progress, 3).map((item) => ({
        id: item.topic.id,
        title: item.topic.title,
        level: item.topic.level,
        mastery: item.mastery,
        attempts: item.attempts
      }))
    };
  }

  private syncDashboardSnapshot(): void {
    const snapshot = this.getDashboardSnapshot();
    try {
      window.localStorage.setItem(
        SHARED_GRAMMAR_STATE_KEY,
        JSON.stringify(snapshot)
      );
      window.dispatchEvent(
        new CustomEvent("my-grammar-trainer:updated", { detail: snapshot })
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  private async loadPluginData(): Promise<void> {
    const raw = (await this.loadData()) as Partial<PluginData> | null;
    this.data = {
      settings: {
        ...DEFAULT_PLUGIN_DATA.settings,
        ...(raw?.settings ?? {})
      },
      cachedPack: raw?.cachedPack ?? null,
      cachedRules: raw?.cachedRules ?? null,
      dailyFocus: raw?.dailyFocus ?? null,
      progress: {
        topics: raw?.progress?.topics ?? {},
        exercises: raw?.progress?.exercises ?? {},
        daily: raw?.progress?.daily ?? {},
        mutedExerciseIds: Array.isArray(raw?.progress?.mutedExerciseIds)
          ? raw.progress.mutedExerciseIds.filter((id): id is string => typeof id === "string")
          : []
      }
    };

    const mode = this.data.settings.bookPriorityMode;
    if (mode !== "books-first" && mode !== "books-only" && mode !== "balanced") {
      this.data.settings.bookPriorityMode = "books-first";
    }

    if (migrateProgressSrs(this.data.progress)) {
      await this.savePluginData();
    }
  }

  async savePluginData(): Promise<void> {
    await this.saveData(this.data);
  }
}