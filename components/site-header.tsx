"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { api } from "@/lib/api";

export function SiteHeader() {
  const [user, setUser] = useState<{email:string;role:string} | null>(null);
  const [menuOpen,setMenuOpen]=useState(false);
  useEffect(() => { api<{email:string;role:string}>("/api/me").then(setUser).catch(() => setUser(null)); }, []);
  async function signOut() { try { await api<void>("/api/auth/logout", { method: "POST" }); } finally { setUser(null); } }
  return (
     <header className="sticky top-0 z-40 h-16 border-b border-border/70 bg-background/85 backdrop-blur-md">
       <div className="mx-auto flex h-full max-w-6xl items-center px-5">
         <Link href="/" className="flex items-center gap-3 font-display text-xl font-semibold">
           <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground">
             <span className="h-2.5 w-2.5 rounded-full border-2 border-primary-foreground" />
          </span>
          9geo
        </Link>
         <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 text-sm md:flex">
           <Link href="/daily" className="text-muted-foreground hover:text-foreground">Today</Link>
           <Link href="/archive" className="text-muted-foreground hover:text-foreground">Archive</Link>
           <Link href="/leaderboard" className="text-muted-foreground hover:text-foreground">Leaderboard</Link>
           <Link href="/#how" className="text-muted-foreground hover:text-foreground">How it works</Link>
        </nav>
         <div className="ml-auto hidden items-center gap-3 md:flex">
           {user ? <><Link href="/profile" className="max-w-36 truncate text-sm">{user.email}</Link><button aria-label="Sign out" onClick={signOut} className="h-9 rounded-full border border-input px-3 text-sm">Sign out</button>{user.role==="admin"&&<Link href="/admin" className="h-9 rounded-full border border-input px-3 leading-9 text-sm">Admin</Link>}</> : <Link href="/auth" className="h-9 rounded-full bg-primary px-4 leading-9 text-sm font-semibold text-primary-foreground">Sign in</Link>}
         </div>
         <button aria-label={menuOpen?"Close navigation":"Open navigation"} aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)} className="ml-auto grid h-11 w-11 place-items-center rounded-lg md:hidden">{menuOpen?<X className="h-5 w-5"/>:<Menu className="h-5 w-5"/>}</button>
      </div>
       {menuOpen&&<nav className="absolute left-0 right-0 top-16 border-b border-border bg-background p-5 md:hidden"><div className="flex flex-col gap-4 text-sm"><Link href="/daily" onClick={()=>setMenuOpen(false)}>Today</Link><Link href="/archive" onClick={()=>setMenuOpen(false)}>Archive</Link><Link href="/leaderboard" onClick={()=>setMenuOpen(false)}>Leaderboard</Link><Link href="/#how" onClick={()=>setMenuOpen(false)}>How it works</Link>{user?<><Link href="/profile" onClick={()=>setMenuOpen(false)}>Profile</Link>{user.role==="admin"&&<Link href="/admin" onClick={()=>setMenuOpen(false)}>Admin</Link>}<button onClick={signOut} className="text-left">Sign out</button></>:<Link href="/auth" onClick={()=>setMenuOpen(false)}>Sign in</Link>}</div></nav>}
    </header>
  );
}
