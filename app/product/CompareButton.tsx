"use client";

import { useCompare } from "../context/CompareContext";
import { GitCompare } from "lucide-react";

export default function CompareButton({
  slug,
  name,
  className = "",
  compact = false,
}: {
  slug: string;
  name: string;
  className?: string;
  compact?: boolean;
}) {
  const { isInCompare, addToCompare, removeFromCompare } = useCompare();
  const active = isInCompare(slug);

  return (
    <button
      onClick={() => (active ? removeFromCompare(slug) : addToCompare(slug))}
      aria-pressed={active}
      aria-label={active ? `Remove ${name} from comparison` : `Compare ${name}`}
      className={`inline-flex items-center justify-center gap-2 rounded-full border text-sm font-semibold transition-all active:scale-95 ${
        compact ? "h-10 px-4" : "flex-1 px-6 py-3"
      } ${
        active
          ? "bg-[#a5e6d1] border-[#a5e6d1] text-slate-955 font-black shadow-[0_0_12px_rgba(165,230,209,0.2)]"
          : "border-slate-300 bg-white text-slate-700 hover:bg-[#a5e6d1]/15 hover:text-slate-900 hover:border-[#a5e6d1]/50 shadow-xs"
      } ${className}`}
    >
      <GitCompare size={15} />
      {active ? "In Compare" : "Compare"}
    </button>
  );
}
