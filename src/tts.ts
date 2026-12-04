import { GrammarExercise } from "./types";

const SPEECH_RATE = 0.95;
const VOICE_HINT_RE = /natural|neural|premium|enhanced|google|samantha|daniel|aria|jenny|libby|sonia/i;

function getSynth(): SpeechSynthesis | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  return window.speechSynthesis;
}

export function isSpeechSupported(): boolean {
  return getSynth() !== null && typeof SpeechSynthesisUtterance !== "undefined";
}

function scoreVoice(voice: SpeechSynthesisVoice): number {
  const lang = voice.lang.replace("_", "-");
  let score = 0;
  if (/^en-US$/i.test(lang)) score += 30;
  else if (/^en-GB$/i.test(lang)) score += 20;
  else if (/^en/i.test(lang)) score += 10;
  else return -1;
  if (VOICE_HINT_RE.test(voice.name)) score += 5;
  if (voice.localService) score += 1;
  return score;
}

function pickVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = 0;
  for (const voice of synth.getVoices?.() ?? []) {
    const score = scoreVoice(voice);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

export function stopSpeech(): void {
  const synth = getSynth();
  if (!synth) return;
  try {
    synth.cancel();
  } catch {
    // Speech engine may be unavailable; nothing to stop
  }
}

export function isSpeaking(): boolean {
  return getSynth()?.speaking ?? false;
}

export function speakEnglish(text: string): void {
  const synth = getSynth();
  const clean = text.replace(/\s+/g, " ").trim();
  if (!synth || !clean || typeof SpeechSynthesisUtterance === "undefined") return;

  try {
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    const voice = pickVoice(synth);
    utterance.lang = voice?.lang ?? "en-US";
    if (voice) utterance.voice = voice;
    utterance.rate = SPEECH_RATE;
    synth.speak(utterance);
  } catch {
    // Ignore TTS failures: audio is an optional aid
  }
}

function replaceWordKeepingPunctuation(original: string, replacement: string): string {
  const punct = /([.,!?;:]+)$/.exec(original);
  if (!punct || /[.,!?;:]$/.test(replacement)) return replacement;
  return replacement + punct[1];
}

/** Full correct English phrase for an exercise, or null when there is no single phrase to read. */
export function getSpeechText(exercise: GrammarExercise): string | null {
  let text: string | null = null;

  switch (exercise.type) {
    case "cloze":
      text = exercise.prompt.replace("___", exercise.answer);
      break;
    case "input":
      text = exercise.prompt.includes("___")
        ? exercise.prompt.replace(/___\s*(?:\([^)]*\))?/, exercise.answer)
        : exercise.answer;
      break;
    case "error": {
      // Only auto-extracted items swap exactly one word; pack items cannot be rebuilt reliably
      if (!exercise.origin || exercise.origin === "pack") return null;
      const words = exercise.prompt.split(/\s+/);
      const idx = exercise.errorWordIndex;
      if (idx === undefined || idx < 0 || idx >= words.length) return null;
      words[idx] = replaceWordKeepingPunctuation(words[idx], exercise.answer);
      text = words.join(" ");
      break;
    }
    case "proofread": {
      const words = exercise.prompt.split(/\s+/);
      for (const fix of exercise.fixes ?? []) {
        if (fix.wordIndex >= 0 && fix.wordIndex < words.length) {
          words[fix.wordIndex] = replaceWordKeepingPunctuation(words[fix.wordIndex], fix.answer);
        }
      }
      text = words.join(" ");
      break;
    }
    case "transform":
    case "chunks":
      text = exercise.answer;
      break;
    default:
      return null;
  }

  if (!text || /[а-яёА-ЯЁ]/.test(text)) return null;
  return text.replace(/\s+/g, " ").trim();
}
