"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import { setWorkerUrl } from "maplibre-gl";
import type { StyleSpecification } from "maplibre-gl";
import { api } from "@/lib/api";

type Point = { latitude: number; longitude: number };
type Clue = { level: number; label: string; text?: string };
type Round = {
  round: number;
  roundCount: number;
  name: string;
  country: string;
  region: string;
  city: string;
  image: { url: string; attribution: string; license: string };
  clues: Clue[];
  cluePenaltyPct?: number;
  maxCluePenaltyPct?: number;
  submitted?: boolean;
  distanceKm?: number;
  baseScore?: number;
  score?: number;
  cluesRevealed?: number;
  guess?: Point;
  answer?: Point & { name: string };
};
setWorkerUrl("/maplibre-gl-worker.mjs");

const rasterFallbackStyle: StyleSpecification = {
  version: 8,
  sources: {
    fallback: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "fallback", type: "raster", source: "fallback" }],
};

export default function PlayRoundPage({
  roundNumber,
  challengeId,
}: {
  roundNumber: number;
  challengeId?: string;
}) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const guessMarker = useRef<maplibregl.Marker | null>(null);
  const answerMarker = useRef<maplibregl.Marker | null>(null);
  const submittedRef = useRef(false);
  const [round, setRound] = useState<Round | null>(null);
  const [guess, setGuess] = useState<Point | null>(null);
  const [revealed, setRevealed] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [cluesOpen, setCluesOpen] = useState(false);
  const [error, setError] = useState("");
  const [mapError, setMapError] = useState("");
  const [mapLoading, setMapLoading] = useState(true);
  const [mapAttempt, setMapAttempt] = useState(0);
  const [imageLoading, setImageLoading] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const challengeQuery = challengeId
    ? `?challengeId=${encodeURIComponent(challengeId)}`
    : "";
  const resultsHref = challengeId
    ? `/results?challengeId=${encodeURIComponent(challengeId)}`
    : "/results";
  useEffect(() => {
    let active = true;
    api<Round>(`/api/rounds/${roundNumber}${challengeQuery}`)
      .then((value) => {
        if (!active) return;
        setRound(value);
        setRevealed(
          Object.fromEntries(
            (value.clues ?? [])
              .filter((c) => c.text)
              .map((c) => [c.level, c.text]),
          ) as Record<number, string>,
        );
        if (value.submitted && value.guess) {
          setGuess(value.guess);
          setSubmitted(true);
          submittedRef.current = true;
        }
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : "Could not load round",
          );
      });
    return () => {
      active = false;
    };
  }, [roundNumber, challengeQuery]);
  const roundLoaded = Boolean(round);
  useEffect(() => {
    if (!mapContainer.current || map.current) return;
    const instance = new maplibregl.Map({
      container: mapContainer.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [8.6753, 9.082],
      zoom: 5.2,
      attributionControl: false,
      dragRotate: false,
    });
    setMapLoading(true);
    setMapError("");
    let mapReady = false;
    let fallbackUsed = false;
    let fallbackTimeout = 0;
    const activateFallback = () => {
      if (fallbackUsed) return;
      fallbackUsed = true;
      setMapLoading(true);
      setMapError("");
      instance.setStyle(rasterFallbackStyle);
      fallbackTimeout = window.setTimeout(() => {
        if (!mapReady) {
          setMapLoading(false);
          setMapError(
            "The map could not be loaded. Check your connection and try again.",
          );
        }
      }, 8000);
    };
    const timeout = window.setTimeout(activateFallback, 8000);
    instance.on("load", () => {
      mapReady = true;
      window.clearTimeout(timeout);
      window.clearTimeout(fallbackTimeout);
      setMapLoading(false);
    });
    instance.on("style.load", () => {
      if (fallbackUsed) {
        mapReady = true;
        window.clearTimeout(timeout);
        window.clearTimeout(fallbackTimeout);
        setMapLoading(false);
      }
    });
    instance.on("error", () => {
      if (!mapReady && !fallbackUsed) activateFallback();
    });
    instance.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      "bottom-left",
    );
    instance.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right",
    );
    instance.on("click", (event) => {
      if (submittedRef.current) return;
      const next = { latitude: event.lngLat.lat, longitude: event.lngLat.lng };
      setGuess(next);
      guessMarker.current?.remove();
      guessMarker.current = new maplibregl.Marker({ color: "#e07a2f" })
        .setLngLat([next.longitude, next.latitude])
        .addTo(instance);
    });
    map.current = instance;
    return () => {
      window.clearTimeout(timeout);
      window.clearTimeout(fallbackTimeout);
      instance.remove();
      map.current = null;
    };
  }, [mapAttempt, roundLoaded, roundNumber]);
  useEffect(() => {
    if (!round || !map.current) return;
    guessMarker.current?.remove();
    answerMarker.current?.remove();
    if (map.current.getSource("guess-answer-line")) {
      if (map.current.getLayer("guess-answer-line"))
        map.current.removeLayer("guess-answer-line");
      map.current.removeSource("guess-answer-line");
    }
    if (guess) {
      guessMarker.current = new maplibregl.Marker({ color: "#e07a2f" })
        .setLngLat([guess.longitude, guess.latitude])
        .addTo(map.current);
    }
    if (submitted && round.answer && guess) {
      answerMarker.current = new maplibregl.Marker({ color: "#0f6b62" })
        .setLngLat([round.answer.longitude, round.answer.latitude])
        .addTo(map.current);
      map.current.addSource("guess-answer-line", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates: [
              [guess.longitude, guess.latitude],
              [round.answer.longitude, round.answer.latitude],
            ],
          },
        },
      });
      map.current.addLayer({
        id: "guess-answer-line",
        type: "line",
        source: "guess-answer-line",
        layout: { "line-cap": "round" },
        paint: {
          "line-color": "#e07a2f",
          "line-width": 2.5,
          "line-dasharray": [2, 1.6],
        },
      });
      map.current.fitBounds(
        new maplibregl.LngLatBounds()
          .extend([guess.longitude, guess.latitude])
          .extend([round.answer.longitude, round.answer.latitude]),
        { padding: 64, maxZoom: 9, duration: 500 },
      );
    }
  }, [round, guess, submitted]);
  async function submit() {
    if (!guess) return;
    setPending(true);
    setError("");
    try {
      const result = await api<Round>(
        `/api/rounds/${roundNumber}/guess${challengeQuery}`,
        {
        method: "POST",
        body: JSON.stringify(guess),
        },
      );
      setRound((current) =>
        current ? { ...current, ...result, submitted: true } : current,
      );
      setSubmitted(true);
      submittedRef.current = true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit guess");
    } finally {
      setPending(false);
    }
  }
  async function reveal(level: number) {
    setPending(true);
    setError("");
    try {
      const result = await api<{ level: number; text: string }>(
        `/api/rounds/${roundNumber}/clues/${level}/reveal${challengeQuery}`,
        { method: "POST", body: "{}" },
      );
      setRevealed((current) => ({ ...current, [level]: result.text }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reveal clue");
    } finally {
      setPending(false);
    }
  }
  if (!round)
    return (
      <main className="game-surface grid min-h-[100dvh] place-items-center p-6 text-center">
        <div>
          <p>{error || "Loading round…"}</p>
          {error && (
            <Link href="/auth" className="mt-4 inline-block underline">
              Sign in or create an account
            </Link>
          )}
        </div>
      </main>
    );
  const totalClues = Object.keys(revealed).length;
  const cluePenalty = Math.min(
    round.maxCluePenaltyPct ?? 60,
    totalClues * (round.cluePenaltyPct ?? 12),
  );
  return (
    <main className="game-surface min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden">
      <header className="grid h-14 grid-cols-[1fr_auto_1fr] items-center border-b border-white/10 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-accent text-game-surface">
            ●
          </span>
          <span className="font-display text-lg">9geo</span>
        </Link>
        <div className="text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] opacity-60">
            Round {roundNumber}/{round.roundCount}
          </p>
          <div className="mt-1 flex gap-1">
            {Array.from({ length: round.roundCount }, (_, index) => index + 1).map((n) => (
              <span
                key={n}
                className={`h-1.5 rounded-full ${n === roundNumber ? "w-6 bg-accent" : n < roundNumber ? "w-3 bg-white/70" : "w-3 bg-white/25"}`}
              />
            ))}
          </div>
        </div>
        <div className="justify-self-end text-right">
          <p className="font-mono text-[10px] uppercase opacity-60">Score</p>
          <p className="font-mono text-sm text-accent tabular-nums">
            {submitted ? (round.score ?? 0).toLocaleString() : "—"}
          </p>
        </div>
      </header>
      <div className="grid lg:h-[calc(100dvh-56px)] lg:grid-cols-[60%_40%]">
        <section className="relative h-[46vh] min-h-[320px] overflow-hidden bg-foreground lg:h-full lg:min-h-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={round.image.url}
            alt={round.name}
            onLoad={() => setImageLoading(false)}
            onError={() => {
              setImageFailed(true);
              setImageLoading(false);
            }}
            className="h-full w-full object-cover"
          />
          {(imageLoading || imageFailed) && (
            <div
              role="status"
              className="absolute inset-0 z-10 grid place-items-center bg-foreground/85 text-background"
            >
              <div className="flex items-center gap-3 rounded-full bg-background/10 px-4 py-3 text-sm backdrop-blur">
                {imageLoading && (
                  <span
                    aria-hidden="true"
                    className="h-5 w-5 animate-spin rounded-full border-2 border-current border-r-transparent"
                  />
                )}
                <span>
                  {imageFailed
                    ? "Location image could not be loaded"
                    : "Loading location image…"}
                </span>
              </div>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/40" />
          <p className="absolute bottom-3 right-3 max-w-[70%] text-right font-mono text-[10px] text-white/80">
            {round.image.attribution}
          </p>
        </section>
        <section className="relative grid h-[54vh] min-h-[360px] grid-rows-[minmax(0,1fr)] border-l border-white/10 lg:h-full lg:min-h-0 lg:grid-rows-[minmax(0,1fr)_auto]">
          <div ref={mapContainer} className="min-h-0 bg-[hsl(180_15%_88%)]" />
          {mapLoading && !mapError && (
            <div
              role="status"
              className="absolute inset-0 z-10 grid place-items-center bg-background/75 text-foreground"
            >
              <div className="flex items-center gap-3 rounded-full border border-border bg-card px-4 py-3 text-sm shadow-soft">
                <span
                  aria-hidden="true"
                  className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-r-transparent"
                />
                Loading map…
              </div>
            </div>
          )}
          {mapError && (
            <div
              role="alert"
              className="absolute left-1/2 top-1/2 z-20 w-[calc(100%-32px)] -translate-x-1/2 -translate-y-1/2 rounded-[14px] bg-white/95 p-5 text-sm text-foreground shadow-soft"
            >
              <p>{mapError}</p>
              <button
                onClick={() => {
                  setMapLoading(true);
                  setMapError("");
                  setMapAttempt((attempt) => attempt + 1);
                }}
                className="mt-3 h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
              >
                Retry map
              </button>
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="absolute left-3 right-3 top-3 rounded-lg bg-background p-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          {!submitted ? (
            <div className="border-t border-white/10 bg-background p-3 text-foreground lg:absolute lg:bottom-3 lg:left-3 lg:right-3 lg:flex lg:items-center lg:gap-3 lg:rounded-xl lg:border lg:p-2 lg:pl-4">
              <p className="font-mono text-xs">
                {guess
                  ? `${guess.latitude.toFixed(3)}, ${guess.longitude.toFixed(3)}`
                  : "Tap the map to place your pin"}
              </p>
              <button
                disabled={!guess || pending}
                onClick={submit}
                className="mt-2 h-11 w-full rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50 lg:mt-0 lg:w-auto"
              >
                {pending ? "Submitting…" : "Submit guess"}
              </button>
            </div>
          ) : (
            <div className="absolute bottom-3 left-3 right-3 border-t border-white/12 bg-background p-5 text-foreground shadow-2xl lg:static lg:w-auto lg:rounded-none lg:border-x-0 lg:border-b-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                Round scored
              </p>
              <p className="font-display mt-2 text-3xl">
                {(round.score ?? 0).toLocaleString()}{" "}
                <span className="font-mono text-sm">pts</span>
              </p>
              <p className="mt-3 font-medium">
                {round.answer?.name ?? round.name}
                <span className="text-muted-foreground">
                  {" "}
                  · {round.region}, {round.country}
                </span>
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
                <div>
                  <p className="text-muted-foreground">You were</p>
                  <p className="font-mono mt-1">
                    {round.distanceKm?.toFixed(1)} km away
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Distance points</p>
                  <p className="font-mono mt-1">
                    {(round.baseScore ?? 0).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Clues revealed</p>
                  <p className="font-mono mt-1">{round.cluesRevealed ?? 0}</p>
                </div>
              </div>
              <div className="mt-5 flex gap-2">
                <Link
                  href={
                  roundNumber < round.roundCount
                    ? `/play/${roundNumber + 1}${challengeQuery}`
                    : resultsHref
                  }
                  className="h-11 flex-1 rounded-full bg-primary text-center leading-[44px] text-sm font-semibold text-primary-foreground"
                >
                  {roundNumber < round.roundCount ? "Next round" : "See final results"}
                </Link>
                <Link
                  href={resultsHref}
                  className="h-11 flex-1 rounded-full border border-border text-center leading-[44px] text-sm"
                >
                  Results
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>{" "}
      <div className="relative mb-3 ml-3 mt-3 w-[min(21rem,calc(100%-1.5rem))] lg:absolute lg:bottom-4 lg:left-4 lg:mb-0 lg:ml-0 lg:mt-0 lg:w-[min(21rem,calc(60%-2rem))]">
        {cluesOpen && (
          <div className="mb-2 max-h-60 overflow-y-auto rounded-xl border border-white/15 bg-foreground/95 p-4 text-background shadow-2xl">
            <div className="flex justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
              <span>
                {round.clues.length
                  ? `Clues · ${totalClues} of ${round.clues.length} used`
                  : "No clues available"}
              </span>
              {round.clues.length > 0 && (
                <span className="text-accent">-{cluePenalty}%</span>
              )}
            </div>
            {round.clues.length === 0 ? (
              <p className="mt-3 text-sm">
                No clues for this one. You go use your head, broda/aunty.
              </p>
            ) : (
              round.clues.map((clue) => (
                <div
                  key={clue.level}
                  className="mt-3 border-t border-background/15 pt-3"
                >
                  <p className="text-[11px] uppercase opacity-50">
                    {clue.label}
                  </p>
                  {revealed[clue.level] ? (
                    <p className="mt-1 text-sm">{revealed[clue.level]}</p>
                  ) : (
                    <button
                      disabled={pending || submitted}
                      onClick={() => reveal(clue.level)}
                      className="mt-1 h-8 rounded-full border border-background/20 px-3 font-mono text-[10px] disabled:opacity-50"
                    >
                      Reveal · -{round.cluePenaltyPct ?? 12}%
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
        <button
          onClick={() => setCluesOpen((v) => !v)}
          className="h-11 rounded-full bg-background/95 px-4 text-sm text-foreground"
        >
          {round.clues.length
            ? `Clues · ${totalClues}/${round.clues.length}`
            : "No clues"}
        </button>
      </div>
    </main>
  );
}
