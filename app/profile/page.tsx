"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { api } from "@/lib/api";

type Me={email:string;role:string;displayName:string;isGuest:boolean};

export default function ProfilePage(){
 const [user,setUser]=useState<Me|null>(null);
 const [error,setError]=useState("");
 useEffect(()=>{api<Me>("/api/me").then(setUser).catch(e=>setError(e.message));},[]);
 return <div className="min-h-screen bg-background"><SiteHeader/><main className="mx-auto max-w-3xl px-5 py-12"><p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Player</p><h1 className="font-display mt-3 text-5xl tracking-tight">Profile</h1>{error&&<p className="mt-6 rounded-lg border border-border p-4 text-sm">{error} <Link href="/auth" className="text-primary">Sign in</Link></p>} {user&&<section className="mt-8 rounded-[14px] border border-border bg-card p-6"><div className="flex items-center gap-4"><div className="grid h-14 w-14 place-items-center rounded-full bg-primary font-display text-xl text-primary-foreground">{user.displayName.slice(0,1).toUpperCase()}</div><div><h2 className="font-display text-2xl">{user.displayName}</h2><p className="text-sm text-muted-foreground">{user.email}</p></div></div><div className="mt-6 grid gap-3 border-t border-border pt-5 text-sm sm:grid-cols-2"><div><p className="text-muted-foreground">Account type</p><p className="mt-1 font-medium">{user.isGuest?"Guest":"Registered"}</p></div><div><p className="text-muted-foreground">Role</p><p className="mt-1 font-medium">{user.role}</p></div></div><div className="mt-6 flex flex-wrap gap-3"><Link href="/results" className="h-11 rounded-full bg-primary px-5 leading-[44px] text-sm font-semibold text-primary-foreground">View results</Link><Link href="/settings" className="h-11 rounded-full border border-border px-5 leading-[44px] text-sm">Settings</Link></div></section>}</main><SiteFooter/></div>;
}
