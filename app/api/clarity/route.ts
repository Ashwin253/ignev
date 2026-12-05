import { NextRequest, NextResponse } from "next/server";
import { bearerToken, supabaseAsUser, supabase } from "../../lib/supabase";

// Microsoft Clarity Data Export API — project-live-insights
// Docs: https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-data-export-api
// Limits: 10 requests/project/day, data for previous 1–3 days only, max 3 dimensions, 1000 rows.

const CLARITY_EXPORT_URL = "https://www.clarity.ms/export-data/api/v1/project-live-insights";

type ClarityMetric = {
  metricName: string;
  information: Array<Record<string, string | number>>;
};

// Cache snapshots in Supabase so the team panel does not burn Clarity's
// 10 requests/project/day limit on every reload. Clarity only serves data for
// the previous 1-3 days, so a 7-day snapshot window keeps entries fresh enough.
const CLARITY_CACHE_TTL_HOURS = 168;

const ALLOWED_DIMENSIONS = [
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

export async function GET(req: NextRequest) {
  const accessToken = bearerToken(req);
  const auth = accessToken ? supabaseAsUser(accessToken) : null;
  const { data: session, error: authError } = auth
    ? await auth.auth.getUser(accessToken!)
    : { data: { user: null }, error: null };
  if (authError || !session.user) {
    return NextResponse.json(
      { error: "Team session expired or unauthorized. Please sign in again.", source: "auth" },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);

  const numOfDaysParam = parseInt(searchParams.get("numOfDays") || "1", 10);
  const numOfDays = [1, 2, 3].includes(numOfDaysParam) ? numOfDaysParam : 1;

  const dimensions: string[] = [];
  for (const key of ["dimension1", "dimension2", "dimension3"]) {
    const value = (searchParams.get(key) || "").trim();
    if (!value) continue;
    if (!(ALLOWED_DIMENSIONS as readonly string[]).includes(value)) {
      return NextResponse.json(
        { error: `Invalid ${key}: "${value}". Allowed dimensions: ${ALLOWED_DIMENSIONS.join(", ")}` },
        { status: 400 }
      );
    }
    dimensions.push(value);
  }

  const token = process.env.CLARITY_API_TOKEN?.trim();
  if (!token) {
    return NextResponse.json(
      { error: "CLARITY_API_TOKEN not set in .env", source: "clarity" },
      { status: 500 }
    );
  }

  // Serve from the Supabase snapshot cache when a fresh entry exists, so we
  // stay well under Clarity's 10 requests/project/day limit.
  const clarityCacheClient = supabaseAsUser(accessToken!) ?? supabase;
  const cacheSince = new Date(Date.now() - CLARITY_CACHE_TTL_HOURS * 60 * 60 * 1000).toISOString();
  const cacheOnly = searchParams.get("cacheOnly") === "1" || searchParams.get("source") === "cache";
  const { data: cachedSnapshot, error: cacheError } = await clarityCacheClient
    .from("clarity_analytics_snapshots")
    .select("metrics, fetched_at")
    .eq("num_of_days", numOfDays)
    .eq("dimension1", dimensions[0] ?? "")
    .eq("dimension2", dimensions[1] ?? "")
    .eq("dimension3", dimensions[2] ?? "")
    .gte("fetched_at", cacheSince)
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (cacheError) {
    console.warn("Clarity snapshot cache lookup failed:", cacheError.message);
  }

  if (cachedSnapshot?.metrics) {
    return NextResponse.json(cachedSnapshot.metrics, {
      headers: {
        "x-clarity-cached": "1",
        "x-clarity-fetched-at": cachedSnapshot.fetched_at,
      },
    });
  }

  if (cacheOnly) {
    return NextResponse.json(
      { error: "No cached Clarity snapshot found for this view yet.", source: "cache", cacheMiss: true },
      { status: 404 }
    );
  }

  const clarityUrl = new URL(CLARITY_EXPORT_URL);
  clarityUrl.searchParams.set("numOfDays", String(numOfDays));
  dimensions.forEach((d, i) => {
    clarityUrl.searchParams.set(`dimension${i + 1}`, d);
  });

  try {
    const res = await fetch(clarityUrl.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    const rawText = await res.text().catch(() => "");

    if (!res.ok) {
      let message = `Clarity API error (HTTP ${res.status})`;
      try {
        const parsed = JSON.parse(rawText);
        message = parsed.message || parsed.error || parsed.title || message;
      } catch {
        if (rawText) message = rawText.slice(0, 500);
      }
      return NextResponse.json({ error: message, source: "clarity" }, { status: res.status });
    }

    try {
      const data = JSON.parse(rawText);
      const metrics = data as ClarityMetric[];

      await clarityCacheClient
        .from("clarity_analytics_snapshots")
        .insert({
          num_of_days: numOfDays,
          dimension1: dimensions[0] ?? "",
          dimension2: dimensions[1] ?? "",
          dimension3: dimensions[2] ?? "",
          metrics: metrics,
          fetched_by: session.user.id,
        });

      return NextResponse.json(data, {
        headers: {
          "x-clarity-cached": "0",
          "x-clarity-fetched-at": new Date().toISOString(),
        },
      });
    } catch {
      return NextResponse.json(
        { error: "Clarity API returned a non-JSON response.", source: "clarity" },
        { status: 502 }
      );
    }
  } catch (err: any) {
    console.error("Clarity export request failed:", err.message);
    return NextResponse.json(
      { error: `Network error reaching Clarity API: ${err.message}`, source: "clarity" },
      { status: 502 }
    );
  }
}
