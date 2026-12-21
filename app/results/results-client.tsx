"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LocationMock } from "@/mock/game";

type RoundResult = { score: number; distance: number; clues: number };
const RESULTS_KEY = "9geo-mock-results";

export default function ResultsClient({ locations }: { locations: LocationMock[] }) {
  const [rounds, setRounds] = useState<Record<string, RoundResult>>({});
  useEffect(() => {
    try { setRounds(JSON.parse(localStorage.getItem(RESULTS_KEY) || "{}")); } catch { setRounds({}); }
  }, []);
  const played = Object.values(rounds);
  const total = played.reduce((sum, round) => sum + round.score, 0);
  const miss = played.reduce((sum, round) => sum + round.distance, 0);
  const next = locations.findIndex((_, index) => !rounds[String(index + 1)]);
  return <>
    <section className="mt-6 grid gap-6 rounded-[14px] border border-border bg-card p-6 sm:grid-cols-[1fr_auto]">
      <div><p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Total score</p><p className="font-display mt-2 text-5xl">{total.toLocaleString()}</p><p className="mt-2 text-xs text-muted-foreground">of 25,000 possible</p></div>
      <div className="grid grid-cols-2 gap-8"><div><p className="text-xs text-muted-foreground">Rounds played</p><p className="mt-2 font-mono">{played.length}/5</p></div><div><p className="text-xs text-muted-foreground">Total miss</p><p className="mt-2 font-mono">{miss.toFixed(1)} km</p></div></div>
    </section>
    {next >= 0 && <div className="mt-5 flex items-center justify-between gap-3 rounded-[8px] bg-accent/10 px-4 py-3 text-sm"><span>{5 - played.length} rounds left in this challenge.</span><Link href={`/play/${next + 1}`} className="h-9 shrink-0 rounded-full border border-accent px-4 leading-9">Continue</Link></div>}
    <h2 className="font-display mt-10 text-2xl">Round by round</h2>
    <div className="mt-4 divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-card">
      {locations.slice(0, 5).map((location, index) => {
        const result = rounds[String(index + 1)];
        return <div key={location.name} className="grid grid-cols-[28px_1fr_auto] items-center gap-3 px-4 py-4 sm:grid-cols-[36px_1fr_auto] sm:px-5"><span className="font-mono text-sm">{index + 1}</span><div>{result ? <><p className="font-medium">{location.name}</p><p className="text-xs text-muted-foreground">{location.region}, {location.country} · {result.clues} clues</p></> : <p className="font-medium text-muted-foreground">Not played yet</p>}</div>{result ? <div className="text-right"><p className="font-mono tabular-nums">{result.score.toLocaleString()}</p><p className="font-mono text-xs text-muted-foreground">{result.distance.toFixed(1)} km</p></div> : <Link href={`/play/${index + 1}`} className="text-sm text-primary">Play</Link>}</div>;
      })}
    </div>
  </>;
}
