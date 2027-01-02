"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lightbulb, MapPin, Trophy, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { api } from "@/lib/api";
import { Container } from "@/components/container";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Challenge = {
  id: number;
  title: string;
  date: string;
  roundCount: number;
};
type Leader = { rank: number; displayName: string; score: number };
type ResultSummary = { date:string; roundsPlayed:number };
const stats: {
  Icon: LucideIcon;
  label: string;
  value: (challenge: Challenge | null, leaders: Leader[]) => string;
}[] = [
  {
    Icon: MapPin,
    label: "Rounds",
    value: (challenge) => (challenge ? String(challenge.roundCount) : "—"),
  },
  { Icon: Trophy, label: "Max per round", value: () => "5,000" },
  { Icon: Lightbulb, label: "Per clue", value: () => "-12%" },
  {
    Icon: Users,
    label: "Players",
    value: (_, leaders) => String(leaders.length),
  },
];

export default function DailyPage() {
  const router = useRouter();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestError, setGuestError] = useState("");
  const [starting, setStarting] = useState(false);
  const [completed,setCompleted]=useState(false);
  useEffect(() => {
    api<Challenge>("/api/today")
      .then(current=>{
        setChallenge(current);
        api("/api/me").then(()=>{
          setSignedIn(true);
          api<ResultSummary[]>("/api/results").then(results=>{
            const today=results.find(result=>result.date===current.date);
            if(today && today.roundsPlayed>=current.roundCount) setCompleted(true);
          }).catch(()=>{});
        }).catch(()=>setSignedIn(false));
      })
      .catch((cause) => setError(cause.message));
    api<Leader[]>("/api/leaderboard")
      .then(setLeaders)
      .catch(() => setLeaders([]));
  }, []);
  function startPlay() {
    if (completed) router.push("/results");
    else if (signedIn) router.push("/play/1");
    else setShowGuestForm(true);
  }
  async function startGuest(event: FormEvent) {
    event.preventDefault();
    setStarting(true);
    setGuestError("");
    try {
      await api("/api/guest/start", {
        method: "POST",
        body: JSON.stringify({ displayName: guestName }),
      });
      router.push("/play/1");
    } catch (cause) {
      setGuestError(
        cause instanceof Error ? cause.message : "Could not start guest play",
      );
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <Container className="grid gap-12 py-12 md:grid-cols-[1.1fr_0.9fr] md:py-16">
        <section>
          <p className="inline-flex rounded-full border border-border bg-card px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            {challenge?.date ?? "Daily challenge"}
          </p>
          <h1 className="font-display mt-6 text-4xl font-semibold tracking-tight sm:text-5xl">
            {challenge?.title ?? "Today’s challenge"}
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted-foreground">
            {challenge
              ? `${challenge.roundCount} locations, chosen once for everyone playing today. Study each scene, place your pin, and take the points you earn.`
              : error || "Loading today’s challenge…"}
          </p>{" "}
          <div className="mt-8 flex gap-3">
            {challenge ? (
              <Button
                size="lg"
                className="rounded-full"
                onClick={startPlay}
              >
                {completed ? "View today’s results" : "Play today’s challenge"}
              </Button>
            ) : (
              <Link
                href="/archive"
                className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
              >
                Browse challenge archive
              </Link>
            )}
            <Link
              href="/leaderboard"
              className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-card px-6 text-sm font-semibold"
            >
              Leaderboard
            </Link>
          </div>
          {challenge && (
            <Link
              href="/archive"
              className="mt-4 inline-block text-sm text-muted-foreground hover:text-foreground"
            >
              Browse past challenges
            </Link>
          )}
          {showGuestForm && (
            <form
              onSubmit={startGuest}
              className="mt-4 max-w-md rounded-xl border border-border bg-card p-4"
            >
              <label className="block text-sm font-medium">
                Choose your display name
                <input
                  required
                  minLength={2}
                  maxLength={24}
                  value={guestName}
                  onChange={(event) => setGuestName(event.target.value)}
                  className="mt-2 h-11 w-full rounded-control border border-border bg-background px-3"
                />
              </label>
              <p className="mt-2 text-xs text-muted-foreground">
                Create an account after playing to save your score and appear on
                the leaderboard.
              </p>
              {guestError && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {guestError}
                </p>
              )}
              <button
                disabled={starting}
                className="mt-3 h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
              >
                {starting ? "Starting…" : "Continue as guest"}
              </button>
            </form>
          )}
          <dl className="mt-12 grid grid-cols-2 border-t border-border pt-5 sm:grid-cols-4">
            {stats.map(({ Icon, label, value }) => (
              <div key={label} className="py-3">
                <dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </dt>
                <dd className="font-display mt-2 text-3xl">
                  {value(challenge, leaders)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <Card>
          <CardContent>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl">Today’s top players</h2>
              <Link
                href="/leaderboard"
                className="text-xs text-muted-foreground"
              >
                All
              </Link>
            </div>
            <div className="mt-5 divide-y divide-border">
              {leaders.slice(0, 5).map((row) => (
                <div
                  key={row.rank}
                  className="grid grid-cols-[24px_1fr_auto] py-4 text-sm"
                >
                  <span className="font-mono text-muted-foreground">
                    {row.rank}
                  </span>
                  <span>{row.displayName}</span>
                  <span className="font-mono tabular-nums">
                    {row.score.toLocaleString()}
                  </span>
                </div>
              ))}
              {!leaders.length && (
                <p className="py-5 text-sm text-muted-foreground">
                  No scores posted yet.
                </p>
              )}
            </div>
            <p className="mt-4 bg-secondary/70 p-4 text-xs leading-5 text-muted-foreground">
              Points fall off with distance from the true spot. Revealing a clue
              costs a slice of the round’s maximum.
            </p>
          </CardContent>
        </Card>
      </Container>
      <SiteFooter />
    </div>
  );
}
