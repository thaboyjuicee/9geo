"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

type Leader={rank:number;displayName:string;score:number};

export default function Home() {
  const [leaders,setLeaders]=useState<Leader[]>([]);
  useEffect(()=>{
    fetch(`${API_URL}/api/leaderboard`).then(r=>r.ok?r.json():[]).then(setLeaders).catch(()=>setLeaders([]));
  },[]);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 py-16 lg:grid-cols-[1fr_520px] lg:py-24">
          <div>
            <p className="rounded-full border border-border bg-card px-3 py-1 text-[11px] text-muted-text inline-flex">Daily challenge · Nigeria</p>
            <h1 className="font-display mt-6 max-w-xl text-6xl leading-[0.95] md:text-7xl">Look closer.<br/>Guess where.</h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-muted-text">Five photographs from five real places. Study the details, place your pin on the map, and see how close you land. Same locations for everyone, every day.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/daily" className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">Play today's challenge →</Link>
              <Link href="/leaderboard" className="rounded-[8px] border border-border bg-card px-6 py-3 text-sm font-semibold">See the leaderboard</Link>
            </div>
            <p className="mt-5 text-xs text-muted-text">5 rounds · about 4 minutes · free to play</p>
          </div>
          <div className="relative h-[360px] overflow-hidden rounded-card border border-border bg-card shadow-soft">
            <div className="absolute inset-0 dot-grid opacity-70" />
            <div className="absolute left-10 top-24 h-px w-[360px] -rotate-[18deg] border-t border-dashed border-accent" />
            <span className="absolute left-[82px] top-[118px] h-5 w-5 rounded-full border-4 border-card bg-primary shadow-soft" />
            <span className="absolute right-[92px] top-[58px] h-5 w-5 rounded-full border-4 border-card bg-accent shadow-soft" />
            <div className="absolute bottom-5 left-5 rounded-[8px] bg-card p-3 shadow-soft"><p className="text-[10px] text-muted-text">Distance</p><p className="mono text-sm">18.4 km</p></div>
            <div className="absolute bottom-5 right-5 rounded-[8px] bg-card p-3 shadow-soft"><p className="text-[10px] text-muted-text">Round score</p><p className="mono text-sm">4,712</p></div>
          </div>
        </section>

        <section className="border-y border-border">
          <div className="mx-auto grid max-w-[1120px] grid-cols-2 px-5 py-8 md:grid-cols-4">
            {[["5","Rounds today"],["6","Places in rotation"],["128","Played today"],["5,000","Max per round"]].map(([v,l])=>(
              <div key={l} className="border-l border-border px-5 first:border-l-0"><p className="font-display text-3xl">{v}</p><p className="mt-1 text-xs text-muted-text">{l}</p></div>
            ))}
          </div>
        </section>

        <section id="how" className="mx-auto max-w-[1120px] px-5 py-20">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted-text">How it works</p>
          <h2 className="font-display mt-3 text-4xl">Three moves, no instructions needed</h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {[["01","Read the scene","A photograph from somewhere real. Shopfronts, road markings, rooflines, the shape of the hills."],["02","Drop your pin","Zoom, pan, and place your guess on the map. Move it as many times as you like before you commit."],["03","Score the distance","Points fall off with distance from the true spot. Each round is scored the same way."]].map(([n,title,copy])=>(
              <article key={n} className="border-t border-border pt-5"><p className="mono text-xs text-muted-text">{n}</p><h3 className="font-display mt-3 text-2xl">{title}</h3><p className="mt-3 text-sm leading-6 text-muted-text">{copy}</p></article>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto grid max-w-[1120px] gap-12 px-5 py-20 md:grid-cols-[1fr_520px]">
            <div><p className="text-[11px] uppercase tracking-[0.12em] text-muted-text">Scoring</p><h2 className="font-display mt-3 text-4xl">Precision beats speed</h2><p className="mt-5 max-w-lg text-sm leading-7 text-muted-text">Each round is worth up to 5,000 points. Points decay with distance from the true location. Reveal clues only if you need them.</p></div>
            <div className="grid grid-cols-2 gap-3">
              {[["0 km","Same spot"],["15 km","Same city"],["150 km","Same state"],["800 km","Wrong region"]].map(([v,l])=><div key={v} className="rounded-card border border-border p-5"><p className="mono text-sm">{v}</p><p className="mt-2 text-sm text-muted-text">{l}</p></div>)}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-[1120px] gap-10 px-5 py-20 md:grid-cols-[1fr_520px]">
          <div><p className="text-[11px] uppercase tracking-[0.12em] text-muted-text">Today</p><h2 className="font-display mt-3 text-4xl">Leaderboard</h2><p className="mt-4 text-sm text-muted-text">Everyone plays the same five locations. Sign in and your score lands here.</p></div>
          <div className="divide-y divide-border border-y border-border">
            {leaders.slice(0,5).map(l=><div key={l.rank} className="grid grid-cols-[32px_1fr_auto] py-4 text-sm"><span className="text-muted-text">{l.rank}</span><span>{l.displayName}</span><span className="mono">{l.score.toLocaleString()}</span></div>)}
            {!leaders.length && <p className="py-8 text-sm text-muted-text">No scores yet today.</p>}
          </div>
        </section>
      </main>
    </div>
  );
}
