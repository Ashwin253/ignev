"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import {
  AlignLeft,
  FileUp,
  Keyboard,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import PrompterStage from "./PrompterStage";
import ColorPicker from "./ColorPicker";
import {
  DEFAULT_SETTINGS,
  PROMPT_THEMES,
  SAMPLE_SCRIPT,
  SCRIPT_KEY,
  SETTINGS_KEY,
  TEXT_PRESETS,
  formatClock,
  chunkLines,
  parseSettings,
  readStorage,
  resolveTheme,
  tidyScript,
  tokenizeScript,
  totalDurationMs,
  writeStorage,
  type PromptThemeName,
  type PromptView,
  type PrompterSettings,
  type PromptLayout,
  type PromptShade,
} from "./prompter";

const SCRIPT_LIMIT = 200_000;

const SHORTCUTS: Array<[string, string]> = [
  ["Space", "play / pause"],
  ["← →", "nudge 5 words"],
  ["↑ ↓", "speed ±5 wpm"],
  ["M", "mirror"],
  ["F", "fullscreen"],
  ["R", "restart"],
  ["E", "edit script"],
];

export default function WordplayClient() {
  const [raw, setRaw] = useState("");
  const [settings, setSettings] = useState<PrompterSettings>(DEFAULT_SETTINGS);
  const [mode, setMode] = useState<"edit" | "run">("edit");
  const fileRef = useRef<HTMLInputElement>(null);

  // Local-only restore. Deferred a tick so the first render stays server-safe.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const storedScript = readStorage(SCRIPT_KEY);
      if (storedScript) setRaw(storedScript);
      setSettings(parseSettings(readStorage(SETTINGS_KEY)));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => writeStorage(SCRIPT_KEY, raw), 400);
    return () => window.clearTimeout(id);
  }, [raw]);

  useEffect(() => {
    const id = window.setTimeout(() => writeStorage(SETTINGS_KEY, JSON.stringify(settings)), 250);
    return () => window.clearTimeout(id);
  }, [settings]);

  const script = useMemo(() => tokenizeScript(raw), [raw]);
  const totalMs = totalDurationMs(script, settings.wpm);
  const wordCount = script.words.length;
  const previewLines = useMemo(
    () => chunkLines(script.words, settings.scrollWords).slice(0, 3),
    [script.words, settings.scrollWords],
  );

  const patchSettings = useCallback((patch: Partial<PrompterSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const start = useCallback(() => {
    if (wordCount > 0) setMode("run");
  }, [wordCount]);

  const onPickFile = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const text = await file.text();
    setRaw(text.slice(0, SCRIPT_LIMIT));
  }, []);

  const clearScript = useCallback(() => {
    if (!raw) return;
    if (window.confirm("Clear the current script? This only affects this browser.")) {
      setRaw("");
    }
  }, [raw]);

  const theme = resolveTheme(settings);

  if (mode === "run") {
    return (
      <PrompterStage
        script={script}
        settings={settings}
        onSettings={patchSettings}
        onEdit={() => setMode("edit")}
      />
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-28 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600">
            Media room
          </p>
          <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
            Wordplay
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
            Word-by-word teleprompter for on-camera delivery. Paste a script, set a
            pace, and read straight down the highlighted word.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] font-bold text-ink-mute">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Private link · not indexed
        </span>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="self-start overflow-hidden rounded-3xl border border-line bg-card shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <AlignLeft size={16} className="text-emerald-600" />
              Script
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-ink-soft">
                {wordCount.toLocaleString("en-IN")} words
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-700">
                {formatClock(totalMs)} at {settings.wpm} wpm
              </span>
            </div>
          </div>

          <textarea
            value={raw}
            onChange={(event) => setRaw(event.target.value.slice(0, SCRIPT_LIMIT))}
            onKeyDown={(event) => {
              // Ctrl/Cmd + Enter starts straight from the editor.
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                start();
              }
            }}
            spellCheck
            placeholder={
              "Paste or type the script here.\n\nOne line per paragraph. Punctuation sets the breathing pauses, so keep it in."
            }
            aria-label="Teleprompter script"
            className="block min-h-[360px] w-full resize-y border-0 bg-white px-5 py-4 font-mono text-[13px] leading-7 text-ink outline-none placeholder:text-ink-mute/70"
          />

          <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.markdown,text/plain"
              onChange={onPickFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-ink-soft transition hover:border-emerald-300 hover:text-ink"
            >
              <FileUp size={14} /> Import .txt
            </button>

            <button
              type="button"
              onClick={() => setRaw((prev) => tidyScript(prev))}
              disabled={!raw.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-ink-soft transition hover:border-emerald-300 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Sparkles size={14} /> Tidy
            </button>

            <button
              type="button"
              onClick={() => setRaw(SAMPLE_SCRIPT)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-ink-soft transition hover:border-emerald-300 hover:text-ink"
            >
              <Play size={14} /> Demo script
            </button>

            <button
              type="button"
              onClick={clearScript}
              disabled={!raw.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-ink-soft transition hover:border-rose-300 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 size={14} /> Clear
            </button>

            <span className="ml-auto hidden text-[11px] text-ink-mute sm:inline">
              Autosaved in this browser only
            </span>
          </div>
        </section>

        <aside className="space-y-5">
          <section className="space-y-5 rounded-3xl border border-line bg-card p-5 shadow-card">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-ink">Delivery</h2>
              <span className="font-mono text-[11px] text-ink-mute">live preview</span>
            </div>

            <Field label="Speed" hint={`${settings.wpm} wpm`}>
              <input
                type="range"
                min={60}
                max={220}
                step={5}
                value={settings.wpm}
                onChange={(event) => patchSettings({ wpm: Number(event.target.value) })}
                aria-label="Words per minute"
                className="w-full accent-emerald-600"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-mute">
                <span>slow · 60</span>
                <span>conversational · 135</span>
                <span>fast · 220</span>
              </div>
            </Field>

            {settings.view !== "flow" ? (
              <Field
                label={settings.view === "scroll" ? "Words per line" : "Words on screen"}
                hint={`${settings.view === "scroll" ? settings.scrollWords : settings.wordsPerLine} words`}
              >
                <Segmented
                  ariaLabel={settings.view === "scroll" ? "Words per line" : "Words on screen"}
                  value={settings.view === "scroll" ? settings.scrollWords : settings.wordsPerLine}
                  onChange={(value) =>
                    patchSettings(
                      settings.view === "scroll"
                        ? { scrollWords: value }
                        : { wordsPerLine: value },
                    )
                  }
                  options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))}
                />
              </Field>
            ) : null}

            <Field label="View">
              <Segmented
                ariaLabel="View mode"
                value={settings.view}
                onChange={(value: PromptView) => patchSettings({ view: value })}
                options={[
                  { value: "focus", label: "Focus" },
                  { value: "scroll", label: "Scroll" },
                  { value: "flow", label: "Sentence" },
                ]}
              />
            </Field>

            {settings.view === "focus" ? (
              <Field label="Arrangement">
                <Segmented
                  ariaLabel="Arrangement"
                  value={settings.layout}
                  onChange={(value: PromptLayout) => patchSettings({ layout: value })}
                  options={[
                    { value: "line", label: "One line" },
                    { value: "stack", label: "Stacked" },
                  ]}
                />
              </Field>
            ) : null}

            {settings.view === "scroll" ||
            (settings.view === "focus" && settings.layout === "line") ? (
              <Field
                label="Highlight"
                hint={settings.shade === "line" ? "whole line" : "one word"}
              >
                <Segmented
                  ariaLabel="Highlight"
                  value={settings.shade}
                  onChange={(value: PromptShade) => patchSettings({ shade: value })}
                  options={[
                    { value: "word", label: "Word" },
                    { value: "line", label: "Whole line" },
                  ]}
                />
              </Field>
            ) : null}

            <Field label="Text size" hint={`${settings.fontSize}px`}>
              <input
                type="range"
                min={32}
                max={110}
                step={2}
                value={settings.fontSize}
                onChange={(event) => patchSettings({ fontSize: Number(event.target.value) })}
                aria-label="Text size"
                className="w-full accent-emerald-600"
              />
            </Field>

            <Field label="Theme">
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(PROMPT_THEMES) as PromptThemeName[]).map((name) => {
                  const option = PROMPT_THEMES[name];
                  const active = settings.theme === name && !settings.bg;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => patchSettings({ theme: name, bg: "", fg: "" })}
                      aria-pressed={active}
                      className={`flex flex-col gap-2 rounded-xl border p-2 text-[11px] font-bold transition ${
                        active
                          ? "border-emerald-400 ring-2 ring-emerald-500/20"
                          : "border-line hover:border-emerald-300"
                      }`}
                    >
                      <span className={`h-6 w-full rounded-md border ${option.swatch}`} />
                      <span className={active ? "text-ink" : "text-ink-mute"}>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field
              label="Background"
              hint={settings.bg ? settings.bg.toUpperCase() : "theme"}
            >
              <ColorPicker
                theme={theme}
                value={settings.bg}
                label="Background"
                onChange={(bg) => patchSettings({ bg })}
              />
            </Field>

            <Field label="Text colour" hint={settings.fg ? settings.fg.toUpperCase() : "theme"}>
              <ColorPicker
                theme={theme}
                value={settings.fg}
                presets={TEXT_PRESETS}
                label="Text colour"
                onChange={(fg) => patchSettings({ fg })}
              />
            </Field>

            <div className="space-y-3 border-t border-line pt-4">
              <ToggleRow
                label="Mirror text"
                hint="Beam-splitter rig"
                checked={settings.mirrorH}
                onChange={(value) => patchSettings({ mirrorH: value })}
              />
              <ToggleRow
                label="Flip vertically"
                hint="Ceiling rigs"
                checked={settings.mirrorV}
                onChange={(value) => patchSettings({ mirrorV: value })}
              />
              <ToggleRow
                label="Show timer"
                hint="Elapsed and total"
                checked={settings.showTimer}
                onChange={(value) => patchSettings({ showTimer: value })}
              />
              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <p className="text-xs font-bold text-ink">Countdown</p>
                  <p className="text-[11px] text-ink-mute">Before the first word</p>
                </div>
                <Segmented
                  ariaLabel="Countdown"
                  value={settings.countdown}
                  onChange={(value) => patchSettings({ countdown: value })}
                  options={[
                    { value: 0, label: "Off" },
                    { value: 3, label: "3s" },
                    { value: 5, label: "5s" },
                  ]}
                />
              </div>
            </div>
          </section>

          <section
            className={`overflow-hidden rounded-3xl border border-line p-5 ${theme.stage} ${theme.text}`}
            style={
              settings.bg || settings.fg
                ? {
                    backgroundColor: settings.bg || undefined,
                    color: settings.fg || undefined,
                  }
                : undefined
            }
          >
            <div className="flex items-center justify-between">
              <p className={`text-[10px] font-bold uppercase tracking-[0.18em] ${theme.muted}`}>
                Preview
              </p>
              <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${theme.chip}`}>
                {settings.view === "focus"
                  ? `${settings.wordsPerLine}-word`
                  : settings.view === "scroll"
                    ? `${settings.scrollWords}-word lines`
                    : "sentence"}
              </span>
            </div>

            <div className="mt-5 min-h-[72px]">
              {wordCount === 0 ? (
                <p className={`text-sm ${theme.muted}`}>Paste a script to see the prompter.</p>
              ) : settings.view === "scroll" ? (
                <div className="mx-auto max-w-sm space-y-1.5 text-center">
                  {previewLines.map((line, lineIndex) => {
                    const lineIsActive = lineIndex === 0;
                    const shadeLine = lineIsActive && settings.shade === "line";
                    return (
                      <div
                        key={line.start}
                        className={`flex items-baseline justify-center gap-x-2 whitespace-nowrap rounded ${
                          shadeLine ? `${theme.current} px-2 py-0.5` : ""
                        }`}
                        style={{
                          fontSize: "clamp(0.9rem, 3vw, 18px)",
                          opacity: lineIsActive
                            ? 1
                            : Math.max(0.28, 0.7 - lineIndex * 0.25),
                        }}
                      >
                        {line.words.map((word, position) => {
                          const active = lineIsActive && position === 0;
                          return (
                            <span
                              key={`${line.start}-${position}`}
                              className={
                                !shadeLine && active
                                  ? `${theme.current} rounded px-1.5 py-0.5`
                                  : ""
                              }
                              style={{
                                opacity: shadeLine
                                  ? active
                                    ? 1
                                    : 0.72
                                  : active
                                    ? 1
                                    : position === 0
                                      ? 0.75
                                      : 0.6,
                              }}
                            >
                              {word.text}
                            </span>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ) : settings.view === "flow" ? (
                <div
                  className="flex flex-wrap items-baseline justify-center gap-x-2 gap-y-2 text-center"
                  style={{ fontSize: "clamp(1rem, 3.4vw, 22px)" }}
                >
                  {script.words.slice(0, 12).map((word, index) => (
                    <span
                      key={index}
                      style={{ opacity: index === 0 ? 1 : 0.55 }}
                      className={index === 0 ? `${theme.current} rounded px-1.5 py-0.5` : ""}
                    >
                      {word.text}
                    </span>
                  ))}
                </div>
              ) : settings.layout === "stack" ? (
                <div className="text-center">
                  <div
                    className={`flex w-full items-center justify-center border-y-2 px-2 py-1 ${theme.current} ${theme.currentBorder}`}
                  >
                    <span
                      className="max-w-full break-words"
                      style={{ fontSize: "clamp(1.4rem, 5vw, 30px)" }}
                    >
                      {script.words[0]?.text}
                    </span>
                  </div>
                  <div
                    className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1"
                    style={{ fontSize: "clamp(0.8rem, 2.6vw, 16px)" }}
                  >
                    {script.words.slice(1, settings.wordsPerLine).map((word, index) => (
                      <span key={index} style={{ opacity: Math.max(0.25, 0.7 - index * 0.18) }}>
                        {word.text}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  className={`flex flex-wrap items-baseline justify-center gap-x-2 gap-y-2 text-center ${
                    settings.shade === "line"
                      ? `${theme.current} mx-auto w-fit max-w-full rounded-lg px-2 py-1`
                      : ""
                  }`}
                  style={{ fontSize: "clamp(1rem, 3.2vw, 24px)" }}
                >
                  {script.words.slice(0, settings.wordsPerLine).map((word, index) => (
                    <span
                      key={index}
                      style={{
                        opacity:
                          settings.shade === "line"
                            ? index === 0
                              ? 1
                              : 0.72
                            : index === 0
                              ? 1
                              : Math.max(0.22, 0.8 - index * 0.2),
                      }}
                      className={
                        settings.shade === "word" && index === 0
                          ? `${theme.current} rounded px-1.5 py-0.5`
                          : ""
                      }
                    >
                      {word.text}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-line bg-card p-5 shadow-card">
            <button
              type="button"
              onClick={start}
              disabled={wordCount === 0}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-4 text-sm font-bold text-white transition hover:bg-[#1d2c24] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play size={16} className="fill-current" />
              Start prompter
            </button>
            <p className="mt-3 text-center text-[11px] text-ink-mute">
              {wordCount > 0 ? `${formatClock(totalMs)} · ${settings.wpm} wpm` : "Add a script first"}
            </p>

            <div className="mt-4 border-t border-line pt-4">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-mute">
                <Keyboard size={12} /> Shortcuts
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                {SHORTCUTS.map(([key, action]) => (
                  <div key={key} className="flex items-center justify-between gap-2">
                    <dt className="rounded border border-line bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink-soft">
                      {key}
                    </dt>
                    <dd className="text-right text-ink-mute">{action}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-mute">
          {label}
        </span>
        {hint ? <span className="font-mono text-[11px] text-ink-soft">{hint}</span> : null}
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  ariaLabel?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex rounded-xl border border-line bg-slate-50 p-1"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
              active ? "bg-white text-ink shadow-sm" : "text-ink-mute hover:text-ink"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-xs font-bold text-ink">{label}</p>
        <p className="text-[11px] text-ink-mute">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-emerald-600" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}
