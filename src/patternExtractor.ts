import { GrammarExercise } from "./types";

interface PrepPattern {
  regex: RegExp;
  prepGroup: number;
  topicId: string;
  distractors: [string, string, string];
  explanation: string;
}

const GERUND_TABLE: Record<string, [string, string]> = {
  being: ["be", "been"],
  having: ["have", "had"],
  doing: ["do", "done"],
  making: ["make", "made"],
  going: ["go", "gone"],
  coming: ["come", "came"],
  taking: ["take", "taken"],
  getting: ["get", "got"],
  giving: ["give", "given"],
  knowing: ["know", "known"],
  thinking: ["think", "thought"],
  seeing: ["see", "seen"],
  looking: ["look", "looked"],
  working: ["work", "worked"],
  reading: ["read", "read"],
  writing: ["write", "written"],
  trying: ["try", "tried"],
  saying: ["say", "said"],
  telling: ["tell", "told"],
  asking: ["ask", "asked"],
  leaving: ["leave", "left"],
  keeping: ["keep", "kept"],
  finding: ["find", "found"],
  using: ["use", "used"],
  waiting: ["wait", "waited"],
  running: ["run", "ran"],
  living: ["live", "lived"],
  feeling: ["feel", "felt"],
  becoming: ["become", "became"],
  putting: ["put", "put"],
  bringing: ["bring", "brought"],
  starting: ["start", "started"],
  stopping: ["stop", "stopped"],
  changing: ["change", "changed"],
  moving: ["move", "moved"],
  paying: ["pay", "paid"],
  playing: ["play", "played"],
  spending: ["spend", "spent"],
  learning: ["learn", "learned"],
  listening: ["listen", "listened"],
  speaking: ["speak", "spoken"],
  talking: ["talk", "talked"],
  showing: ["show", "shown"],
  helping: ["help", "helped"],
  turning: ["turn", "turned"],
  holding: ["hold", "held"],
  losing: ["lose", "lost"],
  winning: ["win", "won"],
  buying: ["buy", "bought"],
  building: ["build", "built"],
  sending: ["send", "sent"],
  understanding: ["understand", "understood"],
  remembering: ["remember", "remembered"],
  forgetting: ["forget", "forgotten"],
  choosing: ["choose", "chosen"],
  breaking: ["break", "broken"],
  following: ["follow", "followed"],
  creating: ["create", "created"],
  growing: ["grow", "grown"],
  opening: ["open", "opened"],
  closing: ["close", "closed"],
  wasting: ["waste", "wasted"],
  worrying: ["worry", "worried"],
  walking: ["walk", "walked"],
  sitting: ["sit", "sat"],
  standing: ["stand", "stood"],
  calling: ["call", "called"],
  hearing: ["hear", "heard"],
  watching: ["watch", "watched"]
};

const PREP_PATTERNS: PrepPattern[] = [
  {
    regex: /\bdepend(?:s|ed|ing)?\s+(on|upon)\b/i,
    prepGroup: 1,
    topicId: "prepositions-verbs-adjectives-2",
    distractors: ["from", "of", "at"],
    explanation: "Устойчивое управление: depend on / upon."
  },
  {
    regex: /\brel(?:y|ies|ied|ying)\s+(on|upon)\b/i,
    prepGroup: 1,
    topicId: "prepositions-verbs-adjectives-2",
    distractors: ["at", "in", "for"],
    explanation: "Устойчивое управление: rely on («полагаться на»)."
  },
  {
    regex: /\bconsist(?:s|ed|ing)?\s+(of)\b/i,
    prepGroup: 1,
    topicId: "prepositions-verbs-adjectives-2",
    distractors: ["from", "in", "with"],
    explanation: "Устойчивое управление: consist of («состоять из»)."
  },
  {
    regex: /\bresult(?:s|ed|ing)?\s+(from)\b/i,
    prepGroup: 1,
    topicId: "prepositions-verbs-adjectives-2",
    distractors: ["of", "to", "at"],
    explanation: "Result from указывает на причину («вытекать из»)."
  },
  {
    regex: /\bproud\s+(of)\b/i,
    prepGroup: 1,
    topicId: "prepositions-verbs-adjectives-2",
    distractors: ["for", "with", "about"],
    explanation: "Устойчивое управление: proud of."
  },
  {
    regex: /\bfamous\s+(for)\b/i,
    prepGroup: 1,
    topicId: "prepositions-verbs-adjectives-2",
    distractors: ["of", "with", "about"],
    explanation: "Устойчивое управление: famous for."
  },
  {
    regex: /\bsatisfied\s+(with)\b/i,
    prepGroup: 1,
    topicId: "prepositions-verbs-adjectives-2",
    distractors: ["of", "for", "on"],
    explanation: "Устойчивое управление: satisfied with."
  },
  {
    regex: /\bapologiz(?:e|es|ed|ing)\s+(for)\b/i,
    prepGroup: 1,
    topicId: "prepositions-verbs-adjectives-2",
    distractors: ["on", "about", "of"],
    explanation: "Устойчивое управление: apologize for."
  },
  {
    regex: /\bresponsible\s+(for)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["of", "to", "at"],
    explanation: "Устойчивое управление: responsible for."
  },
  {
    regex: /\baware\s+(of)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["about", "for", "with"],
    explanation: "Устойчивое управление: aware of."
  },
  {
    regex: /\bcapable\s+(of)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["to", "for", "with"],
    explanation: "Устойчивое управление: capable of."
  },
  {
    regex: /\binterested\s+(in)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["on", "at", "for"],
    explanation: "Устойчивое управление: interested in."
  },
  {
    regex: /\bsucceed(?:s|ed|ing)?\s+(in)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["on", "at", "to"],
    explanation: "Устойчивое управление: succeed in."
  },
  {
    regex: /\binsist(?:s|ed|ing)?\s+(on)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["in", "at", "for"],
    explanation: "Устойчивое управление: insist on."
  },
  {
    regex: /\bfocus(?:es|ed|ing)?\s+(on)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["at", "in", "for"],
    explanation: "Устойчивое управление: focus on."
  },
  {
    regex: /\bbased\s+(on)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["from", "in", "with"],
    explanation: "Устойчивое управление: based on."
  },
  {
    regex: /\bsimilar\s+(to)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["with", "from", "as"],
    explanation: "Устойчивое управление: similar to."
  },
  {
    regex: /\bfamiliar\s+(with)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["to", "of", "for"],
    explanation: "Устойчивое управление: familiar with."
  },
  {
    regex: /\btired\s+(of)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["from", "with", "by"],
    explanation: "Устойчивое управление: tired of."
  },
  {
    regex: /\bafraid\s+(of)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["from", "with", "about"],
    explanation: "Устойчивое управление: afraid of."
  },
  {
    regex: /\bgood\s+(at)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["in", "on", "with"],
    explanation: "Устойчивое управление: good at."
  },
  {
    regex: /\baddicted\s+(to)\b/i,
    prepGroup: 1,
    topicId: "prep-dependent",
    distractors: ["with", "on", "for"],
    explanation: "Устойчивое управление: addicted to."
  },
  {
    regex: /\b(in)\s+the\s+end\b(?!\s+of\b)/i,
    prepGroup: 1,
    topicId: "prepositions-at-in-on-edge",
    distractors: ["at", "on", "by"],
    explanation: "«In the end» означает «в конце концов / в итоге»."
  },
  {
    regex: /\b(at)\s+the\s+(?:end|beginning)\s+of\b/i,
    prepGroup: 1,
    topicId: "prepositions-at-in-on-edge",
    distractors: ["in", "on", "by"],
    explanation: "Перед «...of something» для границ периода ставится at."
  },
  {
    regex: /\b(by)\s+(?:mistake|accident)\b/i,
    prepGroup: 1,
    topicId: "prepositions-at-in-on-edge",
    distractors: ["on", "in", "with"],
    explanation: "Устойчивое сочетание: by mistake / by accident."
  }
];

const PAST_MODAL_NON_V3 = new Set([
  "to", "a", "an", "the", "my", "your", "his", "her", "its", "our", "their",
  "this", "that", "these", "those", "some", "any", "no", "much", "many",
  "more", "most", "enough", "it", "them", "him", "me", "us", "you", "one",
  "all", "nothing", "something", "everything", "time", "money", "work", "not"
]);

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function makeExerciseId(topicId: string, sentence: string, answer: string): string {
  const hash = fnv1a(`${topicId}|${sentence}|${answer}`).toString(16).padStart(8, "0");
  return `book-${hash}`;
}

function seededShuffle(items: string[], seed: number): string[] {
  const arr = [...items];
  let state = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function matchCase(template: string, candidate: string): string {
  if (!template || !candidate) return candidate;
  const first = template[0];
  if (first >= "A" && first <= "Z") {
    return candidate[0].toUpperCase() + candidate.slice(1);
  }
  return candidate[0].toLowerCase() + candidate.slice(1);
}

function cleanSentence(raw: string): string {
  return raw
    .replace(/[*_`~]/g, "")
    .replace(/^[\s"“«'—–-]+/, "")
    .replace(/[\s"”»']+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isLikelyEnglish(text: string): boolean {
  if (/[а-яёА-ЯЁ]/.test(text)) return false;
  if (/https?:\/\/|www\./i.test(text)) return false;
  const letters = text.match(/\p{L}/gu);
  if (!letters || letters.length < 20) return false;
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  return latin / letters.length >= 0.9;
}

export function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const protectedText = normalized.replace(
    /\b(Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e)\./gi,
    "$1\u0000"
  );

  return protectedText
    .split(/(?<=[.!?])\s+(?=[A-Z"“«])/)
    .map((part) => cleanSentence(part.replace(/\u0000/g, ".")))
    .filter((s) => s.length >= 35 && s.length <= 210 && isLikelyEnglish(s));
}

function findSingleTokenIndex(
  sentence: string,
  targetOffset: number,
  targetText: string
): number {
  if (/\s/.test(targetText) || !/^[A-Za-z']+$/.test(targetText)) {
    return -1;
  }
  const tokenRegex = /\S+/g;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = tokenRegex.exec(sentence)) !== null) {
    if (match.index === targetOffset && match[0] === targetText) {
      return index;
    }
    index++;
  }
  return -1;
}

function buildClozeOrError(
  sentence: string,
  start: number,
  matchedText: string,
  topicId: string,
  distractors: [string, string, string],
  explanation: string,
  sourceBook?: string,
  allowError = true
): GrammarExercise {
  const answer = matchedText;
  const id = makeExerciseId(topicId, sentence, answer);
  const seed = fnv1a(id);
  const casedDistractors = distractors.map((d) => matchCase(answer, d));

  if (allowError && seed % 5 < 2) {
    const tokenIdx = findSingleTokenIndex(sentence, start, matchedText);
    const brokenWord = casedDistractors[0];
    if (tokenIdx >= 0 && !/\s/.test(brokenWord)) {
      const words = sentence.split(/\s+/);
      words[tokenIdx] = brokenWord;
      return {
        id,
        topicId,
        type: "error",
        prompt: words.join(" "),
        errorWordIndex: tokenIdx,
        options: seededShuffle([answer, casedDistractors[1], casedDistractors[2]], seed),
        answer,
        explanation,
        sourceBook
      };
    }
  }

  const prompt =
    sentence.slice(0, start) + "___" + sentence.slice(start + matchedText.length);

  return {
    id,
    topicId,
    type: "cloze",
    prompt,
    options: seededShuffle([answer, ...casedDistractors], seed),
    answer,
    explanation,
    sourceBook
  };
}

function getGroupOffset(match: RegExpExecArray, groupText: string): number {
  const full = match[0];
  const innerOffset = full.toLowerCase().lastIndexOf(groupText.toLowerCase());
  return match.index + (innerOffset >= 0 ? innerOffset : 0);
}

export function extractExerciseFromSentence(
  sentence: string,
  sourceBook?: string
): GrammarExercise | null {
  // 1. Concession: Despite / In spite of vs Although / Even though
  const despiteMatch = /\b(In spite of|Despite)\b/i.exec(sentence);
  if (despiteMatch) {
    return buildClozeOrError(
      sentence,
      despiteMatch.index,
      despiteMatch[1],
      "linking-concession",
      ["Although", "Even though", "Whereas"],
      "Перед существительным или герундием используются предлоги Despite / In spite of.",
      sourceBook,
      false
    );
  }

  const althoughMatch = /\b(Although|Even though)\b/i.exec(sentence);
  if (althoughMatch) {
    return buildClozeOrError(
      sentence,
      althoughMatch.index,
      althoughMatch[1],
      "linking-concession",
      ["Despite", "In spite of", "Because of"],
      "Перед полным придаточным предложением ставится союз Although / Even though.",
      sourceBook,
      false
    );
  }

  // 2. Past Modals: must/can't/might/should/needn't + have + V3
  const pastModalMatch =
    /\b(must|can't|cannot|couldn't|might|should|shouldn't|needn't)\s+(have)\s+([a-z]{3,})\b/i.exec(
      sentence
    );
  if (pastModalMatch && !PAST_MODAL_NON_V3.has(pastModalMatch[3].toLowerCase())) {
    const haveText = pastModalMatch[2];
    const haveOffset = pastModalMatch.index + pastModalMatch[1].length + 1;
    return buildClozeOrError(
      sentence,
      haveOffset,
      haveText,
      "modals-past-deduction",
      ["had", "has", "having"],
      "Модальные глаголы в отсылке к прошлому строятся по схеме: modal + have + V3.",
      sourceBook,
      true
    );
  }

  // 3. Gerund after prepositions & worth
  const gerundMatch = /\b(without|instead of|before|after|worth)\s+([a-z]{4,}ing)\b/i.exec(
    sentence
  );
  if (gerundMatch) {
    const gerund = gerundMatch[2];
    const forms = GERUND_TABLE[gerund.toLowerCase()];
    if (forms) {
      const [base, past] = forms;
      const gerundOffset = getGroupOffset(gerundMatch, gerund);
      const trigger = gerundMatch[1].toLowerCase();
      const explanation =
        trigger === "worth"
          ? "После прилагательного worth всегда используется герундий (V-ing)."
          : `После предлога «${trigger}» глагол всегда ставится в форму герундия (V-ing).`;
      return buildClozeOrError(
        sentence,
        gerundOffset,
        gerund,
        "gerund-prepositions-it",
        [`to ${base}`, base, past === base ? `${base}s` : past],
        explanation,
        sourceBook,
        false
      );
    }
  }

  // 4. Dependent & edge prepositions
  for (const pat of PREP_PATTERNS) {
    const m = pat.regex.exec(sentence);
    if (m && m[pat.prepGroup]) {
      const prep = m[pat.prepGroup];
      const prepOffset = getGroupOffset(m, prep);
      return buildClozeOrError(
        sentence,
        prepOffset,
        prep,
        pat.topicId,
        pat.distractors,
        pat.explanation,
        sourceBook,
        true
      );
    }
  }

  // 5. Purpose & reason: due to / owing to / because of / in order to
  const reasonMatch = /\b(due to|owing to|because of)\b/i.exec(sentence);
  if (reasonMatch) {
    return buildClozeOrError(
      sentence,
      reasonMatch.index,
      reasonMatch[1],
      "clauses-purpose-reason",
      ["because", "although", "while"],
      "Перед существительным или именной группой ставятся предлоги due to / owing to / because of.",
      sourceBook,
      false
    );
  }

  const purposeMatch = /\b(in order to|so as to)\b/i.exec(sentence);
  if (purposeMatch) {
    return buildClozeOrError(
      sentence,
      purposeMatch.index,
      purposeMatch[1],
      "clauses-purpose-reason",
      ["so that", "for", "due to"],
      "Перед начальной формой глагола для обозначения цели используется (in order) to.",
      sourceBook,
      false
    );
  }

  // 6. Conditionals without if: unless / in case / otherwise
  const unlessMatch = /\b(unless)\b/i.exec(sentence);
  if (unlessMatch) {
    return buildClozeOrError(
      sentence,
      unlessMatch.index,
      unlessMatch[1],
      "clauses-if-unless-otherwise",
      ["otherwise", "despite", "during"],
      "Unless означает «если не» и вводит условное придаточное.",
      sourceBook,
      false
    );
  }

  const otherwiseMatch = /[;,]\s*(otherwise)\b/i.exec(sentence);
  if (otherwiseMatch) {
    const word = otherwiseMatch[1];
    const offset = getGroupOffset(otherwiseMatch, word);
    return buildClozeOrError(
      sentence,
      offset,
      word,
      "clauses-if-unless-otherwise",
      ["unless", "despite", "although"],
      "Otherwise («в противном случае») связывает два предложения.",
      sourceBook,
      false
    );
  }

  // 7. Used to (past habit/state)
  const usedToMatch = /\b(used to)\s+[a-z]{2,}\b/i.exec(sentence);
  if (usedToMatch) {
    const before = sentence.slice(Math.max(0, usedToMatch.index - 16), usedToMatch.index);
    const isBeGetUsed = /\b(?:am|is|are|was|were|been|get|gets|got|getting|'m|'s|'re)\s+$/i.test(
      before
    );
    if (!isBeGetUsed) {
      return buildClozeOrError(
        sentence,
        usedToMatch.index,
        usedToMatch[1],
        "habits-used-to-would",
        ["use to", "was used to", "get used to"],
        "Прошлые регулярные привычки и состояния выражаются через «used to + V1».",
        sourceBook,
        false
      );
    }
  }

  // 8. So vs Such + a/an
  const suchMatch = /\b(such)\s+(?:a|an)\s+[a-z]{3,}/i.exec(sentence);
  if (suchMatch) {
    return buildClozeOrError(
      sentence,
      suchMatch.index,
      suchMatch[1],
      "quantifiers-so-such-too-enough",
      ["so", "too", "very"],
      "Перед исчисляемым существительным с артиклем (a/an) ставится such, а не so.",
      sourceBook,
      true
    );
  }

  // 9. Non-defining relative clause after comma (, which / , who)
  const relWhichMatch =
    /,\s+(which)\s+(?:is|was|are|were|has|have|had|can|could|would|will|means|meant|makes|made|shows|showed)\b/.exec(
      sentence
    );
  if (relWhichMatch) {
    const word = relWhichMatch[1];
    const offset = getGroupOffset(relWhichMatch, word);
    return buildClozeOrError(
      sentence,
      offset,
      word,
      "clauses-relative",
      ["that", "what", "who"],
      "В выделенном запятой non-defining придаточном слово that запрещено — используется which.",
      sourceBook,
      true
    );
  }

  // 10. There vs It (existence vs time/evaluation)
  const thereMatch = /\b(There)\s+(?:seems|seemed|appears|appeared|used)\s+to\s+be\b/.exec(
    sentence
  );
  if (thereMatch) {
    return buildClozeOrError(
      sentence,
      thereMatch.index,
      thereMatch[1],
      "syntax-there-it-cleft",
      ["It", "This", "That"],
      "Указание на наличие/существование объекта строится через вводное There.",
      sourceBook,
      true
    );
  }

  // 11. Time & contrast conjunctions
  const timeMatch = /\b(By the time|As soon as|whereas)\b/i.exec(sentence);
  if (timeMatch) {
    const matched = timeMatch[1];
    const lower = matched.toLowerCase();
    const distractors: [string, string, string] =
      lower === "whereas"
        ? ["despite", "during", "until"]
        : ["Until", "During", "Whereas"];
    const explanation =
      lower === "whereas"
        ? "Whereas («тогда как») противопоставляет два факта."
        : lower === "by the time"
          ? "«By the time» — «к тому моменту, как...»."
          : "«As soon as» — «как только...».";
    return buildClozeOrError(
      sentence,
      timeMatch.index,
      matched,
      "clauses-time-contrast",
      distractors,
      explanation,
      sourceBook,
      false
    );
  }

  // 12. Past ability: managed to / was able to
  const abilMatch = /\b(managed to|was able to|were able to)\b/i.exec(sentence);
  if (abilMatch && !/\b(?:not|never|n't)\s+$/i.test(sentence.slice(0, abilMatch.index))) {
    return buildClozeOrError(
      sentence,
      abilMatch.index,
      abilMatch[1],
      "modals-ability-permission",
      ["could", "can", "might"],
      "Разовый успех в конкретной ситуации в прошлом — managed to / was able to.",
      sourceBook,
      false
    );
  }

  // 13. Negative inversion at sentence start
  const invMatch =
    /^(Never|Seldom|Rarely|Little|Not only)\s+(have|has|had|did|do|does|was|were|is|are|can|could|will|would)\s+(I|you|he|she|we|they|it)\b/.exec(
      sentence
    );
  if (invMatch) {
    const aux = invMatch[2];
    const subj = invMatch[3];
    const target = `${aux} ${subj}`;
    const offset = invMatch[1].length + 1;
    const altAux = aux === "did" ? "had" : "did";
    return buildClozeOrError(
      sentence,
      offset,
      target,
      "syntax-inversion-cleft",
      [`${subj} ${aux}`, `${subj} ${altAux}`, `${altAux} ${subj}`],
      `После «${invMatch[1]}» в начале предложения требуется инверсия: вспомогательный глагол перед подлежащим.`,
      sourceBook,
      false
    );
  }

  return null;
}