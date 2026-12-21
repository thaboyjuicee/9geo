import Link from "next/link";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-border bg-background">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-5">
        <Link href="/" className="font-display text-xl font-semibold">
          9geo
        </Link>
        <Link href="/challenge" className="hidden sm:block">
          <Button>Play today</Button>
        </Link>
      </div>
    </header>
  );
}
