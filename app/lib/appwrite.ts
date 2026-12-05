"use client";

import { Client } from "appwrite";

export const client = new Client()
  .setEndpoint("https://sgp.cloud.appwrite.io/v1")
  .setProject("69eb6842002e75d8abe6");

let pingPromise: Promise<unknown> | null = null;

/** Ping once per browser session so Appwrite setup is visible in DevTools. */
export function pingAppwrite() {
  if (!pingPromise) {
    pingPromise = client.ping()
      .then((response) => {
        console.info("[Appwrite] Client connection confirmed.");
        return response;
      })
      .catch((error: unknown) => {
        console.warn("[Appwrite] Client ping failed.", error);
        throw error;
      });
  }
  return pingPromise;
}
