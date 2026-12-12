import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isTeamRoute = pathname === "/team" || pathname.startsWith("/team/");

  if (isTeamRoute) {
    const hostname = request.nextUrl.hostname.toLowerCase();
    const allowedHosts = ["evplse.online", "www.evplse.online"];
    const isLocalDevelopment =
      process.env.NODE_ENV !== "production" &&
      (hostname === "localhost" || hostname === "127.0.0.1");

    if (!allowedHosts.includes(hostname) && !isLocalDevelopment) {
      return new NextResponse("Not Found", { status: 404 });
    }
  }

  // Check for duplicate slashes in the pathname (e.g., //about, //catalog)
  if (pathname.includes("//")) {
    const cleanPath = pathname.replace(/\/+/g, "/");
    const url = request.nextUrl.clone();
    url.pathname = cleanPath;
    return NextResponse.redirect(url, 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
