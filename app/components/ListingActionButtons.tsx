"use client";

import React from "react";
import { Heart, Share2 } from "lucide-react";
import { useShortlist } from "../context/ShortlistContext";
import { toast } from "../lib/toast";

interface ListingActionButtonsProps {
  slug: string;
  label: string;
}

export default function ListingActionButtons({ slug, label }: ListingActionButtonsProps) {
  const shortlist = useShortlist();
  const saved = shortlist.has(slug);

  const handleShare = async () => {
    const url = `${window.location.origin}/used/${slug}`;
    const payload = { title: label, text: `${label} — ${new Date().getFullYear()} on Evezy`, url };
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share(payload);
        return;
      }
      await navigator.clipboard.writeText(url);
      toast("Listing link copied to clipboard", "info");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        toast("Couldn't share this listing right now", "warn");
      }
    }
  };

  const handleSave = () => shortlist.toggle(slug, label);

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleShare}
        aria-label={`Share ${label}`}
        className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-extrabold text-slate-700 shadow-xs transition hover:border-emerald-600 hover:text-emerald-800 active:scale-96"
      >
        <Share2 size={13} />
        Share
      </button>
      <button
        type="button"
        onClick={handleSave}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${label} from shortlist` : `Save ${label} to shortlist`}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-extrabold shadow-xs transition active:scale-96 ${
          saved
            ? "border-coral bg-coral text-white"
            : "border-slate-300 bg-white text-slate-700 hover:border-coral hover:text-coral"
        }`}
      >
        <Heart size={13} className={saved ? "fill-current" : ""} />
        {saved ? "Saved" : "Save"}
      </button>
    </div>
  );
}
