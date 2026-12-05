"use client";

import { useEffect } from "react";
import { pingAppwrite } from "../lib/appwrite";

/** Starts the one-time Appwrite connection check when the application hydrates. */
export default function AppwriteSetup() {
  useEffect(() => {
    void pingAppwrite().catch(() => {});
  }, []);

  return null;
}
