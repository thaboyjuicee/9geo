"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { api } from "@/lib/api";
import { Container } from "@/components/container";
import { Card } from "@/components/ui/card";

type Leader = { rank: number; displayName: string; score: number };
type Challenge = { roundCount: number };

export default function Home() {
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  useEffect(() => {
    api<Leader[]>("/api/leaderboard")
      .then(setLeaders)
      .catch(() => setLeaders([]));
    api<Challenge>("/api/today")
      .then(setChallenge)
      .catch(() => setChallenge(null));
  }, []);
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-[1fr_520px] lg:py-24">
          <div>
            <p className="rounded-full border border-border bg-card px-3 py-1 text-[11px] text-muted-text inline-flex">
              Daily challenge · Nigeria
            </p>
            <h1 className="font-display mt-6 max-w-xl text-6xl leading-[0.95] md:text-7xl">
              Look closer.
              <br />
              Guess where.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-muted-text">
              Study real-world photographs, place a pin on the map, and see how
              close you land. Everyone receives the same daily challenge.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/daily"
                className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
              >
                Play today&apos;s challenge →
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-card px-6 text-sm font-semibold"
              >
                See the leaderboard
              </Link>
            </div>
            {challenge && (
              <p className="mt-5 font-mono text-xs uppercase tracking-[0.16em] text-muted-text">
                {challenge.roundCount} rounds today
              </p>
            )}
          </div>
          <div className="relative">
            <div
              className="absolute -inset-3 rounded-[2rem] bg-primary/5"
              aria-hidden="true"
            />
            <Card className="relative overflow-hidden rounded-[1.6rem] shadow-[0_24px_60px_-32px_hsl(197_39%_11%/0.35)]">
              <svg
                viewBox="0 0 520 430"
                className="block h-auto w-full"
                role="img"
                aria-label="Map with two pins and a distance line"
              >
                <defs>
                  <pattern
                    id="hero-grid"
                    width="26"
                    height="26"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 26 0 L 0 0 0 26"
                      fill="none"
                      stroke="hsl(197 39% 11% / 0.07)"
                      strokeWidth="1"
                    />
                  </pattern>
                  <linearGradient id="hero-fade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(174 63% 23% / 0.10)" />
                    <stop offset="100%" stopColor="hsl(174 63% 23% / 0.02)" />
                  </linearGradient>
                </defs>
                <rect width="520" height="430" fill="hsl(40 33% 98%)" />
                <rect width="520" height="430" fill="url(#hero-grid)" />
                <path
                  d="M-20 300 C 60 268 92 318 150 300 C 210 282 236 232 300 240 C 356 247 372 300 440 292 C 486 287 512 258 545 264"
                  fill="none"
                  stroke="hsl(197 39% 11% / 0.16)"
                  strokeWidth="1.4"
                />
                <path
                  d="M-20 300 C 60 268 92 318 150 300 C 210 282 236 232 300 240 C 356 247 372 300 440 292 C 486 287 512 258 545 264 L 545 460 L -20 460 Z"
                  fill="url(#hero-fade)"
                />
                <path
                  d="M120 -20 C 150 60 108 96 140 150 C 172 204 132 240 150 300"
                  fill="none"
                  stroke="hsl(197 39% 11% / 0.10)"
                  strokeWidth="1.2"
                  strokeDasharray="5 6"
                />
                <path
                  d="M168 246 C 224 168 296 154 352 178"
                  fill="none"
                  stroke="hsl(26 88% 56%)"
                  strokeWidth="2"
                  strokeDasharray="6 7"
                  strokeLinecap="round"
                />
                <g transform="translate(168 246)">
                  <circle r="18" fill="hsl(26 88% 56% / 0.16)" />
                  <circle
                    r="7.5"
                    fill="hsl(26 88% 56%)"
                    stroke="hsl(40 33% 98%)"
                    strokeWidth="3"
                  />
                </g>
                <g transform="translate(352 178)">
                  <circle r="22" fill="hsl(174 63% 23% / 0.14)" />
                  <path
                    d="M0 -14 C -7.2 -14 -13 -8.2 -13 -1 C -13 8.4 0 20 0 20 C 0 20 13 8.4 13 -1 C 13 -8.2 7.2 -14 0 -14 Z"
                    fill="hsl(174 63% 23%)"
                  />
                  <circle cy="-1" r="4.4" fill="hsl(40 33% 98%)" />
                </g>
              </svg>
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-background/90 px-4 py-3 backdrop-blur">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                    Distance
                  </p>
                  <p className="font-mono text-lg leading-tight">—</p>
                </div>
                <div className="h-8 w-px bg-border" aria-hidden="true" />
                <div className="text-right">
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                    Round score
                  </p>
                  <p className="font-mono text-lg leading-tight text-primary">
                    —
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </Container>

        <section className="border-y border-border">
          <div className="mx-auto grid max-w-[1120px] grid-cols-2 px-5 py-8 md:grid-cols-3">
            {[
              [(challenge?.roundCount ?? "—").toString(), "Rounds today"],
              [leaders.length.toString(), "Today's leaderboard entries"],
              ["5,000", "Max per round"],
            ].map(([v, l]) => (
              <div
                key={l}
                className="border-l border-border px-5 first:border-l-0"
              >
                <p className="font-display text-3xl">{v}</p>
                <p className="mt-1 text-xs text-muted-text">{l}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="mx-auto max-w-[1120px] px-5 py-20">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted-text">
            How it works
          </p>
          <h2 className="font-display mt-3 text-4xl">
            Three moves, no instructions needed
          </h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              [
                "01",
                "Read the scene",
                "A photograph from somewhere real. Shopfronts, road markings, rooflines, the shape of the hills.",
              ],
              [
                "02",
                "Drop your pin",
                "Zoom, pan, and place your guess on the map. Move it as many times as you like before you commit.",
              ],
              [
                "03",
                "Score the distance",
                "Points fall off with distance from the true spot. Each round is scored the same way.",
              ],
            ].map(([n, title, copy]) => (
              <article key={n} className="border-t border-border pt-5">
                <p className="mono text-xs text-muted-text">{n}</p>
                <h3 className="font-display mt-3 text-2xl">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-muted-text">{copy}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto grid max-w-[1120px] gap-12 px-5 py-20 md:grid-cols-[1fr_520px]">
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-muted-text">
                Scoring
              </p>
              <h2 className="font-display mt-3 text-4xl">
                Precision beats speed
              </h2>
              <p className="mt-5 max-w-lg text-sm leading-7 text-muted-text">
                Each round is worth up to 5,000 points. Points decay with
                distance from the true location. Reveal clues only if you need
                them.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ["0 km", "Same spot"],
                ["15 km", "Same city"],
                ["150 km", "Same state"],
                ["800 km", "Wrong region"],
              ].map(([v, l]) => (
                <div key={v} className="rounded-card border border-border p-5">
                  <p className="mono text-sm">{v}</p>
                  <p className="mt-2 text-sm text-muted-text">{l}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-[1120px] gap-10 px-5 py-20 md:grid-cols-[1fr_520px]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted-text">
              Today
            </p>
            <h2 className="font-display mt-3 text-4xl">Leaderboard</h2>
            <p className="mt-4 text-sm text-muted-text">
              Everyone plays the same five locations. Sign in and your score
              lands here.
            </p>
          </div>
          <div className="divide-y divide-border border-y border-border">
            {leaders.slice(0, 5).map((l) => (
              <div
                key={l.rank}
                className="grid grid-cols-[32px_1fr_auto] py-4 text-sm"
              >
                <span className="text-muted-text">{l.rank}</span>
                <span>{l.displayName}</span>
                <span className="mono">{l.score.toLocaleString()}</span>
              </div>
            ))}
            {!leaders.length && (
              <p className="py-8 text-sm text-muted-text">
                No scores yet today.
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
