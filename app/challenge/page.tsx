"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { Marker, StyleSpecification } from "maplibre-gl";

type Challenge = {
  id: number;
  title: string;
  roundCount: number;
};

type Round = {
  roundId: number;
  round: number;
  image: {
    type: string;
    source: string;
    attribution: string;
    provider: string;
  };
  clues: Array<{ level: number; label: string }>;
};

type Result = {
  distanceKm: number;
  score: number;
  cluePenalty: number;
  answer: { latitude: number; longitude: number; name: string };
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

function mapStyle(): StyleSpecification {
  const tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL;
  if (!tileUrl) {
    return { version: 8, sources: {}, layers: [] };
  }
  return {
    version: 8,
    sources: {
      tiles: { type: "raster", tiles: [tileUrl], tileSize: 256 },
    },
    layers: [{ id: "tiles", type: "raster", source: "tiles" }],
  };
}

export default function ChallengePage() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const guessMarker = useRef<Marker | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [round, setRound] = useState<Round | null>(null);
  const [guess, setGuess] = useState<{ latitude: number; longitude: number } | null>(null);
  const [selectedClues, setSelectedClues] = useState<number[]>([]);
  const [revealedClues, setRevealedClues] = useState<Record<number, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [cluesOpen, setCluesOpen] = useState(false);
  const [roundNumber, setRoundNumber] = useState(1);

  useEffect(() => {
    async function load() {
      try {
        await fetch(`${API_URL}/api/auth/register`, {
          method:"POST",
          credentials:"include",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({email:`guest-${Date.now()}@9geo.local`,password:"9geo-demo",displayName:"Guest player"}),
        });
        const challengeResponse = await fetch(`${API_URL}/api/today`, { credentials:"include" });
        if (!challengeResponse.ok) throw new Error("Could not load today's challenge");
        const loadedChallenge = (await challengeResponse.json()) as Challenge;
        setChallenge(loadedChallenge);

        const roundResponse = await fetch(`${API_URL}/api/rounds/${roundNumber}`, { credentials:"include" });
        if (!roundResponse.ok) throw new Error("Could not load round");
        setRound((await roundResponse.json()) as Round);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Could not load challenge");
      }
    }
    void load();
  }, [roundNumber]);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;
    const instance = new maplibregl.Map({
      container: mapContainer.current,
      style: mapStyle(),
      center: [8.6753, 9.082],
      zoom: 5,
    });
    instance.on("click", (event) => {
      if (result) return;
      const coordinates = { latitude: event.lngLat.lat, longitude: event.lngLat.lng };
      setGuess(coordinates);
      guessMarker.current?.remove();
      guessMarker.current = new maplibregl.Marker({ color: "var(--foreground)" })
        .setLngLat([coordinates.longitude, coordinates.latitude])
        .addTo(instance);
    });
    map.current = instance;
    return () => {
      instance.remove();
      map.current = null;
    };
  }, [result]);

  async function revealClue(level: number) {
    if (!round || revealedClues[level]) return;
    const response = await fetch(`${API_URL}/api/rounds/${round.round}/clues/${level}/reveal`, { method:"POST", credentials:"include" });
    if (!response.ok) throw new Error("Could not reveal clue");
    const clue = (await response.json()) as { text: string };
    setRevealedClues((current) => ({ ...current, [level]: clue.text }));
    setSelectedClues((current) => (current.includes(level) ? current : [...current, level]));
  }

  async function submitGuess() {
    if (!round || !guess) {
      setError("Place a guess on the map first.");
      return;
    }
    setError("");
    const response = await fetch(`${API_URL}/api/rounds/${round.round}/guess`, {
      method: "POST",
      credentials:"include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ latitude: guess.latitude, longitude: guess.longitude }),
    });
    const body = (await response.json()) as Result & { error?: string };
    if (!response.ok) {
      setError(body.error ?? "Could not submit guess");
      return;
    }
    setResult(body);
  }

  useEffect(() => {
    if (!result || !map.current) return;
    guessMarker.current?.remove();
    new maplibregl.Marker({ color: "var(--foreground)" })
      .setLngLat([guess!.longitude, guess!.latitude])
      .setPopup(new maplibregl.Popup().setText("Your guess"))
      .addTo(map.current);
    new maplibregl.Marker({ color: "var(--accent)" })
      .setLngLat([result.answer.longitude, result.answer.latitude])
      .setPopup(new maplibregl.Popup().setText(result.answer.name))
      .addTo(map.current);
  }, [result, guess]);

  return (
    <main className="min-h-[100dvh] overflow-hidden bg-gameplay-surface text-gameplay-foreground">
      <header className="grid h-12 grid-cols-[1fr_auto_1fr] items-center border-b border-white/10 px-4">
        <a href="/" className="font-display text-lg">9geo</a>
        <p className="mono text-xs">Round {roundNumber} of {challenge?.roundCount ?? 5}</p>
        <p className="mono justify-self-end text-xs">Score {result?.score ?? 0}</p>
      </header>
      <div className="grid h-[calc(100dvh-48px)] gap-3 p-3 lg:grid-cols-[3fr_2fr] lg:gap-0 lg:p-0">
        <section className="relative min-h-[46vh] overflow-hidden rounded-[12px] lg:h-full lg:min-h-0 lg:rounded-none">
          {round ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="h-full w-full object-cover" src={round.image.source} alt="Location to identify" />
              <span className="absolute left-3 top-3 rounded-full bg-gameplay-surface/85 px-3 py-1 text-[10px] uppercase tracking-[0.08em]">
                Demo imagery
              </span>
              <p className="absolute bottom-3 right-3 text-[10px] text-gameplay-foreground/70">{round.image.attribution}</p>
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-gameplay-foreground/60">Loading location…</div>
          )}
        </section>
        <section className="relative flex min-h-[360px] flex-col lg:min-h-0">
          <div ref={mapContainer} className="min-h-[280px] flex-1 lg:min-h-0" />
          <p className="mono border-t border-white/10 px-4 py-2 text-[11px] text-gameplay-foreground/70">
            {guess ? `${guess.latitude.toFixed(4)}, ${guess.longitude.toFixed(4)}` : "Place a pin on the map"}
          </p>
          <div className="grid h-16 grid-cols-1 items-center border-t border-white/10 px-3">
            <button
              className="h-11 w-full rounded-control bg-primary text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!guess || Boolean(result)}
              onClick={() => void submitGuess()}
            >
              Lock in guess
            </button>
          </div>
          {round && (
            <div className="absolute bottom-20 left-4 z-10 w-[min(336px,calc(100%-32px))]">
              {cluesOpen && (
                <div className="mb-2 rounded-card border border-border bg-card p-4 text-foreground shadow-soft">
                  <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em]">Clues</p>
                  {round.clues.map((clue) => (
                    <div key={clue.level} className="border-t border-border py-3 first:border-t-0">
                      <button
                        className="flex w-full items-center justify-between gap-3 text-left"
                          onClick={() => void revealClue(clue.level)}
                        disabled={Boolean(result)}
                      >
                          <span className="text-sm">{revealedClues[clue.level] ?? clue.label}</span>
                          <span className="mono rounded-full bg-accent/15 px-2 py-1 text-[10px] text-accent">-12%</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button
                className="h-11 w-full rounded-control border border-border bg-card px-4 text-left text-sm font-semibold text-foreground"
                onClick={() => setCluesOpen((open) => !open)}
              >
                {cluesOpen ? "Close clues" : "Clues"} · {selectedClues.length ? "Penalty active" : "No penalty"}
              </button>
            </div>
          )}
          {result && (
            <div className="absolute inset-x-3 bottom-20 z-20 rounded-card border border-border bg-card p-5 text-foreground shadow-soft">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-text">{result.answer.name}</p>
              <p className="mono mt-2 text-4xl">{result.score}</p>
              <p className="mono mt-1 text-sm text-muted-text">{result.distanceKm.toFixed(1)} km away</p>
              {roundNumber < (challenge?.roundCount ?? 5) && (
                <button
                  className="mt-4 h-11 w-full rounded-control bg-primary text-sm font-semibold text-primary-foreground"
                  onClick={() => {
                    setResult(null);
                    setGuess(null);
                    setRevealedClues({});
                    setSelectedClues([]);
                    setRoundNumber((current) => current + 1);
                  }}
                >
                  Next round
                </button>
              )}
            </div>
          )}
          {error && <p className="absolute bottom-16 left-4 text-sm text-destructive">{error}</p>}
        </section>
      </div>
    </main>
  );
}
