'use client'

import { useEffect } from 'react'

/**
 * Side-effect-only component that initializes Appwrite web analytics.
 *
 * `tracking.start()` turns on auto pageviews, outbound links, scroll depth
 * and engagement time. It is SPA-aware (hooks pushState/replaceState/
 * popstate/hashchange), so App Router navigation already emits pageviews —
 * no manual pageview call is made here to avoid double counting.
 * Downloads are opt-in via `enableAutoDownloadTracking()`.
 */
export default function AppwriteTracking() {
  useEffect(() => {
    let cancelled = false
    const start = () => {
      Promise.all([import('appwrite'), import('../lib/appwrite')]).then(([{ Analytics, Tracking }, { client }]) => {
        if (cancelled) return
        const tracking = new Tracking(new Analytics(client), '6b0e42c0001af1ff34e8')
        tracking.start()
        tracking.enableAutoDownloadTracking()
      })
    }
    const idle = window.setTimeout(start, 2500)
    return () => {
      cancelled = true
      window.clearTimeout(idle)
    }
  }, [])

  return null
}
