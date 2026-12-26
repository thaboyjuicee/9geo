"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    api<{ isGuest: boolean; displayName: string }>("/api/me")
      .then((user) => {
        if (user.isGuest) {
          setDisplayName(user.displayName);
          setMode("register");
        }
      })
      .catch(() => {});
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await api(`/api/auth/${mode === "register" ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify({ email, password, displayName }),
      });
      router.push("/daily");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in");
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-16">
      <Link
        href="/"
        className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary"
      >
        9geo
      </Link>
      <h1 className="font-display mt-3 text-4xl">Welcome back</h1>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        {mode === "register"
          ? "Create an account to save your guest score and keep your challenge history."
          : "Sign in to see your saved scores and challenge history."}
      </p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        {mode === "register" && (
          <label className="block text-sm font-medium">
            Display name
            <input
              required
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="mt-2 h-11 w-full rounded-control border border-border bg-card px-3"
            />
          </label>
        )}
        <label className="block text-sm font-medium">
          Email
          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-2 h-11 w-full rounded-control border border-border bg-card px-3"
          />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input
            required
            type="password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 h-11 w-full rounded-control border border-border bg-card px-3"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <button
          disabled={pending}
          className="h-12 w-full rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {pending
            ? "Please wait…"
            : mode === "login"
              ? "Sign in"
              : "Create account"}
        </button>
      </form>
      <button
        onClick={() => {
          setMode(mode === "login" ? "register" : "login");
          setError("");
        }}
        className="mt-5 min-h-11 text-sm text-primary"
      >
        {mode === "login"
          ? "Need an account? Register"
          : "Already registered? Sign in"}
      </button>
      <Link href="/" className="mt-5 text-center text-sm text-primary">
        Back home
      </Link>
    </main>
  );
}
