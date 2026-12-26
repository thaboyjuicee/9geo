"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { api } from "@/lib/api";

type Me = {
  email: string;
  role: string;
  displayName: string;
  isGuest: boolean;
};

export default function SettingsPage() {
 const router=useRouter();
  const [user, setUser] = useState<Me | null>(null);
  const [error, setError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  useEffect(() => {
    api<Me>("/api/me")
      .then(setUser)
      .catch((e) => setError(e.message));
  }, []);
  async function signOut() {
    await api<void>("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/");
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordMessage("");
    setPasswordError("");
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPasswordMessage("Password updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (cause) {
      setPasswordError(
        cause instanceof Error ? cause.message : "Could not change password.",
      );
    } finally {
      setChangingPassword(false);
    }
  }
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          Account
        </p>
        <h1 className="font-display mt-3 text-5xl tracking-tight">Settings</h1>
        {error && (
          <p className="mt-6 rounded-lg border border-border p-4 text-sm">
            {error}{" "}
            <Link href="/auth" className="text-primary">
              Sign in
            </Link>
          </p>
        )}{" "}
        {user && (
          <div className="mt-8 space-y-4">
            <section className="rounded-[14px] border border-border bg-card p-6">
              <h2 className="font-display text-xl">Account</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Display name</dt>
                  <dd>{user.displayName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="break-all">{user.email}</dd>
                </div>
              </dl>
            </section>
            {!user.isGuest && (
              <section className="rounded-[14px] border border-border bg-card p-6">
                <h2 className="font-display text-xl">Change password</h2>
                <form onSubmit={changePassword} className="mt-5 space-y-4">
                  <label className="block text-sm">
                    Current password
                    <input
                      required
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="mt-2 h-11 w-full rounded-control border border-border bg-background px-3"
                    />
                  </label>
                  <label className="block text-sm">
                    New password
                    <input
                      required
                      minLength={8}
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="mt-2 h-11 w-full rounded-control border border-border bg-background px-3"
                    />
                  </label>
                  <label className="block text-sm">
                    Confirm new password
                    <input
                      required
                      minLength={8}
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="mt-2 h-11 w-full rounded-control border border-border bg-background px-3"
                    />
                  </label>
                  {passwordError && (
                    <p role="alert" className="text-sm text-destructive">
                      {passwordError}
                    </p>
                  )}{" "}
                  {passwordMessage && (
                    <p role="status" className="text-sm text-primary">
                      {passwordMessage}
                    </p>
                  )}
                  <button
                    disabled={changingPassword}
                    className="h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                  >
                    {changingPassword ? "Updating…" : "Update password"}
                  </button>
                </form>
              </section>
            )}
            <button
              onClick={signOut}
              className="h-11 rounded-full border border-destructive/40 px-5 text-sm text-destructive"
            >
              Sign out
            </button>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
