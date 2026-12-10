"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  FlipHorizontal2,
  FlipVertical2,
  Keyboard,
  Maximize2,
  Minimize2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Rows2,
  Rows3,
  Settings2,
  SkipBack,
  SkipForward,
  Timer,
  X,
} from "lucide-react";
import {
  PROMPT_THEMES,
  TEXT_PRESETS,
  chunkLines,
  clampWpm,
  formatClock,
  resolveTheme,
  sentenceRange,
  wordDurationMs,
  type PromptScript,
  type PrompterSettings,
  type PromptThemeName,
} from "./prompter";
import ColorPicker from "./ColorPicker";

type ThemeTokens = ReturnType<typeof resolveTheme>;

type PrompterStageProps = {
  script: PromptScript;
  settings: PrompterSettings;
  onSettings: (patch: Partial<PrompterSettings>) => void;
  onEdit: () => void;
};

const THEME_ORDER = Object.keys(PROMPT_THEMES) as PromptThemeName[];

export default function PrompterStage({
  script,
  settings,
  onSettings,
  onEdit,
}: PrompterStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(() => settings.countdown <= 0);
  const [finished, setFinished] = useState(false);
  const [countdown, setCountdown] = useState(settings.countdown);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stageWidth, setStageWidth] = useState(0);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const measure = () => setStageWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const theme = resolveTheme(settings);
  const stageStyle =
    settings.bg || settings.fg
      ? {
          backgroundColor: settings.bg || undefined,
          color: settings.fg || undefined,
        }
      : undefined;
  const total = script.words.length;
  const lines = useMemo(
    () => chunkLines(script.words, settings.scrollWords),
    [script.words, settings.scrollWords],
  );
  const lineWidth = Math.max(2, Math.min(6, Math.round(settings.scrollWords)));

  // Longest rendered line, so the scrolling view can shrink type instead of
  // letting words run past the edge of the stage.
  const scrollChars = useMemo(() => {
    let widest = 1;
    for (const line of lines) {
      const chars =
        line.words.reduce((count, word) => count + word.text.length, 0) +
        Math.max(0, line.words.length - 1);
      if (chars > widest) widest = chars;
    }
    return widest;
  }, [lines]);

  const scrollLinePx = useMemo(() => {
    const heightCap = settings.fontSize * 1.62;
    const available = stageWidth - 88;
    const widthCap = stageWidth ? available / Math.max(1, scrollChars * 0.31) : heightCap;
    return Math.round(Math.max(24, Math.min(heightCap, widthCap)));
  }, [scrollChars, settings.fontSize, stageWidth]);

  const restart = useCallback(() => {
    setIndex(0);
    setFinished(false);
    setRunning(settings.countdown <= 0);
    setCountdown(settings.countdown);
    setShowSettings(false);
    setShowHelp(false);
  }, [settings.countdown]);

  const nudge = useCallback(
    (delta: number) => {
      setIndex((value) => Math.min(Math.max(value + delta, 0), Math.max(0, total - 1)));
      setFinished(false);
    },
    [total],
  );

  const toggleRunning = useCallback(() => {
    if (finished) {
      restart();
      return;
    }
    if (countdown > 0) {
      setCountdown(0);
      setRunning(true);
      return;
    }
    setRunning((value) => !value);
  }, [countdown, finished, restart]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await stageRef.current?.requestFullscreen();
      }
    } catch {
      /* browser refused fullscreen — the stage is already full-viewport */
    }
  }, []);

  const cycleTheme = useCallback(() => {
    const position = THEME_ORDER.indexOf(settings.theme);
    onSettings({ theme: THEME_ORDER[(position + 1) % THEME_ORDER.length], bg: "", fg: "" });
  }, [onSettings, settings.theme]);

  // Keep the page behind the stage still.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Countdown then auto-start.
  useEffect(() => {
    if (finished || countdown <= 0) return;

    const id = window.setTimeout(() => {
      if (countdown === 1) {
        setCountdown(0);
        setRunning(true);
      } else {
        setCountdown(countdown - 1);
      }
    }, 1000);

    return () => window.clearTimeout(id);
  }, [countdown, finished]);

  // One timer per word. Duration comes from the word's timing weight.
  useEffect(() => {
    if (!running || finished) return;
    const word = script.words[index];
    if (!word) return;

    const id = window.setTimeout(() => {
      const next = index + 1;
      if (next >= total) {
        setRunning(false);
        setFinished(true);
      } else {
        setIndex(next);
      }
    }, wordDurationMs(word, settings.wpm));

    return () => window.clearTimeout(id);
  }, [running, finished, index, script, total, settings.wpm]);

  // Do not let the script run away when the operator switches tabs.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) setRunning(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = event.key;

      if (key === " " || key === "k" || key === "K") {
        event.preventDefault();
        toggleRunning();
        return;
      }

      switch (key) {
        case "ArrowLeft":
        case "PageUp":
          event.preventDefault();
          nudge(-5);
          break;
        case "ArrowRight":
        case "PageDown":
          event.preventDefault();
          nudge(5);
          break;
        case "ArrowUp":
          event.preventDefault();
          onSettings({ wpm: clampWpm(settings.wpm + 5) });
          break;
        case "ArrowDown":
          event.preventDefault();
          onSettings({ wpm: clampWpm(settings.wpm - 5) });
          break;
        case "[":
          onSettings({ fontSize: Math.max(32, settings.fontSize - 2) });
          break;
        case "]":
          onSettings({ fontSize: Math.min(120, settings.fontSize + 2) });
          break;
        case "r":
        case "R":
          restart();
          break;
        case "m":
        case "M":
          onSettings({ mirrorH: !settings.mirrorH });
          break;
        case "v":
        case "V":
          onSettings({ mirrorV: !settings.mirrorV });
          break;
        case "t":
        case "T":
          cycleTheme();
          break;
        case "f":
        case "F":
          void toggleFullscreen();
          break;
        case "e":
        case "E":
          onEdit();
          break;
        case "?":
          setShowHelp((value) => !value);
          break;
        case "Escape":
          if (showSettings || showHelp) {
            setShowSettings(false);
            setShowHelp(false);
          } else {
            setRunning(false);
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    cycleTheme,
    nudge,
    onEdit,
    onSettings,
    restart,
    settings.fontSize,
    settings.mirrorH,
    settings.mirrorV,
    settings.wpm,
    showHelp,
    showSettings,
    toggleFullscreen,
    toggleRunning,
  ]);

  const safeIndex = Math.min(index, Math.max(0, total - 1));
  const current = script.words[safeIndex];
  const activeLine = Math.floor(safeIndex / lineWidth);
  const focusWords = script.words.slice(safeIndex, safeIndex + Math.min(settings.wordsPerLine, 6));
  const [flowStart, flowEnd] = sentenceRange(script.words, safeIndex);
  const flowWords = script.words.slice(flowStart, flowEnd);

  const totalMs = (script.totalUnits * 60000) / settings.wpm;
  const elapsedUnits = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < safeIndex; i += 1) sum += script.words[i].units;
    return sum;
  }, [script, safeIndex]);

  const elapsedMs = script.totalUnits ? (elapsedUnits / script.totalUnits) * totalMs : 0;
  const progress = script.totalUnits ? (elapsedUnits / script.totalUnits) * 100 : 0;

  const mirrorStyle: CSSProperties | undefined =
    settings.mirrorH || settings.mirrorV
      ? {
          transform: `scale(${settings.mirrorH ? -1 : 1}, ${settings.mirrorV ? -1 : 1})`,
        }
      : undefined;

  if (total === 0) {
    return (
      <div
        className={`fixed inset-0 z-[500] grid place-items-center px-6 ${theme.stage} ${theme.text}`}
        style={stageStyle}
      >
        <div className="text-center">
          <p className="text-lg font-bold">Nothing to prompt yet.</p>
          <p className={`mt-2 text-sm ${theme.muted}`}>Go back and paste a script first.</p>
          <button
            type="button"
            onClick={onEdit}
            className={`mt-6 rounded-full px-5 py-2.5 text-sm font-bold ${theme.primary}`}
          >
            Edit script
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      aria-label="Teleprompter"
      className={`fixed inset-0 z-[500] flex flex-col overflow-hidden ${theme.stage} ${theme.text}`}
      style={stageStyle}
    >
      <div className={`absolute inset-x-0 top-0 h-1 ${theme.track}`}>
        <div
          className={`h-full ${theme.rail} transition-[width] duration-200 ease-linear`}
          style={{ width: `${Math.min(100, progress)}%` }}
        />
      </div>

      <div className="relative z-10 flex items-start justify-between gap-3 px-4 pt-5 sm:px-7">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] ${theme.chip}`}
          >
            Wordplay
          </span>
          <span className={`font-mono text-[11px] ${theme.muted}`}>
            {safeIndex + 1} / {total} · {settings.wpm} wpm
          </span>
        </div>

        <div className="flex items-center gap-2">
          {settings.showTimer ? (
            <span className={`font-mono text-[11px] sm:text-xs ${theme.muted}`}>
              {formatClock(elapsedMs)} / {formatClock(totalMs)}
            </span>
          ) : null}
          <IconButton label="Settings" theme={theme} onClick={() => setShowSettings((v) => !v)} active={showSettings}>
            <Settings2 size={17} />
          </IconButton>
          <IconButton label="Exit prompter" theme={theme} onClick={onEdit}>
            <X size={18} />
          </IconButton>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center px-4 pb-32 pt-6 sm:px-10">
        {settings.view === "focus" && settings.layout === "line" ? (
          <div
            className={`pointer-events-none absolute inset-x-6 top-1/2 h-px -translate-y-1/2 ${theme.rail} opacity-20`}
          />
        ) : null}
        <div
          className={`relative w-full ${
            settings.view === "scroll" ||
            (settings.view === "focus" && settings.layout === "stack")
              ? "max-w-none"
              : "max-w-5xl"
          }`}
          style={mirrorStyle}
        >
          {settings.view === "flow" ? (
            <div
              className="flex flex-wrap items-baseline justify-center gap-x-[0.3em] gap-y-3 text-center"
              style={{
                fontSize: `clamp(1.15rem, ${Math.round(settings.fontSize * 0.62)}px, 5.4vw)`,
                lineHeight: 1.35,
              }}
            >
              {flowWords.map((word, position) => {
                const absolute = flowStart + position;
                const active = absolute === safeIndex;
                const past = absolute < safeIndex;
                return (
                  <span
                    key={absolute}
                    aria-current={active ? "true" : undefined}
                    className={`transition-opacity duration-150 ${
                      active ? `${theme.current} rounded-[0.2em] px-[0.16em]` : ""
                    }`}
                    style={{ opacity: active ? 1 : past ? 0.3 : 0.66 }}
                  >
                    {word.text}
                  </span>
                );
              })}
            </div>
          ) : settings.view === "scroll" ? (
            <div
              className="relative w-full overflow-hidden"
              style={{
                height: "min(calc(var(--line) * 5.4), 62vh)",
                ["--line" as string]: `${scrollLinePx}px`,
                maskImage:
                  "linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%)",
              }}
            >
              {settings.shade === "line" ? (
                <div
                  aria-hidden
                  className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 border-y-2 ${theme.current} ${theme.currentBorder}`}
                  style={{
                    height: "calc(var(--line) * 0.9)",
                  }}
                />
              ) : null}
              <div
                className="absolute inset-x-0 top-1/2"
                style={{
                  transform: `translateY(calc(var(--line) * -${activeLine + 0.5}))`,
                  transition: "transform 280ms cubic-bezier(0.22, 0.61, 0.36, 1)",
                }}
              >
                {lines.map((line, lineIndex) => {
                  const distance = Math.abs(lineIndex - activeLine);
                  const lineIsActive = lineIndex === activeLine;
                  const shadeLine = lineIsActive && settings.shade === "line";
                  return (
                    <div
                      key={line.start}
                      className="flex items-center justify-center px-2"
                      style={{
                        height: "var(--line)",
                        opacity: shadeLine
                          ? 1
                          : lineIsActive
                            ? 1
                            : Math.max(0.16, 0.6 - distance * 0.11),
                      }}
                    >
                      <div
                        className="flex items-baseline gap-[0.3em] whitespace-nowrap"
                        style={{ fontSize: "calc(var(--line) * 0.56)", lineHeight: 1 }}
                      >
                        {line.words.map((word, position) => {
                          const absolute = line.start + position;
                          const active = absolute === safeIndex;
                          const passed = absolute < safeIndex;
                          return (
                            <span
                              key={absolute}
                              aria-current={active ? "true" : undefined}
                              className={
                                shadeLine
                                  ? theme.currentText
                                  : active
                                    ? `${theme.current} rounded-[0.2em] px-[0.18em]`
                                    : ""
                              }
                              style={{
                                opacity: shadeLine
                                  ? 1
                                  : active
                                    ? 1
                                    : passed
                                      ? 0.55
                                      : 0.9,
                              }}
                            >
                              {word.text}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : settings.layout === "stack" ? (
            <div className="flex w-full flex-col items-center text-center">
              <div
                className={`flex w-full items-center justify-center border-y-2 px-3 py-[0.08em] ${theme.current} ${theme.currentBorder}`}
              >
                <span
                  key={safeIndex}
                  className="max-w-full break-words"
                  style={{
                    fontSize: `clamp(1.7rem, ${Math.round(settings.fontSize * 1.1)}px, 12vw)`,
                    lineHeight: 1.1,
                  }}
                >
                  {current?.text}
                </span>
              </div>
              <div
                className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2"
                style={{ fontSize: `clamp(1rem, ${Math.round(settings.fontSize * 0.55)}px, 5.2vw)` }}
              >
                {focusWords.slice(1).map((word, position) => (
                  <span
                    key={position}
                    style={{ opacity: Math.max(0.18, 0.7 - position * 0.18) }}
                    className="transition-opacity duration-150"
                  >
                    {word.text}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div
              className={`flex flex-wrap items-center justify-center gap-x-[0.34em] gap-y-2 text-center ${
                settings.shade === "line"
                  ? `${theme.current} mx-auto w-fit max-w-full rounded-[0.3em] px-[0.26em] py-[0.06em]`
                  : ""
              }`}
              style={{
                fontSize: `clamp(1.45rem, ${settings.fontSize}px, 8.5vw)`,
                lineHeight: 1.08,
              }}
            >
              {focusWords.map((word, position) => (
                <span
                  key={position}
                  aria-current={position === 0 ? "true" : undefined}
                  className={`inline-block transition-opacity duration-150 ${
                    settings.shade === "word" && position === 0
                      ? `${theme.current} rounded-[0.22em] px-[0.2em] py-[0.04em]`
                      : ""
                  }`}
                  style={{
                    opacity:
                      settings.shade === "line"
                        ? position === 0
                          ? 1
                          : 0.72
                        : position === 0
                          ? 1
                          : Math.max(0.2, 0.85 - position * 0.22),
                  }}
                >
                  {word.text}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {!running && !finished && countdown <= 0 ? (
        <div
          className={`pointer-events-none fixed bottom-28 left-1/2 z-20 -translate-x-1/2 rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur ${theme.hint}`}
        >
          Paused · Space to resume
        </div>
      ) : null}

      <div
        className={`fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border px-2 py-1.5 shadow-lift backdrop-blur ${theme.panel}`}
      >
        <IconButton label="Restart (R)" theme={theme} onClick={restart}>
          <RotateCcw size={17} />
        </IconButton>
        <IconButton label="Back 5 words" theme={theme} onClick={() => nudge(-5)}>
          <SkipBack size={17} />
        </IconButton>
        <button
          type="button"
          onClick={toggleRunning}
          aria-label={running ? "Pause" : "Play"}
          className={`mx-1 flex h-11 w-11 items-center justify-center rounded-full transition ${theme.primary}`}
        >
          {running ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
        </button>
        <IconButton label="Forward 5 words" theme={theme} onClick={() => nudge(5)}>
          <SkipForward size={17} />
        </IconButton>
        {settings.view === "focus" ? (
          <IconButton
            label="Layout"
            theme={theme}
            onClick={() =>
              onSettings(
                settings.layout === "line"
                  ? { layout: "stack" }
                  : { layout: "line" },
              )
            }
            active={settings.layout === "stack"}
          >
            {settings.layout === "stack" ? <Rows3 size={17} /> : <Rows2 size={17} />}
          </IconButton>
        ) : null}
        <IconButton
          label="Mirror text (M)"
          theme={theme}
          onClick={() => onSettings({ mirrorH: !settings.mirrorH })}
          active={settings.mirrorH}
        >
          <FlipHorizontal2 size={17} />
        </IconButton>
        <IconButton
          label="Fullscreen (F)"
          theme={theme}
          onClick={() => void toggleFullscreen()}
          active={isFullscreen}
        >
          {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        </IconButton>
        <IconButton label="Edit script (E)" theme={theme} onClick={onEdit}>
          <Pencil size={16} />
        </IconButton>
      </div>

      {showSettings ? (
        <div
          className={`fixed bottom-24 left-1/2 z-40 max-h-[70vh] w-[min(94vw,620px)] -translate-x-1/2 overflow-y-auto rounded-2xl border p-4 shadow-lift backdrop-blur ${theme.panel}`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-[0.16em]">Prompter settings</p>
            <IconButton label="Close settings" theme={theme} onClick={() => setShowSettings(false)}>
              <X size={15} />
            </IconButton>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em]">Speed</span>
                <span className="font-mono text-[11px]">{settings.wpm} wpm</span>
              </span>
              <input
                type="range"
                min={60}
                max={220}
                step={5}
                value={settings.wpm}
                onChange={(event) => onSettings({ wpm: Number(event.target.value) })}
                className="mt-2 w-full accent-emerald-500"
              />
            </label>

            <label className="block">
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em]">Text size</span>
                <span className="font-mono text-[11px]">{settings.fontSize}px</span>
              </span>
              <input
                type="range"
                min={32}
                max={120}
                step={2}
                value={settings.fontSize}
                onChange={(event) => onSettings({ fontSize: Number(event.target.value) })}
                className="mt-2 w-full accent-emerald-500"
              />
            </label>

            {settings.view !== "flow" ? (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em]">
                  {settings.view === "scroll" ? "Words per line" : "Words on screen"}
                </p>
                <div className="mt-2">
                  <MiniSegmented
                    theme={theme}
                    ariaLabel={settings.view === "scroll" ? "Words per line" : "Words on screen"}
                    value={settings.view === "scroll" ? settings.scrollWords : settings.wordsPerLine}
                    onChange={(value) =>
                      onSettings(
                        settings.view === "scroll"
                          ? { scrollWords: value }
                          : { wordsPerLine: value },
                      )
                    }
                    options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))}
                  />
                </div>
              </div>
            ) : null}

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em]">View</p>
              <div className="mt-2">
                <MiniSegmented
                  theme={theme}
                  ariaLabel="View"
                  value={settings.view}
                  onChange={(value) =>
                    onSettings({
                      view: value === "flow" ? "flow" : value === "scroll" ? "scroll" : "focus",
                    })
                  }
                  options={[
                    { value: "focus", label: "Focus" },
                    { value: "scroll", label: "Scroll" },
                    { value: "flow", label: "Line" },
                  ]}
                />
              </div>
            </div>

            {settings.view === "focus" ? (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em]">Arrangement</p>
                <div className="mt-2">
                  <MiniSegmented
                    theme={theme}
                    ariaLabel="Arrangement"
                    value={settings.layout}
                    onChange={(value) =>
                      onSettings({ layout: value === "stack" ? "stack" : "line" })
                    }
                    options={[
                      { value: "line", label: "One line" },
                      { value: "stack", label: "Stacked" },
                    ]}
                  />
                </div>
              </div>
            ) : null}

            {settings.view === "scroll" ||
            (settings.view === "focus" && settings.layout === "line") ? (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em]">Highlight</p>
                <div className="mt-2">
                  <MiniSegmented
                    theme={theme}
                    ariaLabel="Highlight"
                    value={settings.shade}
                    onChange={(value) =>
                      onSettings({ shade: value === "line" ? "line" : "word" })
                    }
                    options={[
                      { value: "word", label: "Word" },
                      { value: "line", label: "Line" },
                    ]}
                  />
                </div>
              </div>
            ) : null}

            <div className="sm:col-span-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em]">Theme</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {THEME_ORDER.map((name) => {
                  const active = settings.theme === name && !settings.bg;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => onSettings({ theme: name, bg: "", fg: "" })}
                      aria-pressed={active}
                      className={`rounded-xl border px-2 py-1.5 text-[11px] font-bold transition ${
                        active ? theme.buttonActive : theme.button
                      }`}
                    >
                      {PROMPT_THEMES[name].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em]">Background</p>
              <div className="mt-2">
                <ColorPicker
                  theme={theme}
                  value={settings.bg}
                  label="Background"
                  onChange={(bg) => onSettings({ bg })}
                />
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em]">Text colour</p>
              <div className="mt-2">
                <ColorPicker
                  theme={theme}
                  value={settings.fg}
                  presets={TEXT_PRESETS}
                  label="Text colour"
                  onChange={(fg) => onSettings({ fg })}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <MiniToggle
                theme={theme}
                label="Mirror"
                active={settings.mirrorH}
                onClick={() => onSettings({ mirrorH: !settings.mirrorH })}
                icon={<FlipHorizontal2 size={14} />}
              />
              <MiniToggle
                theme={theme}
                label="Flip vertical"
                active={settings.mirrorV}
                onClick={() => onSettings({ mirrorV: !settings.mirrorV })}
                icon={<FlipVertical2 size={14} />}
              />
              <MiniToggle
                theme={theme}
                label="Timer"
                active={settings.showTimer}
                onClick={() => onSettings({ showTimer: !settings.showTimer })}
                icon={<Timer size={14} />}
              />
              <MiniToggle
                theme={theme}
                label="Shortcuts"
                active={showHelp}
                onClick={() => setShowHelp((value) => !value)}
                icon={<Keyboard size={14} />}
              />
            </div>
          </div>
        </div>
      ) : null}

      {showHelp ? (
        <div
          className={`fixed inset-0 z-50 grid place-items-center px-5 backdrop-blur-sm ${theme.scrim}`}
        >
          <div
            className={`w-full max-w-md rounded-2xl border p-5 shadow-lift ${theme.panel}`}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold">Keyboard</p>
              <IconButton label="Close shortcuts" theme={theme} onClick={() => setShowHelp(false)}>
                <X size={15} />
              </IconButton>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2 text-[12px]">
              {[
                ["Space / K", "play · pause"],
                ["← →", "5 words back / on"],
                ["↑ ↓", "speed ±5 wpm"],
                ["[ ]", "text size"],
                ["M / V", "mirror · flip"],
                ["T", "next theme"],
                ["F", "fullscreen"],
                ["R", "restart"],
                ["E", "edit script"],
                ["Esc", "pause / close"],
              ].map(([key, action]) => (
                <div key={key} className="flex items-center justify-between gap-3">
                  <dt className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${theme.chip}`}>
                    {key}
                  </dt>
                  <dd className={`text-right ${theme.muted}`}>{action}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : null}

      {countdown > 0 && !finished ? (
        <div
          className={`absolute inset-0 z-40 flex flex-col items-center justify-center gap-5 backdrop-blur-sm ${theme.veil}`}
        >
          <p
            className={`text-[11px] font-bold uppercase tracking-[0.45em] ${theme.veilMuted}`}
          >
            Get ready
          </p>
          <p className="font-display text-[clamp(4rem,18vw,9rem)] font-extrabold leading-none">
            {countdown}
          </p>
          <button
            type="button"
            onClick={() => {
              setCountdown(0);
              setRunning(true);
            }}
            className={`rounded-full border px-4 py-2 text-xs font-bold transition ${theme.veilButton}`}
          >
            Start now
          </button>
        </div>
      ) : null}

      {finished ? (
        <div
          className={`absolute inset-0 z-40 flex flex-col items-center justify-center gap-6 px-6 text-center backdrop-blur-sm ${theme.veil}`}
        >
          <p className="font-display text-3xl font-extrabold sm:text-5xl">
            That&apos;s a wrap.
          </p>
          <p className={`text-sm font-semibold ${theme.veilMuted}`}>
            {total.toLocaleString("en-IN")} words · {formatClock(totalMs)} at {settings.wpm} wpm
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={restart}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition ${theme.primary}`}
            >
              <RotateCcw size={15} /> Run it again
            </button>
            <button
              type="button"
              onClick={onEdit}
              className={`rounded-full border px-5 py-2.5 text-sm font-bold transition ${theme.veilButton}`}
            >
              Edit script
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  theme,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  theme: ThemeTokens;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
        active ? theme.buttonActive : theme.button
      }`}
    >
      {children}
    </button>
  );
}

function MiniSegmented<T extends string | number>({
  value,
  options,
  onChange,
  theme,
  ariaLabel,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  theme: ThemeTokens;
  ariaLabel?: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className={`flex rounded-lg border p-0.5 ${theme.chip}`}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={`flex-1 rounded-md px-2 py-1 text-[11px] font-bold transition ${
              active ? theme.buttonActive : "hover:opacity-80"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function MiniToggle({
  label,
  active,
  onClick,
  theme,
  icon,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  theme: ThemeTokens;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
        active ? theme.buttonActive : theme.button
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
