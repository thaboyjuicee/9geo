"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { api } from "@/lib/api";

type Entry={rank:number;displayName:string;score:number;distanceKm:number};
type Scope="daily"|"weekly"|"all-time";
const scopes:{value:Scope;label:string}[]=[{value:"daily",label:"Daily"},{value:"weekly",label:"Weekly"},{value:"all-time",label:"All-time"}];
export default function LeaderboardPage(){
 const [scope,setScope]=useState<Scope>("daily");
 const [entries,setEntries]=useState<Entry[]>([]);
 const [error,setError]=useState("");
 const [loading,setLoading]=useState(true);
 useEffect(()=>{api<Entry[]>(`/api/leaderboard?scope=${scope}`).then(setEntries).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[scope]);
 function changeScope(next:Scope){setLoading(true);setError("");setScope(next);}
 return <div className="min-h-screen bg-background"><SiteHeader/><main className="mx-auto max-w-3xl px-5 py-12"><p className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Leaderboard</p><h1 className="font-display mt-3 text-5xl tracking-tight">Rankings</h1><div className="mt-6 flex gap-2" aria-label="Leaderboard period">{scopes.map(item=><button key={item.value} onClick={()=>changeScope(item.value)} aria-pressed={scope===item.value} className={`h-10 rounded-full px-4 text-sm ${scope===item.value?"bg-primary text-primary-foreground":"border border-border"}`}>{item.label}</button>)}</div><p className="mt-4 text-sm text-muted-foreground">{loading?"Loading rankings…":`${entries.length} ${entries.length===1?"player":"players"} on this board.`}</p><div className="mt-6 overflow-hidden rounded-[14px] border border-border bg-card"><div className="grid grid-cols-[40px_1fr_82px] bg-secondary px-4 py-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground sm:grid-cols-[56px_1fr_88px_100px] sm:px-5"><span>#</span><span>Player</span><span className="hidden sm:block">Distance</span><span className="text-right">Score</span></div>{entries.map(row=><div key={`${row.rank}-${row.displayName}`} className="grid grid-cols-[40px_1fr_82px] items-center border-t border-border px-4 py-4 sm:grid-cols-[56px_1fr_88px_100px] sm:px-5"><span className="mono text-sm">{row.rank}</span><span className="font-medium">{row.displayName}</span> <span className="mono hidden text-sm sm:block">{row.distanceKm.toFixed(1)} km</span><span className="mono text-right tabular-nums">{row.score.toLocaleString()}</span></div>)}{!loading&&!entries.length&&<p className="p-5 text-sm text-muted-foreground">{error||"No scores have been posted for this period."}</p>}</div><Link href="/daily" className="mt-8 inline-flex h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">Back to today</Link></main><SiteFooter/></div>;
}
