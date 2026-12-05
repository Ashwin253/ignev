import { Analytics, AnalyticsDimension, Client } from "node-appwrite";
import { NextRequest, NextResponse } from "next/server";
import { bearerToken, supabaseAsUser } from "../../../lib/supabase";

const ALLOWED_RANGES = new Set(["7d", "30d", "90d"]);

async function requireTeamSession(request: NextRequest) {
  const token = bearerToken(request);
  const auth = token ? supabaseAsUser(token) : null;
  if (!auth) return false;
  const { data, error } = await auth.auth.getUser(token!);
  return !error && Boolean(data.user);
}

export async function GET(request: NextRequest) {
  if (!(await requireTeamSession(request))) {
    return NextResponse.json(
      { error: "Team session expired or unauthorized. Please sign in again." },
      { status: 401 },
    );
  }

  const endpoint = process.env.APPWRITE_ENDPOINT?.trim() || "https://sgp.cloud.appwrite.io/v1";
  const projectId = process.env.APPWRITE_PROJECT_ID?.trim();
  const apiKey = process.env.APPWRITE_API_KEY?.trim();
  const propertyId = process.env.APPWRITE_ANALYTICS_PROPERTY_ID?.trim();
  if (!projectId || !apiKey || !propertyId) {
    const missing = [
      !projectId && "APPWRITE_PROJECT_ID",
      !apiKey && "APPWRITE_API_KEY",
      !propertyId && "APPWRITE_ANALYTICS_PROPERTY_ID",
    ].filter(Boolean);
    return NextResponse.json(
      { error: `Appwrite analytics is not configured. Missing in .env: ${missing.join(", ")}.` },
      { status: 503 },
    );
  }

  const requestedRange = request.nextUrl.searchParams.get("range") || "30d";
  const dateRange = ALLOWED_RANGES.has(requestedRange) ? requestedRange : "30d";
  const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
  const analytics = new Analytics(client);

  try {
    const [summary, pages, devices, channels] = await Promise.all([
      analytics.listMetrics({ propertyId, dateRange }),
      analytics.listMetrics({ propertyId, dateRange, dimensions: [AnalyticsDimension.Page], limit: 8 }),
      analytics.listMetrics({ propertyId, dateRange, dimensions: [AnalyticsDimension.Device], limit: 8 }),
      analytics.listMetrics({ propertyId, dateRange, dimensions: [AnalyticsDimension.Channel], limit: 8 }),
    ]);
    return NextResponse.json({ dateRange, summary, pages, devices, channels });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unable to load Appwrite analytics.";
    console.error("Appwrite analytics request failed:", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
