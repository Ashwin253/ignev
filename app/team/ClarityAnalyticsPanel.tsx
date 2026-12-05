"use client";

import { useState, useEffect, useCallback } from "react";
import { BarChart3, RefreshCw, Clock, Users, Globe2, AlertTriangle } from "lucide-react";
import { authedFetch } from "../lib/authed-fetch";

const DIMENSIONS = [
  "Browser",
  "Device",
  "Country/Region",
  "OS",
  "Source",
  "Medium",
  "Campaign",
  "Channel",
  "URL",
] as const;

type Dimension = (typeof DIMENSIONS)[number] | "";

type ClarityRow = Record<string, string | number>;
interface ClarityMetric {
  metricName: string;
  information: ClarityRow[];
}

interface LoadedResult {
  metrics: ClarityMetric[];
  fetchedAt: Date;
  summary: string;
  cached?: boolean;
}

function isNumeric(v: unknown): v is number | string {
  const n = Number(v);
  return v !== "" && v !== null && !isNaN(n);
}

function prettyKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}

function sortByNumericDesc(rows: ClarityRow[]): ClarityRow[] {
  if (rows.length === 0) return rows;
  const keys = Object.keys(rows[0]);
  const sortKey =
    keys.find((k) => k === "totalSessionCount") ||
    keys.find((k) => isNumeric(rows[0][k]));
  if (!sortKey) return rows;
  return [...rows].sort(
    (a, b) => (Number(b[sortKey]) || 0) - (Number(a[sortKey]) || 0)
  );
}

function dimensionKeys(rows: ClarityRow[], dims: Dimension[]): string[] {
  const present = new Set<string>();
  rows.slice(0, 5).forEach((r) =>
    Object.keys(r).forEach((k) => {
      if (dims.includes(k as Dimension)) present.add(k);
    })
  );
  return [...present];
}

export default function ClarityAnalyticsPanel({ supabase }: { supabase: any }) {
  const [numOfDays, setNumOfDays] = useState<1 | 2 | 3>(1);
  const [dim1, setDim1] = useState<Dimension>("Device");
  const [dim2, setDim2] = useState<Dimension>("Country/Region");
  const [dim3, setDim3] = useState<Dimension>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LoadedResult | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<string>("Traffic");

  const dims = [dim1, dim2, dim3].filter(Boolean) as Dimension[];

  const loadSnapshot = useCallback(async (cacheOnly: boolean) => {
    setLoading(true);
    if (!cacheOnly) setError(null);
    try {
      const params = new URLSearchParams();
      params.set("numOfDays", String(numOfDays));
      if (dim1) params.set("dimension1", dim1);
      if (dim2) params.set("dimension2", dim2);
      if (dim3) params.set("dimension3", dim3);
      if (cacheOnly) params.set("cacheOnly", "1");

      const res = await authedFetch(supabase, `/api/clarity?${params.toString()}`);
      const fetchedAtHeader = res.headers.get("x-clarity-fetched-at");

      let body: any = null;
      try {
        body = await res.json();
      } catch {
        // non-JSON body
      }

      if (!res.ok) {
        if (cacheOnly && body?.source === "cache") {
          // No saved snapshot yet — leave panel ready for manual Fetch.
          return;
        }
        const msg =
          (body && (body.error || body.message)) ||
          `Request failed (HTTP ${res.status})`;
        if (res.status === 401 && body?.source === "auth") {
          setError(msg);
        } else if (res.status === 401 || res.status === 403) {
          setError("Clarity token missing/invalid – check CLARITY_API_TOKEN in .env and restart the server.");
        } else if (res.status === 429) {
          setError("Daily quota exceeded – Clarity allows 10 export requests per project per day (resets at 00:00 UTC). Try again tomorrow.");
        } else if (res.status === 500 && /CLARITY_API_TOKEN/.test(msg)) {
          setError("Clarity token missing – set CLARITY_API_TOKEN in .env and restart the server.");
        } else {
          setError(msg);
        }
        return;
      }

      if (!Array.isArray(body)) {
        if (!cacheOnly) setError("Unexpected response format from Clarity API.");
        return;
      }

      let sessions = 0;
      let users = 0;
      for (const metric of body as ClarityMetric[]) {
        if (metric.metricName === "Traffic" && Array.isArray(metric.information)) {
          for (const row of metric.information) {
            sessions += Number(row.totalSessionCount) || 0;
            users += Number(row.distinctUserCount ?? row.totalUserCount) || 0;
          }
        }
      }
      const summaryParts: string[] = [];
      if (sessions) summaryParts.push(`${sessions.toLocaleString()} sessions`);
      if (users) summaryParts.push(`${users.toLocaleString()} users`);
      if (summaryParts.length === 0) summaryParts.push("No session data in response");

      setResult({
        metrics: body as ClarityMetric[],
        fetchedAt: fetchedAtHeader ? new Date(fetchedAtHeader) : new Date(),
        summary: summaryParts.join(' · '),
        cached: res.headers.get("x-clarity-cached") === "1",
      });
      setError(null);
    } catch (err: any) {
      if (!cacheOnly) setError(`Network error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [supabase, numOfDays, dim1, dim2, dim3]);

  useEffect(() => {
    void loadSnapshot(true);
  }, [loadSnapshot]);

  const fetchClarity = async () => {
    await loadSnapshot(false);
  };

  const renderDimensionSelect = (
    label: string,
    value: Dimension,
    onChange: (v: Dimension) => void
  ) => (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-bold text-slate-500">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Dimension)}
        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none cursor-pointer focus:border-slate-900 hover:bg-slate-50"
      >
        <option value="">None</option>
        {DIMENSIONS.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
              <BarChart3 size={20} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Clarity Analytics</h2>
              <p className="text-xs text-slate-500">Live insights export from Microsoft Clarity</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 bg-slate-100 rounded-xl px-3 py-2 border border-slate-200">
            <Clock size={13} className="text-emerald-700" />
            Clarity API allows 10 requests/day · cached for 7 days · data covers last 1-3 days only
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col lg:flex-row flex-wrap items-end gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-bold text-slate-500">Day Range</label>
            <div className="flex rounded-xl border border-slate-300 bg-white overflow-hidden">
              {([1, 2, 3] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setNumOfDays(d)}
                  className={`px-4 py-2 text-xs font-bold transition-colors ${
                    numOfDays === d
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {d} {d === 1 ? "day" : "days"}
                </button>
              ))}
            </div>
          </div>

          {renderDimensionSelect("Dimension 1", dim1, setDim1)}
          {renderDimensionSelect("Dimension 2", dim2, setDim2)}
          {renderDimensionSelect("Dimension 3", dim3, setDim3)}

          <button
            onClick={fetchClarity}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <RefreshCw size={14} className="animate-spin" />
            ) : (
              <RefreshCw size={14} />
            )}
            {loading ? "Fetching…" : "Fetch"}
          </button>
        </div>

        <p className="mt-3 text-[11px] text-slate-400">
          Limits: max 3 dimensions, 1000 rows per response, 10 requests per project per day. Data is available for the previous 1–3 days only.
        </p>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-6">
          {/* Summary */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-900">
                <Globe2 size={16} />
                {result.summary}
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
              <Clock size={13} />
              Fetched at {result.fetchedAt.toLocaleString()}
              {result.cached ? ' · cached snapshot' : ''}
            </div>
          </div>

          {(() => {
            const available = result.metrics
              .filter((m) => Array.isArray(m.information) && m.information.length > 0)
              .map((m) => m.metricName);
            const active = available.includes(selectedMetric) ? selectedMetric : (available[0] || selectedMetric);
            const metric = result.metrics.find((m) => m.metricName === active) || result.metrics[0];
            const rows = metric && Array.isArray(metric.information) ? sortByNumericDesc(metric.information).slice(0, 1000) : [];
            const dimCols = rows.length ? dimensionKeys(rows, dims) : [];
            const metricCols = rows.length ? Object.keys(rows[0]).filter((k) => !dimCols.includes(k)) : [];
            const columns = [...metricCols, ...dimCols];
            const allEmpty = result.metrics.every((m) => !Array.isArray(m.information) || m.information.length === 0);
            return (
              <>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-bold text-slate-500">Metric</label>
                    <select
                      value={active}
                      onChange={(e) => setSelectedMetric(e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none cursor-pointer focus:border-slate-900 min-w-[220px]"
                    >
                      {(available.length ? available : result.metrics.map((m) => m.metricName)).map((name) => {
                        const labels: Record<string,string> = { DeadClickCount:'Dead Clicks', ExcessiveScroll:'Excessive Scroll', RageClickCount:'Rage Clicks', QuickbackClick:'Quick Back Clicks', ScriptErrorCount:'Script Errors', ErrorClickCount:'Error Clicks', Traffic:'Traffic' };
                        return <option key={name} value={name}>{labels[name] || prettyKey(name)}</option>;
                      })}
                    </select>
                  </div>
                  <p className="text-[11px] text-slate-400 pb-2">Showing one metric at a time. Pick Dead Clicks, Rage Clicks, Scroll, Traffic, etc.</p>
                </div>

                {allEmpty ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
              <Users size={24} className="mx-auto text-slate-300 mb-3" />
              <p className="text-sm font-bold text-slate-600">
                Clarity connected, but no traffic rows were returned for this period
              </p>
              <p className="mt-1 text-xs text-slate-400">
                New Clarity projects or days without recorded visits return empty metric tables. Try switching to 48h/72h or check again after Clarity processes recent sessions.
              </p>
            </div>
          ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-3">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {metric?.metricName || active}
                      </h3>
                      <span className="text-[11px] font-bold text-slate-400">
                        {rows.length} row{rows.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {rows.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">No rows for this metric.</div>
                    ) : (
                      <div className="max-h-[32rem] overflow-auto">
                        <table className="w-full text-xs">
                          <thead className="sticky top-0 bg-white border-b border-slate-200">
                            <tr>
                              {columns.map((col) => (
                                <th
                                  key={col}
                                  className={`px-4 py-2 text-left font-bold whitespace-nowrap ${dimCols.includes(col) ? "text-emerald-800 bg-emerald-50" : "text-slate-500"}`}
                                >
                                  {prettyKey(col)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((row, rIdx) => (
                              <tr key={rIdx} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                                {columns.map((col) => (
                                  <td
                                    key={col}
                                    className={`px-4 py-2 whitespace-nowrap ${dimCols.includes(col) ? "font-bold text-emerald-700" : "text-slate-700"}`}
                                  >
                                    {String((row as any)[col] ?? "—")}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {!result && !loading && !error && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
          <Users size={24} className="mx-auto text-slate-300 mb-3" />
          <p className="text-sm font-bold text-slate-500">
            No Clarity data fetched yet
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Pick a day range and dimensions, then click Fetch. Results stay visible while you adjust controls.
          </p>
        </div>
      )}
    </div>
  );
}
