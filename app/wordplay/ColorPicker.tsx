"use client";

import { Pipette } from "lucide-react";
import { BG_PRESETS, isLightColor, type PromptTheme } from "./prompter";

type Preset = { readonly name: string; readonly value: string };

/**
 * Colour picker for the stage: theme default, preset colours, or any custom
 * hex. Used for both the backdrop and the word colour.
 */
export default function ColorPicker({
  theme,
  value,
  presets = BG_PRESETS,
  label,
  onChange,
}: {
  theme: PromptTheme;
  value: string;
  presets?: readonly Preset[];
  label: string;
  onChange: (value: string) => void;
}) {
  const preset = presets.find((item) => item.value.toLowerCase() === value.toLowerCase());
  const custom = Boolean(value) && !preset;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange("")}
        aria-label={`${label}: theme default`}
        aria-pressed={!value}
        className={`rounded-full border px-2 py-1 text-[10px] font-bold transition ${
          value ? theme.button : theme.buttonActive
        }`}
      >
        Theme
      </button>

      {presets.map((item) => {
        const active = item.value.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            aria-label={`${label}: ${item.name}`}
            aria-pressed={active}
            title={item.name}
            className={`grid h-6 w-6 place-items-center rounded-full border border-black/20 transition ${
              active ? "scale-110 ring-2 ring-black/25 ring-offset-1" : "hover:scale-105"
            }`}
            style={{ backgroundColor: item.value }}
          >
            {active ? (
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isLightColor(item.value) ? "bg-ink" : "bg-white"
                }`}
              />
            ) : null}
          </button>
        );
      })}

      <label
        className={`relative grid h-6 w-6 cursor-pointer place-items-center rounded-full border ${
          custom ? "border-black/20" : theme.chip
        }`}
        style={custom ? { backgroundColor: value } : undefined}
        title={`${label} custom colour`}
      >
        <input
          type="color"
          value={value || "#05100b"}
          onChange={(event) => onChange(event.target.value)}
          aria-label={`${label}: custom colour`}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        <Pipette
          size={12}
          className={custom ? (isLightColor(value) ? "text-ink" : "text-white") : undefined}
        />
      </label>
    </div>
  );
}
