import { HeroCard } from "@/components/hero-card";
import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:py-12">
        <HeroCard />
        <section className="grid gap-6 py-12 sm:grid-cols-3">
          {[
            ["01", "Look closely", "Study the location and decide what details are useful."],
            ["02", "Choose a clue", "Reveal only what you need, knowing it changes the final score."],
            ["03", "Place your pin", "Lock in a location and learn how close your instincts were."],
          ].map(([number, title, copy]) => (
            <article key={number} className="border-t border-border pt-4">
              <p className="mono text-xs text-muted-text">{number}</p>
              <h2 className="font-display mt-2 text-xl">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-text">{copy}</p>
            </article>
          ))}
        </section>
      </main>
    </>
  );
}
