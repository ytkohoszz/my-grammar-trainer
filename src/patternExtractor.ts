import {
  VerbForms,
  findByParticiple,
  findByPastSimple,
  isKnownVerbForm,
  pickFormDistractors
} from "./verbForms";
import { ExerciseOrigin, GrammarExercise } from "./types";

export interface ExtractMeta {
  contextBefore?: string;
  contextAfter?: string;
  sourceCfi?: string;
  sourceBookPath?: string;
  origin?: ExerciseOrigin;
}

export interface SentenceUnit {
  sentence: string;
  contextBefore?: string;
  contextAfter?: string;
}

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

function makeExerciseId(
  topicId: string,
  sentence: string,
  answer: string,
  prefix = "book"
): string {
  const hash = fnv1a(`${topicId}|${sentence}|${answer}`).toString(16).padStart(8, "0");
  return `${prefix}-${hash}`;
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

const MAX_CONTEXT_LEN = 180;
const MIN_CONTEXT_LEN = 12;

const AUX_WORDS = new Set([
  "is", "am", "are", "was", "were", "be", "been", "being",
  "has", "have", "had", "having", "do", "does", "did",
  "will", "would", "can", "could", "shall", "should", "may", "might", "must"
]);

const NOT_VERB_ING = new Set([
  "morning", "evening", "thing", "things", "something", "nothing", "anything",
  "everything", "during", "ceiling", "king", "spring", "string", "ring"
]);

const FOOTNOTE_RE =
  /\[\d{1,3}\]|\[[a-z]\]|[\u00B9\u00B2\u00B3\u2070-\u2079]|\b(?:ibid|op\.\s?cit|isbn|copyright|all rights reserved)\b|\b(?:pp?\.|fig\.|cf\.)\s*\d|[a-z][.!?,;]["”']?\d{1,3}(?:\s|$)|^\d{1,2}\s|https?:|www\./i;

const LIST_START_RE = /^\s*(?:\d+[.)]|[•\-*]|\([a-z0-9]{1,3}\))\s/i;

const CAPS_RUN_RE = /(?:\b[A-Z][\w'’-]*\s+){3}[A-Z]/;

function hasVerbSignal(sentence: string): boolean {
  const words = sentence.toLowerCase().match(/[a-z']+/g) ?? [];
  return words.some(
    (w) =>
      AUX_WORDS.has(w) ||
      isKnownVerbForm(w) ||
      /n't$/.test(w) ||
      /^[a-z]{3,}ed$/.test(w) ||
      (/^[a-z]{3,}ing$/.test(w) && !NOT_VERB_ING.has(w))
  );
}

function looksLikeList(sentence: string): boolean {
  const segments = sentence.split(/[,;]/);
  if (segments.length < 4) return false;
  const totalWords = segments.reduce(
    (sum, seg) => sum + (seg.trim().split(/\s+/).filter(Boolean).length || 0),
    0
  );
  return totalWords / segments.length <= 3.5;
}

export function isNoisySentence(sentence: string): boolean {
  if (!hasVerbSignal(sentence)) return true;
  if (FOOTNOTE_RE.test(sentence)) return true;
  if (LIST_START_RE.test(sentence)) return true;
  if (CAPS_RUN_RE.test(sentence)) return true;
  return looksLikeList(sentence);
}

function splitRawSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const protectedText = normalized.replace(
    /\b(Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e)\./gi,
    "$1\u0000"
  );

  return protectedText
    .split(/(?<=[.!?])\s+(?=[A-Z"“«])/)
    .map((part) => cleanSentence(part.replace(/\u0000/g, ".")));
}

function pickContext(candidate: string | undefined): string | undefined {
  if (!candidate) return undefined;
  if (candidate.length < MIN_CONTEXT_LEN || candidate.length > MAX_CONTEXT_LEN) {
    return undefined;
  }
  if (/[а-яёА-ЯЁ]/.test(candidate) || isNoisySentence(candidate)) return undefined;
  return candidate;
}

export function splitIntoSentencesWithContext(text: string): SentenceUnit[] {
  const raw = splitRawSentences(text);
  const units: SentenceUnit[] = [];

  raw.forEach((sentence, idx) => {
    if (sentence.length < 35 || sentence.length > 210 || !isLikelyEnglish(sentence)) {
      return;
    }
    units.push({
      sentence,
      contextBefore: pickContext(raw[idx - 1]),
      contextAfter: pickContext(raw[idx + 1])
    });
  });

  return units;
}

export function splitIntoSentences(text: string): string[] {
  return splitIntoSentencesWithContext(text).map((unit) => unit.sentence);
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

// Offset of a capture group that closes the match (earlier text consumed, later text in lookahead)
function endGroupOffset(match: RegExpExecArray, groupText: string): number {
  return match.index + match[0].length - groupText.length;
}

function buildChoiceCloze(
  sentence: string,
  start: number,
  matchedText: string,
  topicId: string,
  wrongOptions: string[],
  explanation: string,
  sourceBook?: string
): GrammarExercise {
  const id = makeExerciseId(topicId, sentence, matchedText);
  const options = [matchedText, ...wrongOptions.map((o) => matchCase(matchedText, o))];
  return {
    id,
    topicId,
    type: "cloze",
    prompt: sentence.slice(0, start) + "___" + sentence.slice(start + matchedText.length),
    options: seededShuffle(options, fnv1a(id)),
    answer: matchedText,
    explanation,
    sourceBook
  };
}

function findMatch(
  regex: RegExp,
  sentence: string,
  accept: (m: RegExpExecArray) => boolean
): RegExpExecArray | null {
  const global = new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : regex.flags + "g");
  let m: RegExpExecArray | null;
  while ((m = global.exec(sentence)) !== null) {
    if (accept(m)) return m;
    if (m[0].length === 0) global.lastIndex++;
  }
  return null;
}

function isParticipleWord(word: string, allowRegular: boolean): boolean {
  if (findByParticiple(word)) return true;
  return allowRegular && /^[a-z]{3,}ed$/i.test(word);
}

const SINCE_POINT_RE =
  /\bsince\s+(?:\d{4}\b|then\b|last\b|yesterday\b|childhood\b|(?:the|that|this)\s+(?:day|time|moment|year|week|month|morning)\b|(?:january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b)/i;

const PP_MARKER_RE =
  /\b(?:since\s+(?:\d{4}|then|last|yesterday|childhood|the|that|this)|for\s+(?:over\s+|almost\s+|nearly\s+|about\s+)?(?:\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|several|many|few|some|a few|a couple of)\s+(?:\w+\s+)?(?:years?|months?|weeks?|days?|hours?|minutes?|decades?|centuries)|already|yet|never|ever|so far|recently|lately|just)\b/i;

const PAST_MARKER_RE =
  /\b(?:\w+\s+ago|yesterday|last\s+(?:week|month|year|night|summer|winter|spring|autumn|century|time|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|in\s+(?:1[0-9]{3}|20[0-9]{2}))\b/i;

const NOT_PAST_ONLY = new Set(["left", "rose", "lay", "laid", "hung", "tore", "set", "put", "cut", "let"]);

const PS_PRECEDING_BLOCKERS = new Set([
  "have", "has", "had", "was", "were", "been", "be", "is", "are", "am", "being",
  "get", "got", "gets", "getting", "to", "did", "didn't", "do", "does", "don't",
  "will", "would", "could", "should", "might", "must", "can", "may", "not", "never"
]);

const A_BEFORE_VOWEL = new Set([
  "university", "universities", "universe", "universal", "unique", "uniform", "union", "unit",
  "united", "useful", "useless", "used", "use", "user", "usual", "usually", "european", "euro",
  "one", "ubiquitous", "utensil", "utility", "utopia", "unicorn", "unanimous", "eulogy", "usage",
  "usable", "unified", "unilateral", "uranium", "once"
]);

const AN_BEFORE_CONSONANT = new Set([
  "hour", "hourly", "honest", "honesty", "honor", "honour", "honorable", "honourable", "heir",
  "heiress", "herb"
]);

const SUPERLATIVE_RE =
  /\b(the)\s+(?:most\s+[a-z]+(?:ful|ous|ive|ant|ent|able|ible|ical|ic|ing|ed)|best|worst|greatest|biggest|smallest|largest|longest|shortest|highest|lowest|oldest|youngest|newest|latest|easiest|hardest|strongest|weakest|fastest|slowest|richest|poorest|happiest|saddest|finest|deepest|darkest|nearest|farthest|furthest|loneliest)\b/;

function extractVerbFormExercise(
  sentence: string,
  start: number,
  answerWord: string,
  verb: VerbForms,
  topicId: string,
  explanation: string,
  sourceBook: string | undefined
): GrammarExercise | null {
  const distractors = pickFormDistractors(verb, answerWord);
  if (!distractors) return null;
  return buildClozeOrError(
    sentence,
    start,
    answerWord,
    topicId,
    distractors,
    explanation,
    sourceBook,
    true
  );
}

// Conditionals and Past Perfect: specific enough to run before the generic detectors
function extractConditionalOrPastPerfect(
  sentence: string,
  sourceBook?: string
): GrammarExercise | null {
  const thirdCond = findMatch(
    /\bif\b[^.;!?]{0,80}?\b(had)(?=\s+(?:not\s+|never\s+|only\s+|just\s+)?([a-z]{3,})\b)/i,
    sentence,
    (m) => isParticipleWord(m[2], true)
  );
  if (thirdCond) {
    return buildClozeOrError(
      sentence,
      endGroupOffset(thirdCond, thirdCond[1]),
      thirdCond[1],
      "cond-third-mixed",
      ["would have", "have", "has"],
      "Нереальное прошлое: в придаточной части с if — had + V3, в главной — would have + V3.",
      sourceBook,
      false
    );
  }

  const wouldHave = findMatch(
    /\bwould\s+(have)(?=\s+(?:not\s+|never\s+|also\s+)?([a-z]{3,})\b)/i,
    sentence,
    (m) => isParticipleWord(m[2], true) && !PAST_MODAL_NON_V3.has(m[2].toLowerCase())
  );
  if (wouldHave) {
    return buildClozeOrError(
      sentence,
      endGroupOffset(wouldHave, wouldHave[1]),
      wouldHave[1],
      "cond-third-mixed",
      ["had", "has", "having"],
      "Нереальный результат в прошлом: would + have + V3.",
      sourceBook,
      true
    );
  }

  const ifWere = /(?<!\bas\s)\bif\s+(?:I|he|she|it)\s+(were)\b/i.exec(sentence);
  if (ifWere) {
    return buildClozeOrError(
      sentence,
      endGroupOffset(ifWere, ifWere[1]),
      ifWere[1],
      "cond-second",
      ["would be", "are", "been"],
      "В нереальном настоящем после if для всех лиц используется were (If I were you…).",
      sourceBook,
      false
    );
  }

  const pastPerfect = findMatch(
    /\b(had)(?=\s+(?:already\s+|never\s+|just\s+|not\s+)?([a-z]{3,})\b)/i,
    sentence,
    (m) =>
      isParticipleWord(m[2], true) &&
      !/^(?:to|better)$/i.test(m[2]) &&
      /\b(?:before|after|by the time|already)\b/i.test(sentence)
  );
  if (pastPerfect) {
    return buildClozeOrError(
      sentence,
      endGroupOffset(pastPerfect, pastPerfect[1]),
      pastPerfect[1],
      "tenses-past-perfect",
      ["has", "have", "having"],
      "Past Perfect (had + V3) выражает действие, завершённое раньше другого момента в прошлом.",
      sourceBook,
      true
    );
  }

  return null;
}

// Present Perfect vs Past Simple, passive voice, articles: broad patterns that run last
function extractLatePatterns(sentence: string, sourceBook?: string): GrammarExercise | null {
  const hasAuxHave = /\b(?:have|has|had)\b/i.test(sentence);

  // Present Perfect with since + point in time: choose the whole verb group
  if (SINCE_POINT_RE.test(sentence)) {
    const since = findMatch(
      /\b(ha(?:ve|s))\s+([a-z]{3,})\b/i,
      sentence,
      (m) => Boolean(findByParticiple(m[2]))
    );
    const verb = since ? findByParticiple(since[2]) : undefined;
    if (since && verb) {
      const aux = since[1];
      const wrongPast = verb.v2 !== verb.v3 ? `${aux} ${verb.v2}` : `${aux} ${verb.v1}`;
      const candidates = [verb.v2, verb.v1, wrongPast].filter(
        (opt, idx, arr) => opt.toLowerCase() !== since[0].toLowerCase() && arr.indexOf(opt) === idx
      );
      if (candidates.length === 3) {
        return buildChoiceCloze(
          sentence,
          since.index,
          since[0],
          "tenses-pp-vs-past",
          candidates,
          "Since + момент времени требует Present Perfect (have/has + V3), а не Past Simple.",
          sourceBook
        );
      }
    }
  }

  // Present Perfect already in the text: choose the correct V3 form
  if (PP_MARKER_RE.test(sentence) && !PAST_MARKER_RE.test(sentence)) {
    const pp = findMatch(
      /\bha(?:ve|s)\s+(?:(?:already|never|just|ever|also|still|only|always|really|not)\s+)?([a-z]{3,})\b/i,
      sentence,
      (m) => Boolean(findByParticiple(m[1]))
    );
    const verb = pp ? findByParticiple(pp[1]) : undefined;
    if (pp && verb) {
      const ex = extractVerbFormExercise(
        sentence,
        endGroupOffset(pp, pp[1]),
        pp[1],
        verb,
        "tenses-pp-vs-past",
        "После have/has нужна третья форма глагола (V3): Present Perfect.",
        sourceBook
      );
      if (ex) return ex;
    }
  }

  // Past Simple with a finished-time marker: choose Past Simple over Present Perfect
  if (PAST_MARKER_RE.test(sentence) && !hasAuxHave) {
    const ps = findMatch(/\b([a-z]{3,})\b/gi, sentence, (m) => {
      const lower = m[1].toLowerCase();
      if (NOT_PAST_ONLY.has(lower) || !findByPastSimple(lower)) return false;
      const before = sentence.slice(0, m.index).trim().split(/\s+/).pop()?.toLowerCase() ?? "";
      return !PS_PRECEDING_BLOCKERS.has(before);
    });
    const verb = ps ? findByPastSimple(ps[1]) : undefined;
    if (ps && verb) {
      return buildChoiceCloze(
        sentence,
        ps.index,
        ps[1],
        "tenses-pp-vs-past",
        [`have ${verb.v3}`, `has ${verb.v3}`, `had ${verb.v3}`],
        "Законченное время (ago, yesterday, last …, in 1999) требует Past Simple, а не Present Perfect.",
        sourceBook
      );
    }
  }

  // Passive voice: be + V3
  const passive = findMatch(
    /\b(?:(?:has|have|had)\s+been|(?:is|are|was|were)\s+being|was|were)\s+([a-z]{3,})\b/i,
    sentence,
    (m) => {
      const verb = findByParticiple(m[1]);
      return Boolean(verb) && !/^(?:been|being)$/i.test(m[1]);
    }
  );
  const passiveVerb = passive ? findByParticiple(passive[1]) : undefined;
  if (passive && passiveVerb) {
    const ex = extractVerbFormExercise(
      sentence,
      endGroupOffset(passive, passive[1]),
      passive[1],
      passiveVerb,
      "passive-tenses",
      "Пассив строится как be + V3: после формы be нужна третья форма глагола.",
      sourceBook
    );
    if (ex) return ex;
  }

  // Articles: tricky sound-based a/an and the + superlative
  const article = findMatch(/\b(an|a)\s+([a-z]+)\b/i, sentence, (m) => {
    const article = m[1].toLowerCase();
    const word = m[2].toLowerCase();
    return (
      (article === "a" && A_BEFORE_VOWEL.has(word)) ||
      (article === "an" && AN_BEFORE_CONSONANT.has(word))
    );
  });
  if (article) {
    const isAn = article[1].toLowerCase() === "an";
    const word = article[2].toLowerCase();
    return buildChoiceCloze(
      sentence,
      article.index,
      article[1],
      "articles-definite-indefinite",
      [isAn ? "a" : "an"],
      isAn
        ? `Важен звук, а не буква: «${word}» начинается с гласного звука, поэтому an.`
        : `Важен звук, а не буква: «${word}» начинается с согласного звука (/j/ или /w/), поэтому a.`,
      sourceBook
    );
  }

  const superlative = SUPERLATIVE_RE.exec(sentence);
  if (superlative && /\b(?:in|of|ever|among|on earth)\b/i.test(sentence.slice(superlative.index))) {
    return buildChoiceCloze(
      sentence,
      superlative.index,
      superlative[1],
      "articles-definite-indefinite",
      ["a", "an", "—"],
      "Превосходная степень обычно идёт с определённым артиклем the.",
      sourceBook
    );
  }

  return null;
}


function extractCore(sentence: string, sourceBook?: string): GrammarExercise | null {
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

  // 3. Conditionals (third / were) and Past Perfect
  const condOrPerfect = extractConditionalOrPastPerfect(sentence, sourceBook);
  if (condOrPerfect) return condOrPerfect;

  // 3a. Gerund after prepositions & worth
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

  // 14. Present Perfect vs Past Simple, passive voice, articles
  return extractLatePatterns(sentence, sourceBook);
}

const SUBORDINATORS = new Set([
  "that", "which", "who", "whom", "whose", "because", "although", "though", "while", "whereas",
  "when", "if", "unless", "until", "before", "after", "since", "as", "but", "and", "or", "so",
  "despite", "whether", "where"
]);

const CHUNK_PREPOSITIONS = new Set([
  "in", "on", "at", "by", "with", "from", "to", "into", "through", "during", "over", "under",
  "between", "among", "across", "behind", "beyond", "about", "against", "without", "for",
  "toward", "towards", "along", "around", "near"
]);

const CHUNK_AUX = new Set([
  "was", "were", "had", "would", "could", "should", "might", "must", "have", "has", "did",
  "will", "can", "is", "are"
]);

const MIN_CHUNK_WORDS = 10;
const MAX_CHUNK_WORDS = 18;

interface ChunkFeature {
  topicId: string;
  hint: string;
  explanation: string;
}

function detectChunkFeature(sentence: string): ChunkFeature | null {
  if (
    /^(?:Never|Seldom|Rarely|Hardly|Scarcely|Little|Not only|Only then|Only after|No sooner|Nowhere|Not until|Under no circumstances)\s+(?:\w+\s+){0,3}?(?:have|has|had|did|do|does|was|were|is|are|can|could|will|would|should)\s+(?:I|you|he|she|we|they|it|\w+)\b/.test(
      sentence
    ) ||
    /^(?:Had|Were|Should)\s+(?:I|you|he|she|we|they|it|the|this|that|\w+)\b[^,]*,/.test(sentence)
  ) {
    return {
      topicId: "syntax-inversion-cleft",
      hint: "Инверсия: вспомогательный глагол перед подлежащим",
      explanation: "Порядок слов с инверсией: после отрицательного наречия или в условном без if вспомогательный глагол стоит перед подлежащим."
    };
  }

  if (
    /^What\b[^,]{3,}\b(?:is|was|were|are)\b/.test(sentence) ||
    /^It\s+(?:is|was)\s+[^,]{2,45}?\s+(?:that|who|which|when)\b/.test(sentence)
  ) {
    return {
      topicId: "cleft-what-it-wh",
      hint: "Расщеплённое предложение: акцент на главном",
      explanation: "What-cleft и it-cleft выносят важную часть мысли в акцентную позицию."
    };
  }

  const firstWord = /^([A-Za-z]+)\b/.exec(sentence)?.[1].toLowerCase() ?? "";
  if (
    /^[A-Za-z]{4,}ing\b[^,]{3,70},\s+\S/.test(sentence) &&
    !NOT_VERB_ING.has(firstWord)
  ) {
    return {
      topicId: "clauses-participle",
      hint: "Причастный оборот в начале",
      explanation: "Причастный оборот (V-ing) в начале предложения относится к подлежащему главной части."
    };
  }

  if (/\bif\b/i.test(sentence) && /,\s+\S|\bthen\b/i.test(sentence)) {
    const isThird = /\bhad\s+(?:not\s+)?[a-z]{3,}\b/i.test(sentence) && /\bwould have\b/i.test(sentence);
    const isSecond = /\bif\b[^,]*\b(?:were|\w+ed)\b/i.test(sentence) && /\bwould\b/i.test(sentence);
    return {
      topicId: isThird ? "cond-third-mixed" : isSecond ? "cond-second" : "cond-zero-first",
      hint: "Условное предложение: if-часть и результат",
      explanation: "В условном предложении if-часть и главная часть согласуются по времени."
    };
  }

  if (/\b(?:despite|in spite of|although|even though|though|whereas)\b/i.test(sentence)) {
    return {
      topicId: "linking-concession",
      hint: "Уступка: несмотря на ...",
      explanation: "Конструкции уступки (despite / although) противопоставляют два факта."
    };
  }

  return null;
}

function stripWord(token: string): string {
  return token.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, "");
}

function buildChunkBreaks(tokens: string[]): number[] | null {
  const n = tokens.length;
  const strong = new Set<number>();
  const weak = new Set<number>();

  for (let i = 1; i < n; i++) {
    const prev = tokens[i - 1];
    const word = stripWord(tokens[i]);
    if (/[,;:—–]$/.test(prev)) {
      strong.add(i);
    } else if (SUBORDINATORS.has(word)) {
      strong.add(i);
    } else if (CHUNK_PREPOSITIONS.has(word)) {
      weak.add(i);
    } else if (
      /^[a-z]{4,}ing$/.test(word) &&
      !NOT_VERB_ING.has(word) &&
      !CHUNK_PREPOSITIONS.has(stripWord(prev))
    ) {
      weak.add(i);
    } else if (CHUNK_AUX.has(word) && i >= 2) {
      weak.add(i);
    }
  }

  let breaks = [...strong].sort((a, b) => a - b);

  const chunkSizes = (bs: number[]): number[] => {
    const edges = [0, ...bs, n];
    return edges.slice(1).map((end, idx) => end - edges[idx]);
  };

  // Drop breaks that leave a one-word chunk on either side (merge into the neighbour)
  let changed = true;
  while (changed) {
    changed = false;
    const sizes = chunkSizes(breaks);
    for (let i = 0; i < sizes.length; i++) {
      if (sizes[i] < 2 && breaks.length > 0) {
        const removeIdx = i === sizes.length - 1 ? breaks.length - 1 : i;
        breaks = breaks.filter((_, idx) => idx !== removeIdx);
        changed = true;
        break;
      }
    }
  }

  const addBreak = (candidates: number[]): boolean => {
    const edges = [0, ...breaks, n];
    let best: { pos: number; score: number } | null = null;
    for (const pos of candidates) {
      if (breaks.includes(pos)) continue;
      const startIdx = edges.findIndex((edge, idx) => edge < pos && pos < edges[idx + 1]);
      if (startIdx < 0) continue;
      const left = pos - edges[startIdx];
      const right = edges[startIdx + 1] - pos;
      if (left < 2 || right < 2) continue;
      const score = Math.min(left, right) + (left + right) / 10;
      if (!best || score > best.score) best = { pos, score };
    }
    if (!best) return false;
    breaks = [...breaks, best.pos].sort((a, b) => a - b);
    return true;
  };

  while (breaks.length + 1 < 4) {
    if (addBreak([...weak])) continue;
    // Last resort: split the longest chunk near its middle
    const edges = [0, ...breaks, n];
    let longest = 0;
    for (let i = 0; i < edges.length - 1; i++) {
      if (edges[i + 1] - edges[i] > edges[longest + 1] - edges[longest]) longest = i;
    }
    const size = edges[longest + 1] - edges[longest];
    if (size < 4) return null;
    breaks = [...breaks, edges[longest] + Math.floor(size / 2)].sort((a, b) => a - b);
  }

  while (breaks.length + 1 > 6) {
    // Merge the two smallest neighbours: remove the break with the smallest combined chunk size
    const edges = [0, ...breaks, n];
    let bestIdx = 0;
    let bestSize = Infinity;
    for (let i = 0; i < breaks.length; i++) {
      const combined = edges[i + 2] - edges[i];
      if (combined < bestSize) {
        bestSize = combined;
        bestIdx = i;
      }
    }
    breaks = breaks.filter((_, idx) => idx !== bestIdx);
  }

  const sizes = chunkSizes(breaks);
  if (breaks.length + 1 < 4 || breaks.length + 1 > 6) return null;
  if (sizes.some((s) => s < 1 || s > 7)) return null;
  return breaks;
}

export function extractChunksExercise(
  sentence: string,
  sourceBook?: string,
  meta?: ExtractMeta
): GrammarExercise | null {
  if (isNoisySentence(sentence)) return null;

  const tokens = sentence.split(/\s+/).filter(Boolean);
  if (tokens.length < MIN_CHUNK_WORDS || tokens.length > MAX_CHUNK_WORDS) return null;

  const feature = detectChunkFeature(sentence);
  if (!feature) return null;

  const breaks = buildChunkBreaks(tokens);
  if (!breaks) return null;

  const edges = [0, ...breaks, tokens.length];
  const chunks = edges.slice(1).map((end, idx) => tokens.slice(edges[idx], end).join(" "));

  const exercise: GrammarExercise = {
    id: makeExerciseId(feature.topicId, sentence, sentence, "bookch"),
    topicId: feature.topicId,
    type: "chunks",
    prompt: "Собери фразу",
    hint: feature.hint,
    chunks,
    answer: chunks.join(" "),
    explanation: feature.explanation,
    sourceBook
  };
  applyMeta(exercise, meta);
  return exercise;
}

function applyMeta(exercise: GrammarExercise, meta?: ExtractMeta): void {
  if (!meta) return;
  if (meta.contextBefore) exercise.contextBefore = meta.contextBefore;
  if (meta.contextAfter) exercise.contextAfter = meta.contextAfter;
  if (meta.sourceCfi) exercise.sourceCfi = meta.sourceCfi;
  if (meta.sourceBookPath) exercise.sourceBookPath = meta.sourceBookPath;
  if (meta.origin) exercise.origin = meta.origin;
}

export function extractExerciseFromSentence(
  sentence: string,
  sourceBook?: string,
  meta?: ExtractMeta
): GrammarExercise | null {
  if (isNoisySentence(sentence)) return null;

  const exercise = extractCore(sentence, sourceBook);
  if (!exercise) return null;

  applyMeta(exercise, meta);
  return exercise;
}

/** Chunk-assembly exercise (for long expressive sentences) followed by the gap-fill exercise, if any. */
export function extractExercisesFromSentence(
  sentence: string,
  sourceBook?: string,
  meta?: ExtractMeta
): GrammarExercise[] {
  const result: GrammarExercise[] = [];
  const chunks = extractChunksExercise(sentence, sourceBook, meta);
  if (chunks) result.push(chunks);
  const cloze = extractExerciseFromSentence(sentence, sourceBook, meta);
  if (cloze) result.push(cloze);
  return result;
}