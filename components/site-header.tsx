"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export function SiteHeader() {
  const [user, setUser] = useState<{email:string;role:string} | null>(null);
  useEffect(() => { api<{email:string;role:string}>("/api/me").then(setUser).catch(() => setUser(null)); }, []);
  async function signOut() { try { await api<void>("/api/auth/logout", { method: "POST" }); } finally { setUser(null); } }
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-border bg-background">
      <div className="mx-auto flex h-full max-w-[1120px] items-center px-5">
        <Link href="/" className="flex items-center gap-3 font-display text-xl">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-primary-foreground" />
          </span>
          9geo
        </Link>
        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 text-sm md:flex">
          <Link href="/daily" className="text-foreground">Today</Link>
          <Link href="/leaderboard" className="text-muted-text">Leaderboard</Link>
          <Link href="/#how" className="text-muted-text">How it works</Link>
        </nav>
        {user ? <div className="ml-auto flex items-center gap-3 text-sm">{user.role === "admin" && <Link href="/admin" className="text-muted-text">Admin</Link>}<span className="hidden sm:block">{user.email}</span><button onClick={signOut} className="text-muted-text">Sign out</button></div> : <Link href="/auth" className="ml-auto text-sm">Sign in</Link>}
      </div>
    </header>
  );
}
