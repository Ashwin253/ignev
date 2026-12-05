import { NextRequest, NextResponse } from "next/server";

// Microsoft Clarity Data Export API — project-live-insights
// Docs: https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-data-export-api
// Limits: 10 requests/project/day, data for previous 1–3 days only, max 3 dimensions, 1000 rows.

const CLARITY_EXPORT_URL = "https://www.clarity.ms/export-data/api/v1/project-live-insights";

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

  const token = process.env.CLARITY_API_TOKEN;
  if (!token) {
    return NextResponse.json(
      { error: "CLARITY_API_TOKEN not set in .env" },
      { status: 500 }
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
        Authorization: `Bearer ${token.trim()}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => "");
      let message = `Clarity API error (HTTP ${res.status})`;
      try {
        const parsed = JSON.parse(errorText);
        message = parsed.message || parsed.error || parsed.title || message;
      } catch {
        if (errorText) message = errorText.slice(0, 500);
      }
      return NextResponse.json({ error: message }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (err: any) {
    console.error("Clarity export request failed:", err.message);
    return NextResponse.json(
      { error: `Network error reaching Clarity API: ${err.message}` },
      { status: 502 }
    );
  }
}
