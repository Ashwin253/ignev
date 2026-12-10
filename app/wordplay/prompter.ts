/**
 * Wordplay teleprompter — pure logic.
 *
 * Words carry a relative duration ("units") instead of milliseconds so the
 * script only needs to be tokenized once. Changing speed then just rescales
 * time: ms = units * 60000 / wpm.
 */

export type PromptPunctuation = 0 | 1 | 2; // none | soft (,) | hard (.?!)

export type PromptWord = {
  text: string;
  /** Non-empty line the word belongs to (paragraphs get a pause). */
  para: number;
  /** Sentence index, used by the flow view. */
  sentence: number;
  /** Relative duration at 100 WPM. 1 = an average five-letter word. */
  units: number;
  punct: PromptPunctuation;
};

export type PromptScript = {
  words: PromptWord[];
  totalUnits: number;
};

export type PromptThemeName = "studio" | "paper" | "contrast";
export type PromptLayout = "line" | "stack";
export type PromptView = "focus" | "scroll" | "flow";
/** Shade only the word being spoken, or the whole line it belongs to. */
export type PromptShade = "word" | "line";

export type PrompterSettings = {
  wpm: number;
  /** Words visible in the focus window (current word + what follows). */
  wordsPerLine: number;
  /** Words per line in the scrolling view. */
  scrollWords: number;
  fontSize: number;
  layout: PromptLayout;
  view: PromptView;
  shade: PromptShade;
  theme: PromptThemeName;
  /** Custom stage background (hex). Empty = use the theme's own backdrop. */
  bg: string;
  /** Custom word colour (hex). Empty = use the theme's own text colour. */
  fg: string;
  mirrorH: boolean;
  mirrorV: boolean;
  countdown: number;
  showTimer: boolean;
};

export const DEFAULT_SETTINGS: PrompterSettings = {
  wpm: 135,
  wordsPerLine: 4,
  scrollWords: 3,
  fontSize: 64,
  layout: "line",
  view: "focus",
  shade: "word",
  theme: "studio",
  bg: "",
  fg: "",
  mirrorH: false,
  mirrorV: false,
  countdown: 3,
  showTimer: true,
};

export const BG_PRESETS = [
  { name: "Studio green", value: "#05100b" },
  { name: "Forest", value: "#0b2a1c" },
  { name: "Midnight", value: "#0b1220" },
  { name: "Charcoal", value: "#111827" },
  { name: "Paper", value: "#f4f6f2" },
  { name: "White", value: "#ffffff" },
] as const;

export const TEXT_PRESETS = [
  { name: "White", value: "#ffffff" },
  { name: "Cream", value: "#f3efe3" },
  { name: "Ink", value: "#0f1f17" },
  { name: "Volt", value: "#9dfbc4" },
  { name: "Sand", value: "#f5d99b" },
] as const;

export const SCRIPT_KEY = "evplse:wordplay:script:v1";
export const SETTINGS_KEY = "evplse:wordplay:settings:v1";

const HARD_END = /[.!?…]["'’”)\]]*$/;
const SOFT_END = /[,;:—–\-]["'’”)\]]*$/;
const WORD_RE = /\S+/g;
const LETTER_RE = /[\p{L}\p{N}]/gu;

export function clampWpm(value: number) {
  const n = Number.isFinite(value) ? value : DEFAULT_SETTINGS.wpm;
  return Math.min(240, Math.max(40, Math.round(n)));
}

/**
 * Split a script into words with per-word timing weights.
 *
 * - Long words get a little more time (capped, so a URL does not stall the run).
 * - Commas pause briefly, sentence endings pause longer.
 * - Every new non-empty line gets a breath before it.
 */
export function tokenizeScript(raw: string): PromptScript {
  const words: PromptWord[] = [];
  if (!raw || !raw.trim()) return { words, totalUnits: 0 };

  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  let para = -1;
  let sentence = 0;

  for (const line of lines) {
    const text = line.trim();
    if (!text) continue;
    para += 1;

    const tokens = text.match(WORD_RE) ?? [];
    for (const token of tokens) {
      const hard = HARD_END.test(token);
      const soft = !hard && SOFT_END.test(token);
      const letters = (token.match(LETTER_RE) ?? []).length;

      let units = 1 + Math.min(1.2, Math.max(0, letters - 5) * 0.07);
      if (soft) units *= 1.45;
      if (hard) units *= 1.8;

      words.push({
        text: token,
        para,
        sentence,
        units,
        punct: hard ? 2 : soft ? 1 : 0,
      });

      if (hard) sentence += 1;
    }
  }

  // A short breath between lines reads far more naturally than a hard cut.
  for (let i = 0; i < words.length - 1; i += 1) {
    if (words[i + 1].para !== words[i].para) words[i].units += 0.7;
  }

  const totalUnits = words.reduce((sum, word) => sum + word.units, 0);
  return { words, totalUnits };
}

export function wordDurationMs(word: PromptWord, wpm: number) {
  return (word.units * 60000) / clampWpm(wpm);
}

export function totalDurationMs(script: PromptScript, wpm: number) {
  return (script.totalUnits * 60000) / clampWpm(wpm);
}

/**
 * Split the script into fixed-width lines for the scrolling view.
 * Line breaks ignore sentences on purpose: the eye tracks a steady rhythm.
 */
export function chunkLines(words: PromptWord[], size: number) {
  const width = Math.max(2, Math.min(6, Math.round(size)));
  const lines: Array<{ start: number; words: PromptWord[] }> = [];
  for (let i = 0; i < words.length; i += width) {
    lines.push({ start: i, words: words.slice(i, i + width) });
  }
  return lines;
}

/** Words of the sentence that contains `index`, capped so flow view stays readable. */export function sentenceRange(words: PromptWord[], index: number): [number, number] {
  if (!words.length) return [0, 0];

  const i = Math.min(Math.max(index, 0), words.length - 1);
  const target = words[i].sentence;

  let start = i;
  while (start > 0 && words[start - 1].sentence === target) start -= 1;

  let end = i + 1;
  while (end < words.length && words[end].sentence === target) end += 1;

  if (end - start > 16) {
    start = Math.max(start, i - 6);
    end = Math.min(end, start + 16);
  }

  return [start, end];
}

export function formatClock(ms: number) {
  const total = Math.max(0, Math.round((Number.isFinite(ms) ? ms : 0) / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Strip common Markdown noise from imported scripts. */
export function tidyScript(text: string) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function pickNumber(value: unknown, fallback: number, min: number, max: number) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseSettings(raw: string | null): PrompterSettings {
  if (!raw) return { ...DEFAULT_SETTINGS };

  try {
    const data = JSON.parse(raw) as Partial<PrompterSettings>;
    return {
      wpm: clampWpm(pickNumber(data.wpm, DEFAULT_SETTINGS.wpm, 40, 240)),
      wordsPerLine: Math.round(
        pickNumber(data.wordsPerLine, DEFAULT_SETTINGS.wordsPerLine, 2, 6),
      ),
      scrollWords: Math.round(
        pickNumber(data.scrollWords, DEFAULT_SETTINGS.scrollWords, 2, 6),
      ),
      fontSize: Math.round(pickNumber(data.fontSize, DEFAULT_SETTINGS.fontSize, 32, 120)),
      layout: data.layout === "stack" ? "stack" : "line",
      view: data.view === "scroll" || data.view === "flow" ? data.view : "focus",
      shade: data.shade === "line" ? "line" : "word",
      theme:
        data.theme === "paper" || data.theme === "contrast" ? data.theme : "studio",
      mirrorH: Boolean(data.mirrorH),
      mirrorV: Boolean(data.mirrorV),
      countdown: Math.round(pickNumber(data.countdown, DEFAULT_SETTINGS.countdown, 0, 5)),
      showTimer: data.showTimer !== false,
      bg: typeof data.bg === "string" && /^#[0-9a-f]{6}$/i.test(data.bg) ? data.bg : "",
      fg: typeof data.fg === "string" && /^#[0-9a-f]{6}$/i.test(data.fg) ? data.fg : "",
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function readStorage(key: string) {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // private mode / storage disabled
  }
}

export function writeStorage(key: string, value: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* quota or private mode — the session still works */
  }
}

export const PROMPT_THEMES = {
  studio: {
    label: "Studio",
    swatch: "bg-[#05100b] border-white/15",
    stage: "bg-[#05100b]",
    text: "text-[#e9f7ef]",
    current: "bg-volt text-[#052015]",
    currentText: "text-[#052015]",
    currentBorder: "border-[#052015]/20",
    accent: "text-volt",
    rail: "bg-volt/70",
    track: "bg-white/15",
    panel: "border-white/10 bg-[#0b1a13]/95 text-white",
    chip: "border-white/10 bg-white/5 text-white/70",
    button: "border border-white/15 bg-white/5 text-white hover:bg-white/15",
    buttonActive: "border-volt/60 bg-volt/20 text-volt",
    primary: "bg-volt text-[#052015] hover:bg-[#a8f8c6]",
    muted: "text-white/55",
    hint: "border-white/10 bg-black/50 text-white/75",
    veil: "bg-[#02100a]/85 text-white",
    veilMuted: "text-white/60",
    veilButton: "border-white/25 text-white/85 hover:bg-white/10",
    scrim: "bg-black/60",
  },
  paper: {
    label: "Paper",
    swatch: "bg-paper border-line",
    stage: "bg-paper",
    text: "text-ink",
    current: "bg-brand text-white",
    currentText: "text-white",
    currentBorder: "border-brand/70",
    accent: "text-brand",
    rail: "bg-brand/50",
    track: "bg-ink/10",
    panel: "border-line bg-white/97 text-ink",
    chip: "border-line bg-white text-ink-soft",
    button: "border border-line bg-white text-ink hover:bg-slate-100",
    buttonActive: "border-brand/40 bg-brand-soft text-brand-deep",
    primary: "bg-ink text-white hover:bg-[#1d2c24]",
    muted: "text-ink-mute",
    hint: "border-line bg-white/90 text-ink-soft",
    veil: "bg-paper/92 text-ink",
    veilMuted: "text-ink-mute",
    veilButton: "border-line bg-white/70 text-ink-soft hover:bg-white",
    scrim: "bg-ink/25",
  },
  contrast: {
    label: "Contrast",
    swatch: "bg-black border-white/25",
    stage: "bg-black",
    text: "text-white",
    current: "bg-[#ffe04d] text-black",
    currentText: "text-black",
    currentBorder: "border-[#ffe04d]/80",
    accent: "text-[#ffe04d]",
    rail: "bg-[#ffe04d]/70",
    track: "bg-white/20",
    panel: "border-white/20 bg-black/94 text-white",
    chip: "border-white/20 bg-white/5 text-white/75",
    button: "border border-white/25 bg-white/5 text-white hover:bg-white/15",
    buttonActive: "border-[#ffe04d]/70 bg-[#ffe04d]/20 text-[#ffe04d]",
    primary: "bg-[#ffe04d] text-black hover:bg-[#fff08a]",
    muted: "text-white/60",
    hint: "border-white/20 bg-black/70 text-white/80",
    veil: "bg-black/88 text-[#ffe04d]",
    veilMuted: "text-white/60",
    veilButton: "border-[#ffe04d]/40 text-[#ffe04d] hover:bg-[#ffe04d]/10",
    scrim: "bg-black/70",
  },
} as const;

export type PromptTheme = (typeof PROMPT_THEMES)[PromptThemeName];

/**
 * Backgrounds can be overridden with any hex colour. When they are, the UI
 * switches to the light or dark token set that stays readable on it.
 */
export function isLightColor(hex: string) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return false;
  const value = Number.parseInt(match[1], 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const luminance =
    0.2126 * channel((value >> 16) & 255) +
    0.7152 * channel((value >> 8) & 255) +
    0.0722 * channel(value & 255);
  return luminance > 0.42;
}

export function resolveTheme(settings: PrompterSettings): PromptTheme {
  if (!settings.bg) return PROMPT_THEMES[settings.theme];
  return isLightColor(settings.bg) ? PROMPT_THEMES.paper : PROMPT_THEMES.studio;
}

export const SAMPLE_SCRIPT = `Welcome back to EVPLSE. Today we are taking the new long-range electric SUV out of the showroom and onto real Indian roads.

We will cover the claimed range, what it actually delivers with the air conditioning on, and the charging stops you can plan around.

Stay with us, because the last stretch on the highway is where this car surprised everyone. If you are shopping for your first EV, the numbers at the end are the ones you will want to screenshot.`;
