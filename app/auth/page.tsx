import Link from "next/link";

export default function AuthPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-16">
      <Link href="/" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">9geo</Link>
      <h1 className="font-display mt-3 text-4xl">Welcome back</h1>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">Sign in and save your daily scores to the leaderboard. Account sign in is coming soon.</p>
      <Link href="/daily" className="mt-8 inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">Play today's challenge</Link>
      <Link href="/" className="mt-5 text-center text-sm text-primary">Back home</Link>
    </main>
  );
}
