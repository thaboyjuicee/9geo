"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export function SiteHeader() {
  const [user, setUser] = useState<{ email?: string } | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/me`, { credentials: "include" })
      .then((response) => (response.ok ? response.json() : null))
      .then((value) => setUser(value))
      .catch(() => setUser(null));
  }, []);

  async function signOut() {
    await fetch(`${API_URL}/api/auth/logout`, { method: "POST", credentials: "include" });
    setUser(null);
  }

  const name = user?.email?.split("@")[0];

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
        {user ? (
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden sm:inline">{name}</span>
            <button className="text-muted-text" onClick={signOut}>Sign out</button>
          </div>
        ) : (
          <Link href="/auth" className="ml-auto text-sm">Sign in</Link>
        )}
      </div>
    </header>
  );
}
