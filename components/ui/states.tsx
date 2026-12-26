import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function LoadingState({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn("flex items-center justify-center gap-3 py-10 text-sm text-muted-foreground", className)}>
      <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-r-transparent" />
      {label}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-border bg-card px-5 py-10 text-center">
      <p className="font-display text-xl">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, retry }: { message: string; retry?: ReactNode }) {
  return (
    <div role="alert" className="rounded-card border border-destructive/30 bg-destructive/5 p-5">
      <p className="text-sm font-medium text-destructive">{message}</p>
      {retry && <div className="mt-4">{retry}</div>}
    </div>
  );
}
