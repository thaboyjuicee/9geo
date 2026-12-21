import Link from "next/link";
import { leaderboardMock } from "@/mock/game";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function LeaderboardPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">2026-12-21 · daily challenge</p>
        <h1 className="font-display mt-3 text-5xl tracking-tight">Leaderboard</h1>
        <p className="mt-3 text-sm text-muted-foreground">128 players on today's board.</p>
        <div className="mt-8 overflow-hidden rounded-[14px] border border-border bg-card">
          <div className="grid grid-cols-[56px_1fr_72px_88px] bg-secondary px-5 py-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            <span>#</span><span>Player</span><span>Rounds</span><span className="text-right">Score</span>
          </div>
          {leaderboardMock.map((entry,index)=>(
            <div key={entry.name} className="grid grid-cols-[56px_1fr_72px_88px] items-center border-t border-border px-5 py-4">
              <span className="mono text-sm">{index+1}</span>
              <span className="font-medium">{entry.name}</span>
              <span className="mono text-sm">{entry.rounds}/5</span>
              <span className="mono text-right tabular-nums">{entry.score}</span>
            </div>
          ))}
        </div>
        <Link href="/daily" className="mt-8 inline-flex h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">Back to today</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
