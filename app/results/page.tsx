"use client";

import Link from "next/link";
import { Trophy } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { mockLocations } from "@/mock/game";

export default function ResultsPage() {
  const rounds=[
    {score:4712,distance:"18.4 km",clues:0},
    {score:3890,distance:"42.1 km",clues:1},
    {score:null,distance:null,clues:0},
  ];
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">2026-12-21 · daily challenge</p>
        <section className="mt-6 grid gap-6 rounded-[14px] border border-border bg-card p-6 sm:grid-cols-[1fr_auto]">
          <div><p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Total score</p><p className="font-display mt-2 text-5xl">8,602</p><p className="mt-2 text-xs text-muted-foreground">of 25,000 possible</p></div>
          <div className="grid grid-cols-2 gap-8"><div><p className="text-xs text-muted-foreground">Rank</p><p className="mt-2 flex items-center gap-2 font-mono"><Trophy className="h-4 w-4 text-accent"/>#4</p></div><div><p className="text-xs text-muted-foreground">Total miss</p><p className="mt-2 font-mono">182.6 km</p></div></div>
        </section>
        <div className="mt-5 flex items-center justify-between rounded-[8px] bg-accent/10 px-4 py-3 text-sm"><span>You have 2 rounds left in this challenge.</span><Link href="/play/3" className="h-9 rounded-full border border-accent px-4 leading-9">Continue</Link></div>
        <h2 className="font-display mt-10 text-2xl">Round by round</h2>
        <div className="mt-4 divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-card">
          {mockLocations.slice(0,5).map((location,index)=>(
            <div key={location.name} className="grid grid-cols-[36px_1fr_auto] items-center gap-3 px-5 py-4">
              <span className="font-mono text-sm">{index+1}</span>
              <div>{rounds[index]?.score!==undefined&&rounds[index]?.score!==null?<><p className="font-medium">{location.name}</p><p className="text-xs text-muted-foreground">{location.region}, {location.country} · {rounds[index]?.clues ?? 0} clues</p></>:<><p className="font-medium text-muted-foreground">Not played yet</p></>}</div>
              {rounds[index]?.score?<div className="text-right"><p className="font-mono tabular-nums">{rounds[index]?.score}</p><p className="font-mono text-xs text-muted-foreground">{rounds[index]?.distance}</p></div>:<Link href={`/play/${index+1}`} className="text-sm text-primary">Play</Link>}
            </div>
          ))}
        </div>
        <div className="mt-8 flex gap-3"><Link href="/leaderboard" className="h-11 rounded-full border border-input px-5 leading-[44px] text-sm">See the leaderboard</Link><Link href="/" className="h-11 rounded-full px-5 leading-[44px] text-sm">Back home</Link></div>
      </main>
    </div>
  );
}
