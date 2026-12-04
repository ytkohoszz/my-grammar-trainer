import { setIcon } from "obsidian";
import { checkExerciseAnswer, normalizeAnswer } from "./engine";
import { GrammarExercise, GrammarRule, GrammarTopic, ProofreadFix } from "./types";

export interface ExerciseCardCallbacks {
  onAnswered: (isCorrect: boolean) => void;
  onNext: () => void;
  onOpenRule?: (topicId: string) => void;
  onMute?: (exercise: GrammarExercise) => void;
  onOpenSource?: (exercise: GrammarExercise) => void;
}

export interface ExerciseCardOptions {
  rule?: GrammarRule;
  autoAdvance?: boolean;
}

function shuffleTokens(tokens: string[]): string[] {
  const arr = [...tokens];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function renderExerciseCard(
  container: HTMLElement,
  exercise: GrammarExercise,
  topic: GrammarTopic | undefined,
  callbacks: ExerciseCardCallbacks,
  options: ExerciseCardOptions = {}
): () => void {
  container.empty();
  const { rule, autoAdvance = false } = options;
  const card = container.createDiv({ cls: "mgt-card mgt-exercise-card" });

  let autoAdvanceTimer: number | null = null;
  const cancelAutoAdvance = () => {
    if (autoAdvanceTimer !== null) {
      window.clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
  };

  const isBookCard =
    Boolean(exercise.sourceBook) ||
    (exercise.origin !== undefined && exercise.origin !== "pack");

  const head = card.createDiv({ cls: "mgt-card-head" });
  const hasQuickRule = Boolean(rule && (rule.formula || rule.pitfall));
  const meta = head.createEl("button", {
    cls: "mgt-meta-line mgt-meta-btn",
    attr: { title: hasQuickRule ? "Шпаргалка (H)" : "Правило" }
  });
  meta.type = "button";
  if (topic) {
    meta.createSpan({ cls: "mgt-level-pill", text: topic.level });
    meta.createSpan({ cls: "mgt-topic-label", text: topic.title });
  } else {
    meta.createSpan({ cls: "mgt-topic-label", text: exercise.topicId });
  }

  if (isBookCard && callbacks.onMute) {
    const muteBtn = head.createEl("button", {
      cls: "mgt-mute-btn",
      attr: { "aria-label": "Скрыть фразу", title: "Скрыть фразу" }
    });
    muteBtn.type = "button";
    setIcon(muteBtn, "eye-off");
    muteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      callbacks.onMute?.(exercise);
    });
  }

  let inlineRuleEl: HTMLElement | null = null;
  if (hasQuickRule && rule) {
    const chevron = meta.createSpan({ cls: "mgt-meta-chevron" });
    setIcon(chevron, "chevron-down");

    inlineRuleEl = card.createDiv({ cls: "mgt-inline-rule is-hidden" });
    if (rule.formula) {
      inlineRuleEl.createDiv({ cls: "mgt-inline-formula", text: rule.formula });
    }
    if (rule.pitfall) {
      inlineRuleEl.createDiv({ cls: "mgt-inline-pitfall", text: rule.pitfall });
    }
    const moreBtn = inlineRuleEl.createEl("button", {
      cls: "mgt-inline-more",
      text: "Подробнее"
    });
    moreBtn.type = "button";
    moreBtn.addEventListener("click", () => {
      callbacks.onOpenRule?.(exercise.topicId);
    });
  }

  meta.addEventListener("click", () => {
    if (inlineRuleEl) {
      const opening = inlineRuleEl.hasClass("is-hidden");
      inlineRuleEl.toggleClass("is-hidden", !opening);
      meta.toggleClass("is-open", opening);
    } else {
      callbacks.onOpenRule?.(exercise.topicId);
    }
  });

  if (exercise.sourceBook) {
    const canOpenSource = Boolean(exercise.sourceBookPath && callbacks.onOpenSource);
    const sourceRow = canOpenSource
      ? card.createEl("button", {
          cls: "mgt-source-book is-link",
          attr: { "aria-label": "Открыть в книге", title: "Открыть в книге" }
        })
      : card.createDiv({ cls: "mgt-source-book" });
    if (sourceRow instanceof HTMLButtonElement) {
      sourceRow.type = "button";
      sourceRow.addEventListener("click", () => callbacks.onOpenSource?.(exercise));
    }
    const bookIcon = sourceRow.createSpan({ cls: "mgt-source-icon" });
    setIcon(bookIcon, "book-open");
    sourceRow.createSpan({ cls: "mgt-source-title", text: exercise.sourceBook });
  }

  if (exercise.contextBefore) {
    card.createDiv({ cls: "mgt-context is-before", text: exercise.contextBefore });
  }

  let answered = false;
  const feedbackSlot = card.createDiv({ cls: "mgt-feedback-slot" });

  const finalize = (isCorrect: boolean, userAnswerDisplay?: string) => {
    if (answered) return;
    answered = true;
    callbacks.onAnswered(isCorrect);

    const handleNext = () => {
      cancelAutoAdvance();
      callbacks.onNext();
    };

    renderFeedback(
      feedbackSlot,
      exercise,
      isCorrect,
      userAnswerDisplay,
      handleNext,
      autoAdvance && isCorrect,
      (timerId) => {
        autoAdvanceTimer = timerId;
      },
      cancelAutoAdvance
    );
  };

  if (exercise.type === "cloze") {
    renderCloze(card, feedbackSlot, exercise, () => answered, finalize);
  } else if (exercise.type === "error") {
    renderErrorSpotting(card, feedbackSlot, exercise, () => answered, finalize);
  } else if (exercise.type === "proofread") {
    renderProofread(card, feedbackSlot, exercise, () => answered, finalize);
  } else if (exercise.type === "transform") {
    renderTransform(card, feedbackSlot, exercise, () => answered, finalize);
  } else {
    renderInput(card, feedbackSlot, exercise, () => answered, finalize);
  }

  if (exercise.contextAfter) {
    const ctxAfter = createDiv({ cls: "mgt-context is-after", text: exercise.contextAfter });
    const promptEl = card.querySelector(".mgt-prompt");
    if (promptEl) {
      promptEl.after(ctxAfter);
    } else {
      card.insertBefore(ctxAfter, feedbackSlot);
    }
  }

  return cancelAutoAdvance;
}

function renderCloze(
  card: HTMLElement,
  beforeEl: HTMLElement,
  exercise: GrammarExercise,
  isAnswered: () => boolean,
  finalize: (isCorrect: boolean, userAnswer?: string) => void
): void {
  const promptEl = card.createDiv({ cls: "mgt-prompt" });
  const parts = exercise.prompt.split("___");
  const blankSpan = document.createElement("span");
  blankSpan.className = "mgt-blank";
  blankSpan.textContent = "_____";

  if (parts.length > 1) {
    promptEl.appendText(parts[0]);
    promptEl.appendChild(blankSpan);
    promptEl.appendText(parts.slice(1).join("___"));
  } else {
    promptEl.setText(exercise.prompt);
  }

  card.insertBefore(promptEl, beforeEl);

  const options = exercise.options ?? [];
  const grid = card.createDiv({ cls: "mgt-options-grid" });
  card.insertBefore(grid, beforeEl);

  options.forEach((opt, idx) => {
    const btn = grid.createEl("button", {
      cls: "mgt-option-btn",
      attr: { "data-shortcut": String(idx + 1) }
    });
    btn.type = "button";

    const keyHint = btn.createSpan({
      cls: "mgt-key-hint",
      text: String(idx + 1)
    });
    keyHint.setAttr("aria-hidden", "true");
    btn.createSpan({ text: opt });

    btn.addEventListener("click", () => {
      if (isAnswered()) return;
      const isCorrect = checkExerciseAnswer(exercise, opt);
      blankSpan.textContent = opt;
      blankSpan.addClass(isCorrect ? "is-correct" : "is-wrong");

      btn.addClass(isCorrect ? "is-correct" : "is-wrong");
      if (!isCorrect) {
        const buttons = grid.querySelectorAll<HTMLButtonElement>(".mgt-option-btn");
        buttons.forEach((b, bIdx) => {
          if (checkExerciseAnswer(exercise, options[bIdx])) {
            b.addClass("is-correct");
          }
        });
      }
      finalize(isCorrect, opt);
    });
  });
}

function renderErrorSpotting(
  card: HTMLElement,
  beforeEl: HTMLElement,
  exercise: GrammarExercise,
  isAnswered: () => boolean,
  finalize: (isCorrect: boolean, userAnswer?: string) => void
): void {
  const hintEl = card.createDiv({
    cls: "mgt-hint-line",
    text: "Найди ошибку"
  });
  card.insertBefore(hintEl, beforeEl);

  const sentenceEl = card.createDiv({ cls: "mgt-prompt mgt-word-line" });
  card.insertBefore(sentenceEl, beforeEl);

  const optionsWrap = card.createDiv({ cls: "mgt-options-grid is-hidden" });
  card.insertBefore(optionsWrap, beforeEl);

  const words = exercise.prompt.split(/\s+/);
  const targetIdx = exercise.errorWordIndex;
  let errorLocated = targetIdx === undefined;

  if (errorLocated) {
    optionsWrap.removeClass("is-hidden");
    hintEl.setText("Выбери замену");
  }

  words.forEach((word, idx) => {
    const wordBtn = sentenceEl.createEl("button", {
      cls: "mgt-word-btn",
      text: word
    });
    wordBtn.type = "button";

    wordBtn.addEventListener("click", () => {
      if (isAnswered() || errorLocated) return;
      if (idx === targetIdx) {
        errorLocated = true;
        wordBtn.addClass("is-located");
        hintEl.setText("Выбери замену");
        optionsWrap.removeClass("is-hidden");
      } else {
        wordBtn.addClass("is-miss");
        window.setTimeout(() => wordBtn.removeClass("is-miss"), 350);
      }
    });
  });

  const options = exercise.options ?? [];
  options.forEach((opt, idx) => {
    const btn = optionsWrap.createEl("button", {
      cls: "mgt-option-btn",
      attr: { "data-shortcut": String(idx + 1) }
    });
    btn.type = "button";
    btn.createSpan({ cls: "mgt-key-hint", text: String(idx + 1) });
    btn.createSpan({ text: opt });

    btn.addEventListener("click", () => {
      if (isAnswered() || !errorLocated) return;
      const isCorrect = checkExerciseAnswer(exercise, opt);
      btn.addClass(isCorrect ? "is-correct" : "is-wrong");
      if (!isCorrect) {
        const buttons = optionsWrap.querySelectorAll<HTMLButtonElement>(".mgt-option-btn");
        buttons.forEach((b, bIdx) => {
          if (checkExerciseAnswer(exercise, options[bIdx])) {
            b.addClass("is-correct");
          }
        });
      }
      finalize(isCorrect, opt);
    });
  });
}

function applyWordWithPunctuation(originalWord: string, replacement: string): string {
  const punctMatch = /([.,!?;:]+)$/.exec(originalWord);
  if (!punctMatch) return replacement;
  if (/[.,!?;:]$/.test(replacement)) return replacement;
  return replacement + punctMatch[1];
}

function renderProofread(
  card: HTMLElement,
  beforeEl: HTMLElement,
  exercise: GrammarExercise,
  isAnswered: () => boolean,
  finalize: (isCorrect: boolean, userAnswer?: string) => void
): void {
  const fixes = exercise.fixes ?? [];
  const totalFixes = fixes.length;
  const fixByWordIndex = new Map<number, ProofreadFix>();
  for (const fix of fixes) {
    fixByWordIndex.set(fix.wordIndex, fix);
  }

  const remainingText = (left: number): string => {
    if (left === totalFixes) {
      return totalFixes === 1 ? "Найди 1 ошибку" : `Найди ${totalFixes} ошибки`;
    }
    return left === 1 ? "Осталась 1 ошибка" : `Осталось: ${left}`;
  };

  const hintEl = card.createDiv({
    cls: "mgt-hint-line",
    text: remainingText(totalFixes)
  });
  card.insertBefore(hintEl, beforeEl);

  const paragraphEl = card.createDiv({
    cls: "mgt-prompt mgt-word-line mgt-proofread-text"
  });
  card.insertBefore(paragraphEl, beforeEl);

  const optionsWrap = card.createDiv({ cls: "mgt-options-grid is-hidden" });
  card.insertBefore(optionsWrap, beforeEl);

  const words = exercise.prompt.split(/\s+/);
  const resolvedIndices = new Set<number>();
  const wordButtons: HTMLButtonElement[] = [];
  let activeWordIdx: number | null = null;
  let hadMistake = false;

  const showOptionsForFix = (fix: ProofreadFix, wordBtn: HTMLButtonElement) => {
    optionsWrap.empty();
    optionsWrap.removeClass("is-hidden");
    hintEl.setText("Выбери замену");

    const shuffledOpts = shuffleTokens(fix.options);
    shuffledOpts.forEach((opt, optIdx) => {
      const btn = optionsWrap.createEl("button", {
        cls: "mgt-option-btn",
        attr: { "data-shortcut": String(optIdx + 1) }
      });
      btn.type = "button";
      btn.createSpan({ cls: "mgt-key-hint", text: String(optIdx + 1) });
      btn.createSpan({ text: opt });

      btn.addEventListener("click", () => {
        if (isAnswered() || activeWordIdx !== fix.wordIndex) return;
        const isFixCorrect = normalizeAnswer(opt) === normalizeAnswer(fix.answer);
        if (!isFixCorrect) hadMistake = true;

        resolvedIndices.add(fix.wordIndex);
        activeWordIdx = null;

        wordBtn.removeClass("is-located");
        wordBtn.addClass(isFixCorrect ? "is-fixed-ok" : "is-fixed-err");
        wordBtn.setText(applyWordWithPunctuation(words[fix.wordIndex], fix.answer));
        wordBtn.disabled = true;

        optionsWrap.addClass("is-hidden");
        optionsWrap.empty();

        const remaining = totalFixes - resolvedIndices.size;
        if (remaining <= 0) {
          hintEl.setText(hadMistake ? "Проверь разбор ниже" : "Текст исправлен");
          finalize(!hadMistake);
        } else {
          hintEl.setText(remainingText(remaining));
        }
      });
    });

    window.requestAnimationFrame(() => {
      optionsWrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  words.forEach((word, idx) => {
    const wordBtn = paragraphEl.createEl("button", {
      cls: "mgt-word-btn mgt-proofread-word",
      text: word
    });
    wordBtn.type = "button";
    wordButtons.push(wordBtn);

    wordBtn.addEventListener("click", () => {
      if (isAnswered() || resolvedIndices.has(idx)) return;
      const fix = fixByWordIndex.get(idx);
      if (fix) {
        if (activeWordIdx !== null && wordButtons[activeWordIdx]) {
          wordButtons[activeWordIdx].removeClass("is-located");
        }
        activeWordIdx = idx;
        wordBtn.addClass("is-located");
        showOptionsForFix(fix, wordBtn);
      } else {
        wordBtn.addClass("is-miss");
        window.setTimeout(() => wordBtn.removeClass("is-miss"), 350);
      }
    });
  });
}

function renderTransform(
  card: HTMLElement,
  beforeEl: HTMLElement,
  exercise: GrammarExercise,
  isAnswered: () => boolean,
  finalize: (isCorrect: boolean, userAnswer?: string) => void
): void {
  const promptEl = card.createDiv({
    cls: "mgt-prompt",
    text: exercise.prompt
  });
  card.insertBefore(promptEl, beforeEl);

  if (exercise.hint) {
    const hintEl = card.createDiv({ cls: "mgt-hint-line", text: exercise.hint });
    card.insertBefore(hintEl, beforeEl);
  }

  const tray = card.createDiv({ cls: "mgt-token-tray" });
  card.insertBefore(tray, beforeEl);

  const bank = card.createDiv({ cls: "mgt-token-bank" });
  card.insertBefore(bank, beforeEl);

  const actions = card.createDiv({ cls: "mgt-actions-row" });
  card.insertBefore(actions, beforeEl);

  const clearBtn = actions.createEl("button", {
    cls: "mgt-secondary-btn",
    text: "Сбросить"
  });
  clearBtn.type = "button";

  const checkBtn = actions.createEl("button", {
    cls: "mgt-primary-btn",
    text: "Проверить"
  });
  checkBtn.type = "button";
  checkBtn.disabled = true;

  const sourceTokens = exercise.tokens ?? exercise.answer.split(/\s+/);
  const shuffled = shuffleTokens(sourceTokens);
  const selectedIndices: number[] = [];

  const syncTokens = () => {
    tray.empty();
    bank.empty();

    if (selectedIndices.length === 0) {
      tray.createSpan({
        cls: "mgt-tray-placeholder",
        text: "Собери фразу"
      });
    } else {
      selectedIndices.forEach((tokenIdx, pos) => {
        const chip = tray.createEl("button", {
          cls: "mgt-token-chip is-placed",
          text: shuffled[tokenIdx]
        });
        chip.type = "button";
        chip.addEventListener("click", () => {
          if (isAnswered()) return;
          selectedIndices.splice(pos, 1);
          syncTokens();
        });
      });
    }

    const usedSet = new Set(selectedIndices);
    shuffled.forEach((word, idx) => {
      const chip = bank.createEl("button", {
        cls: "mgt-token-chip",
        text: word
      });
      chip.type = "button";
      if (usedSet.has(idx)) {
        chip.addClass("is-used");
        chip.disabled = true;
      } else {
        chip.addEventListener("click", () => {
          if (isAnswered()) return;
          selectedIndices.push(idx);
          syncTokens();
        });
      }
    });

    checkBtn.disabled = selectedIndices.length === 0;
  };

  syncTokens();

  clearBtn.addEventListener("click", () => {
    if (isAnswered()) return;
    selectedIndices.length = 0;
    syncTokens();
  });

  checkBtn.addEventListener("click", () => {
    if (isAnswered() || selectedIndices.length === 0) return;
    const assembled = selectedIndices.map((i) => shuffled[i]).join(" ");
    const isCorrect = checkExerciseAnswer(exercise, assembled);
    tray.addClass(isCorrect ? "is-correct" : "is-wrong");
    actions.addClass("is-hidden");
    finalize(isCorrect, assembled);
  });
}

function renderInput(
  card: HTMLElement,
  beforeEl: HTMLElement,
  exercise: GrammarExercise,
  isAnswered: () => boolean,
  finalize: (isCorrect: boolean, userAnswer?: string) => void
): void {
  const promptEl = card.createDiv({
    cls: "mgt-prompt",
    text: exercise.prompt
  });
  card.insertBefore(promptEl, beforeEl);

  if (exercise.hint) {
    const hintEl = card.createDiv({
      cls: "mgt-hint-line",
      text: exercise.hint
    });
    card.insertBefore(hintEl, beforeEl);
  }

  const formRow = card.createDiv({ cls: "mgt-input-row" });
  card.insertBefore(formRow, beforeEl);

  const input = formRow.createEl("input", {
    cls: "mgt-input-field",
    type: "text",
    attr: {
      placeholder: "Введите ответ...",
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: "false"
    }
  });

  const submitBtn = formRow.createEl("button", {
    cls: "mgt-primary-btn",
    text: "Проверить"
  });
  submitBtn.type = "button";

  const submit = () => {
    if (isAnswered()) return;
    const val = input.value;
    const isCorrect = checkExerciseAnswer(exercise, val);
    input.disabled = true;
    input.addClass(isCorrect ? "is-correct" : "is-wrong");
    submitBtn.addClass("is-hidden");
    finalize(isCorrect, val.trim() || "—");
  };

  submitBtn.addEventListener("click", submit);
  input.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      submit();
    }
  });

  const isTouchDevice =
    document.body.classList.contains("is-mobile") ||
    document.body.classList.contains("is-tablet");
  if (!isTouchDevice) {
    window.requestAnimationFrame(() => input.focus());
  }
}

function renderFeedback(
  slot: HTMLElement,
  exercise: GrammarExercise,
  isCorrect: boolean,
  userAnswer: string | undefined,
  onNext: () => void,
  shouldAutoAdvance: boolean,
  registerTimer: (id: number) => void,
  cancelAutoAdvance: () => void
): void {
  slot.empty();
  const box = slot.createDiv({
    cls: `mgt-feedback ${isCorrect ? "is-correct" : "is-wrong"} ${
      shouldAutoAdvance ? "is-auto" : ""
    }`
  });

  const head = box.createDiv({ cls: "mgt-feedback-head" });
  head.createSpan({
    cls: "mgt-feedback-status",
    text: isCorrect ? "Верно" : "Ошибка"
  });

  if (!isCorrect && exercise.type !== "proofread") {
    head.createSpan({
      cls: "mgt-feedback-answer",
      text: `Ответ: ${exercise.answer}`
    });
  } else if (userAnswer && exercise.type === "transform") {
    head.createSpan({
      cls: "mgt-feedback-answer",
      text: exercise.answer
    });
  }

  if (exercise.type === "proofread" && exercise.fixes && exercise.fixes.length > 0) {
    const list = box.createDiv({ cls: "mgt-feedback-list" });
    for (const fix of exercise.fixes) {
      const row = list.createDiv({ cls: "mgt-feedback-fix-row" });
      row.createSpan({ cls: "mgt-feedback-fix-ans", text: fix.answer });
      if (fix.explanation) {
        row.createSpan({
          cls: "mgt-feedback-explanation",
          text: ` — ${fix.explanation}`
        });
      }
    }
  } else {
    box.createDiv({
      cls: "mgt-feedback-explanation",
      text: exercise.explanation
    });
  }

  const nextRow = box.createDiv({ cls: "mgt-feedback-actions" });
  const nextBtn = nextRow.createEl("button", {
    cls: "mgt-primary-btn mgt-next-btn",
    text: "Дальше"
  });
  nextBtn.type = "button";
  nextBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    onNext();
  });

  if (shouldAutoAdvance) {
    box.createDiv({ cls: "mgt-auto-bar" });
    const delayMs = exercise.type === "proofread" ? 1300 : 900;
    box.style.setProperty("--mgt-auto-ms", `${delayMs}ms`);

    const timerId = window.setTimeout(() => {
      onNext();
    }, delayMs);
    registerTimer(timerId);

    // Tap anywhere on the feedback box to pause auto-advance and read
    box.addEventListener("click", () => {
      cancelAutoAdvance();
      box.removeClass("is-auto");
    });
  }

  window.requestAnimationFrame(() => {
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
}