'use client'

import { useEffect } from 'react'
import { Client, Analytics, Tracking } from 'appwrite'

const client = new Client()
  .setEndpoint('https://sgp.cloud.appwrite.io/v1')
  .setProject('69eb6842002e75d8abe6')

const tracking = new Tracking(new Analytics(client), '6b0e42c0001af1ff34e8')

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
    tracking.start()
    tracking.enableAutoDownloadTracking()
  }, [])

  return null
}
