import type { Metadata } from "next";
import WordplayClient from "./WordplayClient";

export const metadata: Metadata = {
  title: "Wordplay · Teleprompter",
  description: "Private word-by-word teleprompter for the EVPLSE media team.",
  robots: { index: false, follow: false, nocache: true },
};

export default function WordplayPage() {
  return <WordplayClient />;
}
