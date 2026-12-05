"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export default function PageTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    const device = window.innerWidth < 768 ? "mobile" : window.innerWidth < 1024 ? "tablet" : "desktop";
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: pathname,
        slug: pathname.startsWith("/product/") ? pathname.slice("/product/".length) : "",
        referrer: document.referrer || "",
        device,
        event: "page_view",
      }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}
