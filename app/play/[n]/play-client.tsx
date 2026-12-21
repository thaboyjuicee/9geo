"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import { setWorkerUrl } from "maplibre-gl";
import { mockLocations } from "@/mock/game";

type RoundResult = { score: number; distance: number; clues: number };
const RESULTS_KEY = "9geo-mock-results";

function calculateDistance(a: {latitude:number;longitude:number}, b: {latitude:number;longitude:number}) {
  const radians = (value:number) => value * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLng = radians(b.longitude - a.longitude);
  const h = Math.sin(dLat/2)**2 + Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*Math.sin(dLng/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1-h));
}

setWorkerUrl("/maplibre-gl-worker.mjs");

export default function PlayRoundPage({ roundNumber }: { roundNumber: number }) {
  const location = mockLocations[Math.max(0, roundNumber - 1)] ?? mockLocations[0];
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const guessMarker = useRef<maplibregl.Marker | null>(null);
  const answerMarker = useRef<maplibregl.Marker | null>(null);
  const submittedRef = useRef(false);
  const guessRef = useRef<{ latitude: number; longitude: number } | null>(null);
  const [guess, setGuess] = useState<{ latitude: number; longitude: number } | null>(null);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [cluesOpen, setCluesOpen] = useState(false);
  const [mapError, setMapError] = useState("");

  useEffect(() => {
    if (!Number.isInteger(roundNumber) || roundNumber < 1 || roundNumber > mockLocations.length) window.location.replace("/results");
  }, [roundNumber]);

  useEffect(() => {
    if (!submitted || !guess) return;
    const km = calculateDistance(guess, location);
    const points = Math.max(0, Math.round(5000 * Math.exp(-km / 200) * (1 - revealed.length * 0.12)));
    const saved: Record<string, RoundResult> = JSON.parse(localStorage.getItem(RESULTS_KEY) || "{}");
    saved[String(roundNumber)] = { score: points, distance: km, clues: revealed.length };
    localStorage.setItem(RESULTS_KEY, JSON.stringify(saved));
  }, [submitted, guess, location, roundNumber, revealed.length]);

  useEffect(() => {
    setGuess(null);
    guessRef.current = null;
    submittedRef.current = false;
    setRevealed([]);
    setSubmitted(false);
  }, [roundNumber]);

  useEffect(() => {
    submittedRef.current = submitted;
  }, [submitted]);

  useEffect(() => {
    guessRef.current = guess;
  }, [guess]);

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
    instance.on("error", () => setMapError("The map style could not be loaded. Check the tile style URL in the game settings, then reload."));
    instance.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    instance.on("click", (event) => {
      if (submittedRef.current) return;
      const next = { latitude: event.lngLat.lat, longitude: event.lngLat.lng };
      setGuess(next);
      guessRef.current = next;
      guessMarker.current?.remove();
      const guessElement = document.createElement("div");
      guessElement.style.width = "22px";
      guessElement.style.height = "22px";
      guessElement.style.borderRadius = "999px";
      guessElement.style.background = "#e07a2f";
      guessElement.style.border = "3px solid #fffdf8";
      guessElement.style.boxShadow = "0 4px 14px rgba(9,32,36,.45)";
      guessMarker.current = new maplibregl.Marker({ element: guessElement })
        .setLngLat([next.longitude, next.latitude])
        .addTo(instance);
    });
    map.current = instance;
    return () => {
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!submitted || !guess || !instance) return;
    const revealAnswer = () => {
      answerMarker.current?.remove();
      const answerElement = document.createElement("div");
      answerElement.style.width = "26px";
      answerElement.style.height = "26px";
      answerElement.style.borderRadius = "999px";
      answerElement.style.background = "#0f6b62";
      answerElement.style.border = "3px solid #fffdf8";
      answerElement.style.boxShadow = "0 4px 14px rgba(9,32,36,.45)";
      answerMarker.current = new maplibregl.Marker({ element: answerElement })
        .setLngLat([location.longitude, location.latitude])
        .addTo(instance);

      const lineId = "guess-answer-line";
      if (instance.getSource(lineId)) {
        if (instance.getLayer(lineId)) instance.removeLayer(lineId);
        instance.removeSource(lineId);
      }
      instance.addSource(lineId, {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: [[guess.longitude, guess.latitude], [location.longitude, location.latitude]] },
        },
      });
      instance.addLayer({
        id: lineId,
        type: "line",
        source: lineId,
        layout: { "line-cap": "round" },
        paint: { "line-color": "#e07a2f", "line-width": 2.5, "line-dasharray": [2, 1.6] },
      });
      const bounds = new maplibregl.LngLatBounds()
        .extend([guess.longitude, guess.latitude])
        .extend([location.longitude, location.latitude]);
      instance.fitBounds(bounds, { padding: 64, maxZoom: 9, duration: 900 });
    };
    if (instance.isStyleLoaded()) revealAnswer();
    else instance.once("load", revealAnswer);
  }, [submitted, guess, location.latitude, location.longitude]);

  function submit() {
    if (!guess) return;
    setPending(true);
    window.setTimeout(() => {
      setPending(false);
      setSubmitted(true);
      submittedRef.current = true;
    }, 500);
  }

  const distance = submitted && guess ? `${calculateDistance(guess, location).toFixed(1)} km` : "";
  const score = submitted && guess ? Math.max(0, Math.round(5000 * Math.exp(-calculateDistance(guess, location) / 200) * (1 - revealed.length * 0.12))).toLocaleString() : "0";
  const labels = ["Country", "Region", "City", "Detail"];

  return (
    <main className="game-surface min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden">
      <header className="grid h-14 grid-cols-[1fr_auto_1fr] items-center border-b border-white/10 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-accent text-game-surface">●</span><span className="font-display text-lg">9geo</span></Link>
        <div className="text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] opacity-60">Round {roundNumber}/5</p>
          <div className="mt-1 flex gap-1">{[1,2,3,4,5].map(n=><span key={n} className={`h-1.5 rounded-full ${n===roundNumber?"w-6 bg-accent":n<roundNumber?"w-3 bg-white/70":"w-3 bg-white/25"}`} />)}</div>
        </div>
        <div className="justify-self-end text-right"><p className="font-mono text-[10px] uppercase opacity-60">Score</p><p className="font-mono text-sm text-accent tabular-nums">{score}</p></div>
      </header>
      <div className="grid lg:h-[calc(100dvh-56px)] lg:grid-cols-[60%_40%]">
        <section className="relative h-[46vh] min-h-[320px] overflow-hidden bg-foreground lg:h-full lg:min-h-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={location.image} alt={location.description} className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,.25),transparent,rgba(0,0,0,.35))]" />
          <p className="absolute bottom-3 right-3 max-w-[60%] text-right font-mono text-[10px] text-white/75">Photograph for this round</p>
        </section>
        <section className="relative h-[54vh] min-h-[360px] border-l border-white/10 lg:h-full lg:min-h-0">
          <div ref={mapContainer} className="h-full bg-[hsl(180_15%_88%)]" />
          {mapError && <div className="absolute left-1/2 top-1/2 w-[calc(100%-32px)] -translate-x-1/2 -translate-y-1/2 rounded-[14px] bg-white/95 p-5 text-sm text-foreground shadow-soft">{mapError}</div>}
          {!submitted ? (
            <div className="border-t border-white/10 bg-background p-3 text-foreground lg:absolute lg:bottom-3 lg:left-3 lg:right-3 lg:flex lg:w-auto lg:items-center lg:gap-3 lg:rounded-xl lg:border lg:p-2 lg:pl-4">
              <p className="font-mono text-xs">{guess ? `${guess.latitude.toFixed(3)}, ${guess.longitude.toFixed(3)}` : "Tap the map to place your pin"}</p>
              <button disabled={!guess || pending} onClick={submit} className="mt-2 h-11 w-full rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50 lg:mt-0 lg:w-auto">{pending?"Scoring":"Submit guess"}</button>
            </div>
          ) : (
            <div className="w-full border-t border-white/12 bg-background p-5 text-foreground shadow-2xl lg:absolute lg:bottom-3 lg:left-3 lg:right-3 lg:w-auto lg:rounded-2xl lg:border">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">Round scored</p>
              <p className="font-display mt-2 text-3xl">{score} <span className="font-mono text-sm">pts</span></p>
              <p className="mt-3 font-medium">{location.name} <span className="text-muted-foreground">· {location.region}, {location.country}</span></p>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
                <div><p className="text-muted-foreground">You were</p><p className="font-mono mt-1">{distance} away</p></div>
                <div><p className="text-muted-foreground">Distance points</p><p className="font-mono mt-1">4,712</p></div>
                <div><p className="text-muted-foreground">Clue penalty</p><p className="font-mono mt-1">{revealed.length?"-"+revealed.length*12+"%":"none"}</p></div>
                <div><p className="text-muted-foreground">Running total</p><p className="font-mono mt-1">{score}</p></div>
              </div>
              <div className="mt-5 flex gap-2">
                <Link href={roundNumber<5?`/play/${roundNumber+1}`:"/results"} className="h-11 flex-1 rounded-full bg-primary text-center leading-[44px] text-sm font-semibold text-primary-foreground">{roundNumber<5?"Next round":"See final results"}</Link>
                <Link href="/results" className="h-11 flex-1 rounded-full border border-border text-center leading-[44px] text-sm">Results so far</Link>
              </div>
            </div>
          )}
        </section>
      </div>
      <div className="fixed bottom-3 left-3 z-20 w-[min(21rem,calc(100%-1.5rem))] lg:absolute lg:bottom-4 lg:left-4 lg:w-[min(21rem,calc(60%-2rem))]">
        {cluesOpen && (
          <div className="mb-2 max-h-60 overflow-y-auto rounded-xl border border-white/15 bg-foreground/95 p-4 text-background shadow-2xl">
            <div className="flex justify-between font-mono text-[10px] uppercase tracking-[0.14em]"><span>Clues · {revealed.length} of 4 used</span><span className="text-accent">-{Math.min(60,revealed.length*12)}%</span></div>
            {labels.map((label,index)=>(
              <div key={label} className="mt-3 border-t border-background/15 pt-3">
                <p className="text-[11px] uppercase opacity-50">{label}</p>
                {revealed.includes(index)?<p className="mt-1 text-sm">{location.clues[index]}</p>:<button onClick={()=>setRevealed(v=>v.includes(index)?v:[...v,index])} className="mt-1 h-8 rounded-full border border-background/20 px-3 font-mono text-[10px]">-12%</button>}
              </div>
            ))}
          </div>
        )}
        <button onClick={()=>setCluesOpen(v=>!v)} className="h-11 rounded-full bg-background/95 px-4 text-sm text-foreground">Clues · {revealed.length}/4 used</button>
      </div>
    </main>
  );
}
