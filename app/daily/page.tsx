"use client";

import Link from "next/link";
import { MapPin, Trophy, Lightbulb, Users } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function DailyPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl gap-12 px-5 py-12 md:grid-cols-[1.1fr_0.9fr] md:py-16">
        <section>
          <p className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground"><span className="mr-2 h-1.5 w-1.5 rounded-full bg-accent" />2026-12-21</p>
          <h1 className="font-display mt-6 text-4xl font-semibold tracking-tight sm:text-5xl">Today's challenge</h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted-foreground">5 locations, chosen once for everyone playing today. Study each scene, place your pin, and take the points you earn.</p>
          <div className="mt-8 flex gap-3">
            <Link href="/play/1" className="h-12 rounded-full bg-primary px-6 leading-[48px] text-sm font-semibold text-primary-foreground">Play today's challenge</Link>
            <Link href="/leaderboard" className="h-12 rounded-full border border-input px-6 leading-[48px] text-sm font-semibold">Leaderboard</Link>
          </div>
          <dl className="mt-12 grid grid-cols-2 border-t border-border pt-5 sm:grid-cols-4">
            {[
              [MapPin,"Rounds","5"],[Trophy,"Max per round","5,000"],[Lightbulb,"Per clue","-12%"],[Users,"Played today","128"],
            ].map(([Icon,label,value]:any)=>(
              <div key={label as string} className="py-3"><dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground"><Icon className="h-3.5 w-3.5"/>{label as string}</dt><dd className="font-display mt-2 text-3xl">{value as string}</dd></div>
            ))}
          </dl>
        </section>
        <aside className="h-fit rounded-[14px] border border-border bg-card p-6 shadow-[0_1px_2px_rgba(15,27,32,.06)]">
          <div className="flex items-center justify-between"><h2 className="font-display text-xl">Today's top players</h2><Link href="/leaderboard" className="text-xs text-muted-foreground">All</Link></div>
          <div className="mt-5 divide-y divide-border">
            {[["1","Ada O.","21480"],["2","Tunde A.","20115"]].map(r=><div key={r[0]} className="grid grid-cols-[24px_1fr_auto] py-4 text-sm"><span className="font-mono text-muted-foreground">{r[0]}</span><span>{r[1]}</span><span className="font-mono tabular-nums">{r[2]}</span></div>)}
          </div>
          <p className="mt-4 bg-secondary/70 p-4 text-xs leading-5 text-muted-foreground">Points fall off with distance from the true spot. Revealing a clue costs a slice of the round's maximum, so decide before you peek.</p>
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}
