"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Trophy } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { api } from "@/lib/api";

type RoundResult = {
  round: number;
  name: string;
  region: string;
  country: string;
  played: boolean;
  guess?: { latitude: number; longitude: number };
  answer?: { latitude: number; longitude: number; name: string };
  distanceKm?: number;
  baseScore?: number;
  score?: number;
  cluesRevealed?: number;
};
type Result = {
  id: number;
  date: string;
  title: string;
  roundCount: number;
  totalScore: number;
  totalDistanceKm: number;
  roundsPlayed: number;
  rounds?: RoundResult[];
};
type Challenge = { roundCount: number; date: string };
type Distribution = {
 available:boolean;
 minimumSample:number;
 sampleSize:number;
 maximumScore:number;
 playerScore?:number;
 percentile?:number;
 scores?:number[];
};

function ScoreDistribution({ distribution }: { distribution: Distribution }) {
 if (!distribution.available) {
  return <div className="mt-4 rounded-[14px] border border-border bg-card p-5"><p className="font-medium">Not enough results yet</p><p className="mt-1 text-sm text-muted-foreground">{distribution.sampleSize} of {distribution.minimumSample} completed players are available for a comparison.</p></div>;
 }
 const scores=distribution.scores ?? [];
 const maximum=distribution.maximumScore || 1;
 const bins=12;
 const counts=new Array(bins).fill(0);
 scores.forEach(score=>{const index=Math.min(bins-1,Math.floor(score/maximum*bins));counts[index]++});
 const maxCount=Math.max(...counts,1);
 const playerScore=distribution.playerScore ?? 0;
 const playerIndex=Math.min(bins-1,Math.floor(playerScore/maximum*bins));
 return <div className="mt-4 rounded-[14px] border border-border bg-card p-5">
  <div className="flex items-end justify-between gap-4"><div><p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Today&apos;s score distribution</p><p className="mt-2 font-mono text-sm">{distribution.playerScore?.toLocaleString()} points</p></div><p className="text-right font-display text-3xl">{distribution.percentile}%<span className="mt-1 block font-mono text-[10px] text-muted-foreground">Better than players</span></p></div>
  <div className="mt-5 flex h-28 items-end gap-1" role="img" aria-label={`Score distribution based on ${distribution.sampleSize} completed players`}>
   {counts.map((count,index)=><div key={index} className="relative flex-1" title={`${count} players`}><div className={`w-full rounded-t-sm ${index===playerIndex?"bg-accent":"bg-primary/35"}`} style={{height:`${Math.max(3,count/maxCount*100)}%`}} /></div>)}
  </div>
  <div className="mt-2 flex justify-between font-mono text-[10px] text-muted-foreground"><span>0</span><span>{maximum.toLocaleString()}</span></div>
  <p className="mt-3 text-xs text-muted-foreground">Based on {distribution.sampleSize} completed players. Tied scores are included in the player pool.</p>
 </div>;
}

function ResultsContent() {
  const searchParams = useSearchParams();
  const rawChallengeId = searchParams.get("challengeId");
  const selectedChallengeId =
    rawChallengeId === null
      ? null
      : /^\d+$/.test(rawChallengeId)
        ? Number(rawChallengeId)
        : -1;
  const [results, setResults] = useState<Result[]>([]);
  const [roundCount, setRoundCount] = useState(5);
  const [challengeDate, setChallengeDate] = useState("");
  const [error, setError] = useState("");
  const [isGuest, setIsGuest] = useState(false);
  const [distribution,setDistribution]=useState<Distribution|null>(null);
  useEffect(() => {
    api<{ isGuest: boolean }>("/api/me")
      .then((u) => setIsGuest(u.isGuest))
      .catch(() => {});
    api<Result[]>("/api/results")
      .then(setResults)
      .catch((e) => setError(e.message));
    api<Challenge>("/api/today")
      .then((c) => {
        setRoundCount(c.roundCount);
        setChallengeDate(c.date);
      })
      .catch(() => {});
    api<Distribution>("/api/results/distribution").then(setDistribution).catch(()=>setDistribution(null));
  }, []);
  const today = results.find((r) => r.date === challengeDate);
  const selectedChallenge =
    selectedChallengeId === null
      ? today
      : results.find((result) => result.id === selectedChallengeId);
  const viewingArchive = selectedChallengeId !== null;
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          {selectedChallenge?.date ?? "Your daily challenges"}
        </p>
        <h1 className="font-display mt-3 text-5xl tracking-tight">
          Your results
        </h1>
        {isGuest && (
          <section className="mt-5 rounded-xl border border-primary/20 bg-primary/5 p-5">
            <p className="font-medium">Save your score and keep your history</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create an account to claim your guest results and join the
              leaderboard.
            </p>
            <Link
              href="/auth?mode=register"
              className="mt-4 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              Create account
            </Link>
          </section>
        )}
        {error ? (
          <p className="mt-8 rounded-xl border border-border bg-card p-5 text-sm">
            {error}.{" "}
            <Link className="text-primary" href="/auth">
              Sign in
            </Link>
          </p>
        ) : (
          <>
            <section className="mt-6 grid gap-6 rounded-[14px] border border-border bg-card p-6 sm:grid-cols-[1fr_auto]">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  {viewingArchive
                    ? selectedChallenge?.title ?? "Archived challenge score"
                    : "Today’s score"}
                </p>
                <p className="font-display mt-2 text-5xl">
                  {(selectedChallenge?.totalScore ?? 0).toLocaleString()}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  of {((selectedChallenge?.roundCount ?? roundCount) * 5000).toLocaleString()} possible
                </p>
              </div>
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <p className="text-xs text-muted-foreground">Rounds played</p>
                  <p className="mt-2 font-mono">
                    {selectedChallenge?.roundsPlayed ?? 0}/{selectedChallenge?.roundCount ?? roundCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total miss</p>
                  <p className="mt-2 font-mono">
                    {(selectedChallenge?.totalDistanceKm ?? 0).toFixed(1)} km
                  </p>
                </div>
              </div>
            </section>
            {selectedChallenge &&
              selectedChallenge.roundsPlayed < selectedChallenge.roundCount && (
              <div className="mt-5 flex items-center justify-between gap-3 rounded-lg bg-accent/10 px-4 py-3 text-sm">
                <span>
                  {selectedChallenge.roundCount - selectedChallenge.roundsPlayed} rounds left in this
                  challenge.
                </span>
                <Link
                  href={`/play/${selectedChallenge.roundsPlayed + 1}${
                    viewingArchive ? `?challengeId=${selectedChallenge.id}` : ""
                  }`}
                  className="h-9 shrink-0 rounded-full border border-accent px-4 leading-9"
                >
                  Continue
                </Link>
              </div>
            )}
            {!viewingArchive && !isGuest && distribution && <><h2 className="font-display mt-10 text-2xl">Performance</h2><ScoreDistribution distribution={distribution} /></>}
            <h2 className="font-display mt-10 text-2xl">Round by round</h2>
            {selectedChallenge?.rounds?.length ? (
              <div className="mt-4 divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-card">
                {selectedChallenge.rounds.map((round) => (
                  <div
                    key={round.round}
                    className="grid gap-3 px-5 py-4 sm:grid-cols-[44px_1fr_auto]"
                  >
                    <span className="font-mono text-sm text-muted-foreground">
                      {round.round}
                    </span>
                    <div>
                      {round.played ? (
                        <>
                          <p className="font-medium">{round.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {round.region}
                            {round.region && ", "}
                            {round.country}
                            {typeof round.cluesRevealed === "number"
                              ? ` · ${round.cluesRevealed} clues`
                              : ""}
                          </p>
                          {round.guess && round.answer && (
                            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                              Guess {round.guess.latitude.toFixed(3)},{" "}
                              {round.guess.longitude.toFixed(3)} · Correct{" "}
                              {round.answer.latitude.toFixed(3)},{" "}
                              {round.answer.longitude.toFixed(3)}
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          <p className="font-medium text-muted-foreground">
                            Not played yet
                          </p>
                          <Link
                            href={`/play/${round.round}${
                              viewingArchive
                                ? `?challengeId=${selectedChallenge.id}`
                                : ""
                            }`}
                            className="mt-1 inline-block text-sm text-primary"
                          >
                            Play round
                          </Link>
                        </>
                      )}
                    </div>
                    {round.played && (
                      <div className="text-left sm:text-right">
                        <p className="font-mono tabular-nums">
                          {(round.score ?? 0).toLocaleString()}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {(round.distanceKm ?? 0).toFixed(1)} km
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-[14px] border border-border bg-card p-5 text-sm text-muted-foreground">
                Round details are not available.
              </p>
            )}
            <h2 className="font-display mt-10 text-2xl">Challenge history</h2>
            <div className="mt-4 divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-card">
              {results.map((r) => (
                <div
                  key={r.id}
                  className="grid grid-cols-[1fr_auto] items-center px-5 py-4"
                >
                  <div>
                    <p className="font-medium">{r.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.date} · {r.roundsPlayed} rounds
                    </p>
                  </div>
                  <div className="flex items-center gap-2 font-mono">
                    <Trophy className="h-4 w-4 text-accent" />
                    {r.totalScore.toLocaleString()}
                  </div>
                </div>
              ))}
              {!results.length && (
                <p className="p-5 text-sm text-muted-foreground">
                  No rounds played yet. Start a challenge to see your results.
                </p>
              )}
            </div>
          </>
        )}
        <div className="mt-8 flex gap-3">
          <Link
            href="/leaderboard"
            className="h-11 rounded-full border border-input px-5 leading-[44px] text-sm"
          >
            Leaderboard
          </Link>
          <Link
            href="/daily"
            className="h-11 rounded-full px-5 leading-[44px] text-sm"
          >
            Back to today
          </Link>
          <Link
            href="/archive"
            className="h-11 rounded-full px-5 leading-[44px] text-sm"
          >
            Challenge archive
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center text-sm text-muted-foreground">
          Loading results…
        </main>
      }
    >
      <ResultsContent />
    </Suspense>
  );
}
