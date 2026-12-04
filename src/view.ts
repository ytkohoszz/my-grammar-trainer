import { ItemView, Notice, Platform, WorkspaceLeaf, setIcon } from "obsidian";
import {
  ReviewQueueStats,
  WeakTrap,
  buildSessionQueue,
  getLocalDateKey,
  getMistakeCount,
  getOverallMastery,
  getReviewQueueStats,
  getTopWeakTraps,
  pickDailyFocusTopic
} from "./engine";
import { renderExerciseCard } from "./exerciseCard";
import type GrammarTrainerPlugin from "./main";
import { getActivePack, getActiveRules } from "./packLoader";
import { renderReviewStatus } from "./reviewStatus";
import { renderRulesOverlay } from "./rulesView";
import { renderTopicsMap } from "./topicsMap";
import { GrammarExercise, GrammarTopic, SessionMode } from "./types";

export const GRAMMAR_VIEW_TYPE = "my-grammar-trainer-view";

const TRAPS_SESSION_LENGTH = 8;

export class GrammarTrainerView extends ItemView {
  private plugin: GrammarTrainerPlugin;
  private rootEl: HTMLElement | null = null;
  private stageEl: HTMLElement | null = null;
  private mapHostEl: HTMLElement | null = null;

  private mode: SessionMode = "focus";
  private selectedTopicId: string | undefined = undefined;
  private isMapOpen = false;
  private isRulesOpen = false;
  private isBonusSession = false;
  private showDailyDone = false;
  private activeRuleTopicId: string | undefined = undefined;
  private queue: GrammarExercise[] = [];
  private currentIndex = 0;
  private sessionCorrect = 0;
  private currentAnswered = false;
  private disposeCard: (() => void) | null = null;
  private sessionToken = 0;

  constructor(leaf: WorkspaceLeaf, plugin: GrammarTrainerPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  refresh(): void {
    void this.plugin.loadBookExercises().then(() => {
      this.startSession(this.mode, this.selectedTopicId);
    });
  }

  getViewType(): string {
    return GRAMMAR_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "Грамматика";
  }

  getIcon(): string {
    return "graduation-cap";
  }

  async onOpen(): Promise<void> {
    const container = this.containerEl.children[1];
    if (!(container instanceof HTMLElement)) return;

    container.empty();
    container.addClass("mgt-view-container");

    this.rootEl = container.createDiv({ cls: "mgt-root" });
    if (Platform.isMobile && !Platform.isTablet) {
      this.rootEl.addClass("is-bottom-nav");
    }

    this.registerDomEvent(window, "keydown", (e: KeyboardEvent) => {
      if (this.app.workspace.getActiveViewOfType(GrammarTrainerView) !== this) {
        return;
      }
      this.handleKeydown(e);
    });

    await this.plugin.loadBookExercises();
    this.startSession("focus");
  }

  private clearCardLifecycle(): void {
    if (this.disposeCard) {
      this.disposeCard();
      this.disposeCard = null;
    }
  }

  async onClose(): Promise<void> {
    this.clearCardLifecycle();
    this.rootEl?.empty();
    this.rootEl = null;
    this.stageEl = null;
    this.mapHostEl = null;
  }

  startSession(mode: SessionMode, topicId?: string, forceBonus = false): void {
    this.clearCardLifecycle();
    this.mode = mode;
    this.isMapOpen = false;
    this.isRulesOpen = false;
    this.isBonusSession = forceBonus;
    this.showDailyDone = false;

    const { pack } = getActivePack(this.plugin.data);
    const bookExercises = this.plugin.getCachedBookExercises();
    const bookMode = this.plugin.data.settings.bookPriorityMode ?? "books-first";
    const todayKey = getLocalDateKey();
    const goal = Math.max(1, this.plugin.data.settings.dailyGoal || 6);
    this.sessionToken++;

    if (mode === "focus") {
      const saved = this.plugin.data.dailyFocus;
      if (!forceBonus && !topicId && saved && saved.date === todayKey && saved.completed) {
        this.selectedTopicId = saved.topicId;
        this.queue = [];
        this.showDailyDone = true;
        this.currentIndex = 0;
        this.sessionCorrect = 0;
        this.currentAnswered = false;
        this.renderLayout();
        return;
      }

      let targetTopicId = topicId;
      if (!targetTopicId) {
        const picked = pickDailyFocusTopic(
          pack,
          this.plugin.data.progress,
          forceBonus ? null : saved,
          forceBonus ? saved?.topicId : undefined,
          Date.now(),
          bookExercises,
          bookMode
        );
        targetTopicId = picked?.topicId;
        if (picked && !forceBonus) {
          this.plugin.data.dailyFocus = picked;
          void this.plugin.savePluginData();
        }
      }

      this.selectedTopicId = targetTopicId;
      this.queue = buildSessionQueue(
        pack,
        this.plugin.data.progress,
        "focus",
        goal,
        targetTopicId,
        Date.now(),
        bookExercises,
        bookMode
      );
    } else if (mode === "books") {
      this.selectedTopicId = undefined;
      this.queue = buildSessionQueue(
        pack,
        this.plugin.data.progress,
        "books",
        goal,
        undefined,
        Date.now(),
        bookExercises
      );
    } else {
      this.selectedTopicId = topicId;
      this.queue = buildSessionQueue(
        pack,
        this.plugin.data.progress,
        mode,
        mode === "traps" ? TRAPS_SESSION_LENGTH : this.plugin.data.settings.sessionLength,
        topicId,
        Date.now(),
        bookExercises
      );
    }

    this.currentIndex = 0;
    this.sessionCorrect = 0;
    this.currentAnswered = false;

    this.renderLayout();
  }

  private handleKeydown(e: KeyboardEvent): void {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }

    if (e.key === "Escape" && (this.isMapOpen || this.isRulesOpen)) {
      e.preventDefault();
      this.isMapOpen = false;
      this.isRulesOpen = false;
      this.syncOverlays();
      return;
    }

    if (e.code === "KeyM" || e.key === "m" || e.key === "M") {
      e.preventDefault();
      this.toggleMap();
      return;
    }

    if (e.code === "KeyR" || e.key === "r" || e.key === "R") {
      e.preventDefault();
      this.toggleRules();
      return;
    }

    if (this.isMapOpen || this.isRulesOpen) return;

    if (e.code === "KeyH" || e.key === "h" || e.key === "H") {
      const hintToggle = this.stageEl?.querySelector<HTMLButtonElement>(".mgt-meta-btn");
      if (hintToggle) {
        e.preventDefault();
        hintToggle.click();
      }
      return;
    }

    if (!this.currentAnswered && ["1", "2", "3", "4"].includes(e.key)) {
      const btn = this.stageEl?.querySelector<HTMLButtonElement>(
        `.mgt-option-btn[data-shortcut="${e.key}"]`
      );
      if (btn && !btn.closest(".is-hidden")) {
        e.preventDefault();
        btn.click();
      }
      return;
    }

    if (!this.currentAnswered && e.key === "Enter") {
      const checkBtn = this.stageEl?.querySelector<HTMLButtonElement>(".mgt-check-btn");
      if (checkBtn && !checkBtn.disabled && !checkBtn.closest(".is-hidden")) {
        e.preventDefault();
        checkBtn.click();
      }
      return;
    }

    if (this.currentAnswered && (e.key === "Enter" || e.key === " ")) {
      const nextBtn = this.stageEl?.querySelector<HTMLButtonElement>(".mgt-next-btn");
      if (nextBtn) {
        e.preventDefault();
        nextBtn.click();
      }
    }
  }

  private renderLayout(): void {
    if (!this.rootEl) return;
    this.rootEl.empty();

    const { pack } = getActivePack(this.plugin.data);
    const bookExercises = this.plugin.getCachedBookExercises();
    const mistakesCount = getMistakeCount(pack, this.plugin.data.progress, bookExercises);

    const topbar = this.rootEl.createDiv({ cls: "mgt-topbar" });
    const island = topbar.createDiv({ cls: "mgt-island-bar" });

    const focusBtn = island.createEl("button", {
      cls: `mgt-island-btn ${
        (this.mode === "focus" || this.mode === "smart") &&
        !this.isMapOpen &&
        !this.isRulesOpen
          ? "is-active"
          : ""
      }`,
      text: "Фокус"
    });
    focusBtn.type = "button";
    focusBtn.addEventListener("click", () => this.startSession("focus"));

    if (bookExercises.length > 0) {
      const booksBtn = island.createEl("button", {
        cls: `mgt-island-btn ${
          this.mode === "books" && !this.isMapOpen && !this.isRulesOpen
            ? "is-active"
            : ""
        }`,
        text: "Книги"
      });
      booksBtn.type = "button";
      booksBtn.addEventListener("click", () => {
        void this.plugin.loadBookExercises().then(() => this.startSession("books"));
      });
    }

    const mistakesLabel =
      mistakesCount > 0 ? `Ошибки ${mistakesCount}` : "Ошибки";
    const mistakesBtn = island.createEl("button", {
      cls: `mgt-island-btn ${
        this.mode === "mistakes" && !this.isMapOpen && !this.isRulesOpen ? "is-active" : ""
      }`,
      text: mistakesLabel
    });
    mistakesBtn.type = "button";
    mistakesBtn.addEventListener("click", () => this.startSession("mistakes"));

    const mapBtn = island.createEl("button", {
      cls: `mgt-island-btn mgt-icon-btn ${
        this.mode === "topic" || this.isMapOpen ? "is-active" : ""
      }`,
      attr: { "aria-label": "Карта тем", title: "Карта тем (M)" }
    });
    mapBtn.type = "button";
    setIcon(mapBtn, "layout-grid");
    mapBtn.addEventListener("click", () => this.toggleMap());

    const rulesBtn = island.createEl("button", {
      cls: `mgt-island-btn mgt-icon-btn ${this.isRulesOpen ? "is-active" : ""}`,
      attr: { "aria-label": "Справочник правил", title: "Справочник правил (R)" }
    });
    rulesBtn.type = "button";
    setIcon(rulesBtn, "book-open");
    rulesBtn.addEventListener("click", () => this.toggleRules());

    const workspace = this.rootEl.createDiv({ cls: "mgt-workspace" });
    this.stageEl = workspace.createDiv({ cls: "mgt-stage" });
    this.mapHostEl = workspace.createDiv({ cls: "mgt-map-host" });
    this.renderCurrentStep();
    this.syncOverlays();
  }

  private toggleMap(force?: boolean): void {
    this.clearCardLifecycle();
    this.isMapOpen = force ?? !this.isMapOpen;
    if (this.isMapOpen) this.isRulesOpen = false;
    this.syncOverlays();
  }

  private toggleRules(force?: boolean, topicId?: string): void {
    this.clearCardLifecycle();
    this.isRulesOpen = force ?? !this.isRulesOpen;
    if (this.isRulesOpen) {
      this.isMapOpen = false;
      this.activeRuleTopicId = topicId;
    }
    this.syncOverlays();
  }

  private syncOverlays(): void {
    if (!this.mapHostEl) return;

    const { pack } = getActivePack(this.plugin.data);

    if (this.isMapOpen) {
      this.stageEl?.addClass("is-hidden");
      renderTopicsMap(
        this.mapHostEl,
        pack,
        this.plugin.data.progress,
        this.selectedTopicId,
        {
          onSelectTopic: (topicId) => this.startSession("topic", topicId),
          onClose: () => this.toggleMap(false),
          onStartTraps: () => this.startSession("traps")
        },
        this.getReviewStatus()
      );
      return;
    }

    if (this.isRulesOpen) {
      this.stageEl?.addClass("is-hidden");
      const rulesPack = getActiveRules(this.plugin.data);
      renderRulesOverlay(
        this.mapHostEl,
        pack,
        rulesPack,
        this.activeRuleTopicId,
        {
          onClose: () => this.toggleRules(false),
          onPracticeTopic: (topicId) => this.startSession("topic", topicId)
        }
      );
      return;
    }

    this.mapHostEl.empty();
    this.stageEl?.removeClass("is-hidden");
  }

  private renderCurrentStep(): void {
    this.clearCardLifecycle();
    if (!this.stageEl) return;
    this.stageEl.empty();
    this.stageEl.removeClass("is-exercise");

    const { pack } = getActivePack(this.plugin.data);

    if (this.showDailyDone) {
      this.renderDailyDone();
      return;
    }

    if (this.queue.length === 0) {
      const emptyCard = this.stageEl.createDiv({ cls: "mgt-card mgt-empty-state" });
      const title =
        this.mode === "mistakes"
          ? "Ошибок нет"
          : this.mode === "traps"
            ? "Ловушек нет"
            : this.mode === "books"
              ? "Нет цитат"
              : "Нет упражнений";
      const sub =
        this.mode === "mistakes"
          ? "Все ошибки уже отработаны."
          : this.mode === "traps"
            ? "Повторяющихся ошибок пока нет."
            : this.mode === "books"
              ? "Проверь путь к файлу цитат в настройках."
              : "Проверь источник пакета в настройках.";
      emptyCard.createDiv({ cls: "mgt-empty-title", text: title });
      emptyCard.createDiv({ cls: "mgt-empty-sub", text: sub });
      if (this.mode === "mistakes" || this.mode === "books" || this.mode === "traps") {
        const backBtn = emptyCard.createEl("button", {
          cls: "mgt-secondary-btn mgt-summary-btn",
          text: "К фокусу дня"
        });
        backBtn.type = "button";
        backBtn.addEventListener("click", () => this.startSession("focus"));
      }
      return;
    }

    if (this.currentIndex >= this.queue.length) {
      if (
        this.mode === "focus" &&
        !this.isBonusSession &&
        this.plugin.data.dailyFocus
      ) {
        this.plugin.data.dailyFocus.completed = true;
        void this.plugin.savePluginData();
      }
      this.renderSummary();
      return;
    }

    const stageHead = this.stageEl.createDiv({ cls: "mgt-stage-head" });
    const progressWrap = stageHead.createDiv({ cls: "mgt-progress-track" });
    const progressFill = progressWrap.createDiv({ cls: "mgt-progress-fill" });
    const pct = Math.round((this.currentIndex / this.queue.length) * 100);
    progressFill.style.width = `${pct}%`;
    stageHead.createSpan({
      cls: "mgt-step-counter",
      text: `${this.currentIndex + 1}/${this.queue.length}`
    });

    const exercise = this.queue[this.currentIndex];
    const topic: GrammarTopic | undefined = pack.topics.find(
      (t) => t.id === exercise.topicId
    );
    const rulesPack = getActiveRules(this.plugin.data);
    const rule = rulesPack.rules.find((r) => r.topicId === exercise.topicId);

    const cardHost = this.stageEl.createDiv({ cls: "mgt-card-host" });
    this.stageEl.addClass("is-exercise");
    this.currentAnswered = false;

    this.disposeCard = renderExerciseCard(
      cardHost,
      exercise,
      topic,
      {
        onAnswered: (isCorrect) => {
          this.currentAnswered = true;
          if (isCorrect) this.sessionCorrect++;
          void this.plugin.recordExerciseResult(exercise, isCorrect);
        },
        onNext: () => {
          this.currentIndex++;
          this.renderCurrentStep();
        },
        onOpenRule: (topicId) => this.toggleRules(true, topicId),
        onMute: (target) => this.muteExercise(target),
        onOpenSource: (target) => void this.plugin.openExerciseSource(target)
      },
      {
        rule,
        autoAdvance: this.plugin.data.settings.autoAdvanceOnCorrect,
        tts: {
          enabled: this.plugin.data.settings.enableTts ?? true,
          autoSpeak: this.plugin.data.settings.autoSpeakOnAnswer ?? false
        }
      }
    );
  }

  private getReviewStatus(): { review: ReviewQueueStats; traps: WeakTrap[] } {
    const { pack } = getActivePack(this.plugin.data);
    const books = this.plugin.getCachedBookExercises();
    const progress = this.plugin.data.progress;
    return {
      review: getReviewQueueStats(pack, progress, books),
      traps: getTopWeakTraps(pack, progress, 3, books)
    };
  }

  private appendReviewStatus(card: HTMLElement): void {
    const status = this.getReviewStatus();
    renderReviewStatus(
      card,
      status.review,
      this.mode === "traps" ? [] : status.traps,
      () => this.startSession("traps")
    );
  }

  private muteExercise(exercise: GrammarExercise): void {
    const token = this.sessionToken;
    const wasAnswered = this.currentAnswered;
    void this.plugin.setExerciseMuted(exercise, true);

    if (wasAnswered) {
      this.currentIndex++;
    } else {
      const idx = this.queue.findIndex((item) => item.id === exercise.id);
      if (idx >= 0) this.queue.splice(idx, 1);
    }
    this.renderCurrentStep();

    const notice = new Notice("", 6000);
    notice.noticeEl.empty();
    notice.noticeEl.createSpan({ text: "Фраза скрыта" });
    const undoBtn = notice.noticeEl.createEl("button", {
      cls: "mgt-notice-undo",
      text: "Отменить"
    });
    undoBtn.type = "button";
    undoBtn.addEventListener("click", () => {
      notice.hide();
      void this.plugin.setExerciseMuted(exercise, false);
      if (wasAnswered || token !== this.sessionToken || !this.rootEl) return;

      const insertAt = this.currentAnswered ? this.currentIndex + 1 : this.currentIndex;
      this.queue.splice(Math.min(insertAt, this.queue.length), 0, exercise);
      if (!this.currentAnswered) this.renderCurrentStep();
    });
  }

  private renderDailyDone(): void {
    if (!this.stageEl) return;
    const { pack } = getActivePack(this.plugin.data);
    const todayKey = getLocalDateKey();
    const todayAnswered = this.plugin.data.progress.daily[todayKey]?.answered ?? 0;
    const mistakesLeft = getMistakeCount(
      pack,
      this.plugin.data.progress,
      this.plugin.getCachedBookExercises()
    );
    const focusTopic = pack.topics.find(
      (t) => t.id === this.plugin.data.dailyFocus?.topicId
    );

    const card = this.stageEl.createDiv({ cls: "mgt-card mgt-empty-state" });
    const iconEl = card.createDiv({ cls: "mgt-done-icon" });
    setIcon(iconEl, "check");

    card.createDiv({ cls: "mgt-empty-title", text: "Готово на сегодня" });
    card.createDiv({
      cls: "mgt-empty-sub",
      text: focusTopic
        ? `${todayAnswered} упр. · ${focusTopic.title}`
        : `${todayAnswered} упр. сегодня`
    });

    this.appendReviewStatus(card);
    const actions = card.createDiv({ cls: "mgt-summary-actions" });
    const extraBtn = actions.createEl("button", {
      cls: "mgt-secondary-btn",
      text: "Ещё сет"
    });
    extraBtn.type = "button";
    extraBtn.addEventListener("click", () =>
      this.startSession("focus", undefined, true)
    );

    if (mistakesLeft > 0) {
      const reviewBtn = actions.createEl("button", {
        cls: "mgt-secondary-btn",
        text: `Ошибки (${mistakesLeft})`
      });
      reviewBtn.type = "button";
      reviewBtn.addEventListener("click", () => this.startSession("mistakes"));
    }
  }

  private renderSummary(): void {
    if (!this.stageEl) return;
    const { pack } = getActivePack(this.plugin.data);
    const accuracy = Math.round((this.sessionCorrect / this.queue.length) * 100);
    const overall = getOverallMastery(pack, this.plugin.data.progress);
    const mistakesLeft = getMistakeCount(
      pack,
      this.plugin.data.progress,
      this.plugin.getCachedBookExercises()
    );

    const card = this.stageEl.createDiv({ cls: "mgt-card mgt-empty-state" });

    if (this.mode === "books") {
      const iconEl = card.createDiv({ cls: "mgt-done-icon" });
      setIcon(iconEl, "book-open");
      card.createDiv({ cls: "mgt-empty-title", text: "Сет из книг пройден" });
      card.createDiv({
        cls: "mgt-empty-sub",
        text: `${this.sessionCorrect} / ${this.queue.length} · ${accuracy}%`
      });

      this.appendReviewStatus(card);
      const actions = card.createDiv({ cls: "mgt-summary-actions" });
      const moreBooksBtn = actions.createEl("button", {
        cls: "mgt-secondary-btn",
        text: "Ещё из книг"
      });
      moreBooksBtn.type = "button";
      moreBooksBtn.addEventListener("click", () => this.startSession("books"));

      const focusBtn = actions.createEl("button", {
        cls: "mgt-secondary-btn",
        text: "Фокус дня"
      });
      focusBtn.type = "button";
      focusBtn.addEventListener("click", () => this.startSession("focus"));
      return;
    }

    if (this.mode === "focus") {
      const iconEl = card.createDiv({ cls: "mgt-done-icon" });
      setIcon(iconEl, "check");
      card.createDiv({
        cls: "mgt-empty-title",
        text: this.isBonusSession ? "Сет завершён" : "Готово на сегодня"
      });
      card.createDiv({
        cls: "mgt-empty-sub",
        text: `${this.sessionCorrect} / ${this.queue.length} · ${accuracy}%`
      });

      this.appendReviewStatus(card);
      const actions = card.createDiv({ cls: "mgt-summary-actions" });
      const nextTopicBtn = actions.createEl("button", {
        cls: "mgt-secondary-btn",
        text: "Ещё сет"
      });
      nextTopicBtn.type = "button";
      nextTopicBtn.addEventListener("click", () =>
        this.startSession("focus", undefined, true)
      );

      if (mistakesLeft > 0) {
        const reviewBtn = actions.createEl("button", {
          cls: "mgt-secondary-btn",
          text: `Ошибки (${mistakesLeft})`
        });
        reviewBtn.type = "button";
        reviewBtn.addEventListener("click", () => this.startSession("mistakes"));
      }
      return;
    }

    card.createDiv({
      cls: "mgt-summary-score",
      text: `${this.sessionCorrect} / ${this.queue.length}`
    });
    card.createDiv({
      cls: "mgt-empty-sub",
      text: `Точность ${accuracy}% · Владение ${overall}%`
    });

    this.appendReviewStatus(card);
    const actions = card.createDiv({ cls: "mgt-summary-actions" });
    const againBtn = actions.createEl("button", {
      cls: "mgt-secondary-btn",
      text: "Фокус дня"
    });
    againBtn.type = "button";
    againBtn.addEventListener("click", () => this.startSession("focus"));

    if (mistakesLeft > 0) {
      const reviewBtn = actions.createEl("button", {
        cls: "mgt-secondary-btn",
        text: `Ошибки (${mistakesLeft})`
      });
      reviewBtn.type = "button";
      reviewBtn.addEventListener("click", () => this.startSession("mistakes"));
    }
  }
}