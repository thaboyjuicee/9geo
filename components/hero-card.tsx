import Link from "next/link";
import { Button } from "@/components/ui/button";

export function HeroCard() {
  return (
    <section className="dot-grid overflow-hidden rounded-card border border-border bg-card px-5 py-12 shadow-soft sm:px-12 sm:py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">Daily field challenge</p>
      <h1 className="font-display mt-4 max-w-3xl text-5xl leading-[0.95] sm:text-7xl">
        Find where in Nigeria the day has taken you.
      </h1>
      <p className="mt-6 max-w-xl text-base leading-7 text-muted-text">
        Five places, one map, and a closer look. Place each pin to begin today&apos;s challenge.
      </p>
      <Link href="/challenge" className="mt-8 block sm:inline-block">
        <Button className="w-full sm:w-auto">Play today&apos;s challenge</Button>
      </Link>
    </section>
  );
}
