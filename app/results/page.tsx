import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { mockLocations } from "@/mock/game";
import ResultsClient from "./results-client";

export default function ResultsPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">2026-12-21 · daily challenge</p>
        <ResultsClient locations={mockLocations} />
        <div className="mt-8 flex gap-3"><Link href="/leaderboard" className="h-11 rounded-full border border-input px-5 leading-[44px] text-sm">See the leaderboard</Link><Link href="/" className="h-11 rounded-full px-5 leading-[44px] text-sm">Back home</Link></div>
      </main>
    </div>
  );
}
