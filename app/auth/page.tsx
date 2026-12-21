"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch(`${API_URL}/api/auth/${mode}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, displayName }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error ?? "Could not complete request");
      return;
    }
    window.location.href = "/challenge";
  }

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">9geo</p>
      <h1 className="font-display mt-3 text-4xl">{mode === "login" ? "Welcome back" : "Create an account"}</h1>
      <form onSubmit={submit} className="mt-8 space-y-4">
        {mode === "register" && (
          <label className="block text-sm font-medium">
            Display name
            <input className="mt-2 h-11 w-full rounded-control border border-border bg-card px-3" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </label>
        )}
        <label className="block text-sm font-medium">
          Email
          <input type="email" required className="mt-2 h-11 w-full rounded-control border border-border bg-card px-3" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input type="password" required minLength={8} className="mt-2 h-11 w-full rounded-control border border-border bg-card px-3" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full">{mode === "login" ? "Sign in" : "Create account"}</Button>
      </form>
      <button className="mt-5 min-h-11 text-sm text-primary" onClick={() => setMode(mode === "login" ? "register" : "login")}>
        {mode === "login" ? "Need an account? Register" : "Already have an account? Sign in"}
      </button>
    </main>
  );
}
