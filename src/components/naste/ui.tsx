import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { resetDemo, useStore, type StoreState } from "@/lib/naste/store";

const btnBase =
  "inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
export const btnPrimary = `${btnBase} bg-primary text-primary-foreground hover:bg-primary/90`;
export const btnSecondary = `${btnBase} border border-input bg-card text-foreground hover:bg-muted`;
export const btnDanger = `${btnBase} bg-destructive text-destructive-foreground hover:bg-destructive/90`;
export const inputClass =
  "block min-h-11 w-full rounded-md border border-input bg-card px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:bg-muted disabled:text-muted-foreground";
export const linkClass = "font-semibold text-primary underline underline-offset-2";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const toneClass: Record<Tone, string> = {
  neutral: "border-border bg-muted text-foreground",
  success: "border-success bg-success text-success-foreground",
  warning: "border-warning bg-warning text-warning-foreground",
  danger: "border-destructive bg-destructive text-destructive-foreground",
  info: "border-accent-foreground/30 bg-accent text-accent-foreground",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 font-mono text-xs font-semibold ${toneClass[tone]}`}
    >
      {children}
    </span>
  );
}

export function PageTitle({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      {lead ? <p className="mt-1 text-sm text-muted-foreground">{lead}</p> : null}
    </div>
  );
}

export function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 border-b-2 border-foreground pb-1 font-mono text-xs font-bold tracking-widest text-foreground uppercase">
        {title}
        {count !== undefined ? <span className="text-muted-foreground"> · {count}</span> : null}
      </h2>
      {children}
    </section>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold text-foreground">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      {error ? (
        <p className="mt-1 text-sm font-semibold text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-destructive bg-card px-3 py-2 text-sm font-semibold text-destructive"
    >
      {message}
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-input bg-card px-4 py-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function NoAccess({ what }: { what: string }) {
  return (
    <EmptyState>
      <p className="font-semibold text-foreground">Peran ini tidak punya akses ke {what}.</p>
      <p className="mt-1">Ganti peran di bagian atas, atau kembali ke dashboard.</p>
      <Link to="/" className={`${linkClass} mt-3 inline-block`}>
        Ke dashboard
      </Link>
    </EmptyState>
  );
}

/** Renders loading and error states of the store; children only see ready data. */
export function StoreGate({ children }: { children: (state: StoreState) => ReactNode }) {
  const state = useStore();
  if (state.status === "loading") {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground" role="status">
        Memuat data…
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <div role="alert" className="rounded-md border border-destructive bg-card p-4">
        <p className="font-semibold text-destructive">Data tidak dapat dimuat</p>
        <p className="mt-1 text-sm text-foreground">{state.error}</p>
        <button type="button" className={`${btnSecondary} mt-4`} onClick={() => void resetDemo()}>
          Reset data demo
        </button>
      </div>
    );
  }
  return <>{children(state)}</>;
}
