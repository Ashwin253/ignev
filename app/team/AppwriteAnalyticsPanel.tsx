"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Eye, Globe2, RefreshCw, Smartphone, Users } from "lucide-react";
import { authedFetch } from "../lib/authed-fetch";

type Range = "7d" | "30d" | "90d";
type Metric = { value: string | null; visitors: number; sessions: number; pageviews?: number; events: number; visits?: number; bounceRate?: number; engagementTime?: number; viewsPerVisit?: number };
type MetricList = { metrics: Metric[] };
type Result = { dateRange: Range; summary: MetricList; pages: MetricList; devices: MetricList; channels: MetricList };

const RANGES: Array<{ value: Range; label: string }> = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
];

const count = (value?: number) => (value ?? 0).toLocaleString("en-IN");

export default function AppwriteAnalyticsPanel({ supabase }: { supabase: any }) {
  const [range, setRange] = useState<Range>("30d");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authedFetch(supabase, `/api/appwrite/analytics?range=${range}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to load Appwrite analytics.");
      setResult(body as Result);
    } catch (caught: unknown) {
      setResult(null);
      setError(caught instanceof Error ? caught.message : "Unable to load Appwrite analytics.");
    } finally {
      setLoading(false);
    }
  }, [range, supabase]);

  useEffect(() => { load(); }, [load]);

  const summary = result?.summary.metrics[0];
  const primaryDevice = result?.devices.metrics[0];
  const cards = [
    { label: "Visitors", value: count(summary?.visitors), icon: Users },
    { label: "Visits", value: count(summary?.visits ?? summary?.sessions), icon: Globe2 },
    { label: "Pageviews", value: count(summary?.pageviews), icon: Eye },
    { label: "Top device", value: primaryDevice?.value || "—", icon: Smartphone },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-600 text-white shadow-md"><BarChart3 size={21} /></div>
          <div><h2 className="font-extrabold text-slate-900">Appwrite Analytics</h2><p className="mt-0.5 text-xs text-slate-500">Privacy-friendly traffic, engagement, and acquisition data</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {RANGES.map(({ value, label }) => <button key={value} type="button" onClick={() => setRange(value)} className={`rounded-xl px-3 py-2 text-xs font-bold ${range === value ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{label}</button>)}
          <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50"><RefreshCw size={13} className={loading ? "animate-spin" : ""} />Refresh</button>
        </div>
      </div>

      {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">{error}</div>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"><div className="mb-2 flex items-center justify-between text-slate-500"><span className="text-[10px] font-bold uppercase tracking-wider">{label}</span><Icon size={16} className="text-emerald-600" /></div><p className="truncate text-2xl font-black text-slate-900">{loading ? "…" : value}</p></div>)}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Breakdown title="Top pages" rows={result?.pages.metrics ?? []} suffix="visitors" />
        <Breakdown title="Devices" rows={result?.devices.metrics ?? []} suffix="visitors" />
        <Breakdown title="Traffic channels" rows={result?.channels.metrics ?? []} suffix="visitors" />
      </div>
    </div>
  );
}

function Breakdown({ title, rows, suffix }: { title: string; rows: Metric[]; suffix: string }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"><h3 className="mb-4 font-extrabold capitalize text-slate-900">{title}</h3>{rows.length ? <div className="space-y-2">{rows.map((row, idx) => <div key={`${row.value ?? "unknown"}-${idx}`} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs"><span className="min-w-0 truncate font-bold text-slate-700">{row.value || "Unknown"}</span><span className="shrink-0 font-black text-slate-900">{count(row.visitors)} {suffix}</span></div>)}</div> : <p className="py-6 text-center text-xs font-semibold text-slate-400">No data for this period.</p>}</section>;
}
