import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/70 bg-secondary/40">
      <div className="mx-auto max-w-6xl px-5 py-10">
        <div className="grid gap-10 md:grid-cols-[1fr_240px]">
          <div>
            <p className="font-display text-lg font-semibold">9geo</p>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">A daily geography guessing game. Read the scene, place your pin, learn where you were.</p>
          </div>
          <div className="grid grid-cols-2 gap-8 text-sm">
            <div><p className="font-medium">Play</p><Link className="mt-3 block text-muted-foreground" href="/daily">Today&apos;s challenge</Link><Link className="mt-2 block text-muted-foreground" href="/leaderboard">Leaderboard</Link></div>
            <div><p className="font-medium">About</p><Link className="mt-3 block text-muted-foreground" href="/#how">How it works</Link><Link className="mt-2 block text-muted-foreground" href="/#scoring">Scoring</Link></div>
          </div>
        </div>
        <p className="mt-8 border-t border-border/70 pt-5 text-xs text-muted-foreground">Map data © OpenStreetMap contributors.</p>
      </div>
    </footer>
  );
}
