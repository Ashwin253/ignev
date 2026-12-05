"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

export default function ShareButton({
  title,
  text,
  className = "",
  compact = false,
}: {
  title: string;
  text?: string;
  className?: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const shareData = { title, text: text || title, url };
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // fall back to copy
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={`Share ${title}`}
      className={`inline-flex items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white text-sm font-bold text-zinc-700 shadow-xs transition hover:bg-zinc-50 active:scale-95 ${
        compact ? "h-10 px-4" : "flex-1 px-5 py-3"
      } ${className}`}
    >
      {copied ? <Check size={16} className="text-emerald-600" /> : <Share2 size={16} />}
      {copied ? "Copied" : "Share"}
    </button>
  );
}
