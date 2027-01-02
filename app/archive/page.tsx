"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CalendarDays, Trophy } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Container } from "@/components/container";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api";

type ArchiveChallenge = {
  id: number;
  title: string;
  date: string;
  roundCount: number;
};

type ResultSummary = {
  id: number;
  roundsPlayed: number;
  roundCount: number;
  totalScore: number;
};

export default function ArchivePage() {
  const router = useRouter();
  const [challenges, setChallenges] = useState<ArchiveChallenge[]>([]);
  const [results, setResults] = useState<ResultSummary[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [loadingArchive, setLoadingArchive] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(true);
  const [error, setError] = useState("");
  const [guestChallengeId, setGuestChallengeId] = useState<number | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestError, setGuestError] = useState("");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let active = true;
    api<ArchiveChallenge[]>("/api/challenges/archive")
      .then((value) => {
        if (active) setChallenges(value);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load archive");
      })
      .finally(() => {
        if (active) setLoadingArchive(false);
      });

    api("/api/me")
      .then(() => {
        if (!active) return;
        setSignedIn(true);
        return api<ResultSummary[]>("/api/results")
          .then((value) => {
            if (active) setResults(value);
          })
          .catch((cause) => {
            if (active) setError(cause instanceof Error ? cause.message : "Could not load your challenge history");
          });
      })
      .catch(() => {
        if (active) setSignedIn(false);
      })
      .finally(() => {
        if (active) setLoadingProgress(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function play(challenge: ArchiveChallenge) {
    const result = results.find((entry) => entry.id === challenge.id);
    if (result && result.roundsPlayed >= challenge.roundCount) {
      router.push(`/results?challengeId=${challenge.id}`);
      return;
    }
    if (!signedIn) {
      setGuestChallengeId(challenge.id);
      return;
    }
    const nextRound = result ? result.roundsPlayed + 1 : 1;
    router.push(`/play/${nextRound}?challengeId=${challenge.id}`);
  }

  async function startGuest(event: FormEvent) {
    event.preventDefault();
    if (guestChallengeId === null) return;
    setStarting(true);
    setGuestError("");
    try {
      await api("/api/guest/start", {
        method: "POST",
        body: JSON.stringify({ displayName: guestName }),
      });
      router.push(`/play/1?challengeId=${guestChallengeId}`);
    } catch (cause) {
      setGuestError(cause instanceof Error ? cause.message : "Could not start guest play");
    } finally {
      setStarting(false);
    }
  }

  const progressReady = !loadingArchive && !loadingProgress;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <Container className="max-w-4xl py-12 md:py-16">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          9geo · Past challenges
        </p>
        <h1 className="font-display mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
          Challenge archive
        </h1>
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
          Play a previous daily challenge. Each challenge keeps its own saved run and results.
        </p>

        {guestChallengeId !== null && (
          <form
            onSubmit={startGuest}
            className="mt-6 max-w-md rounded-xl border border-border bg-card p-5"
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
              Your archive run will be saved to this guest session.
            </p>
            {guestError && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {guestError}
              </p>
            )}
            <div className="mt-4 flex gap-3">
              <button
                disabled={starting}
                className="h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {starting ? "Starting…" : "Continue as guest"}
              </button>
              <button
                type="button"
                onClick={() => setGuestChallengeId(null)}
                className="h-10 rounded-full border border-border px-5 text-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {error && (
          <p role="alert" className="mt-8 rounded-xl border border-destructive/30 bg-card p-5 text-sm">
            {error}
          </p>
        )}

        <div className="mt-8 space-y-3">
          {challenges.map((challenge) => {
            const result = results.find((entry) => entry.id === challenge.id);
            const completed = Boolean(result && result.roundsPlayed >= challenge.roundCount);
            const label = completed
              ? "View results"
              : result
                ? "Continue challenge"
                : "Play challenge";
            return (
              <Card key={challenge.id}>
                <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-display text-xl">{challenge.title}</p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-4 w-4" />
                        {challenge.date}
                      </span>
                      <span>{challenge.roundCount} rounds</span>
                      {result && (
                        <span className="inline-flex items-center gap-1.5">
                          <Trophy className="h-4 w-4" />
                          {result.totalScore.toLocaleString()} points
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    disabled={!progressReady}
                    onClick={() => play(challenge)}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    {progressReady ? label : "Loading…"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </CardContent>
              </Card>
            );
          })}
          {!loadingArchive && !error && challenges.length === 0 && (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No past challenges are available yet.
              </CardContent>
            </Card>
          )}
        </div>

        <Link href="/daily" className="mt-8 inline-block text-sm text-primary">
          Back to today’s challenge
        </Link>
      </Container>
      <SiteFooter />
    </div>
  );
}
