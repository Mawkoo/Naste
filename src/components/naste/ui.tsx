import { Link } from "@tanstack/react-router";
import { CircleDashed, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { resetDemo, useStore, type StoreState } from "@/lib/naste/store";

const btnBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
export const btnPrimary = `${btnBase} bg-primary text-primary-foreground shadow-card hover:bg-primary/90`;
export const btnSecondary = `${btnBase} border border-border bg-card text-foreground hover:bg-accent`;
export const btnDanger = `${btnBase} bg-destructive text-destructive-foreground hover:bg-destructive/90`;
export const inputClass =
  "block min-h-11 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:bg-muted disabled:text-muted-foreground";
export const linkClass = "font-semibold text-primary underline underline-offset-2";
export const cardClass = "rounded-xl border border-border bg-card text-card-foreground shadow-card";
export const cardHover =
  "transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-card-hover";

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "outline";

const toneClass: Record<Tone, string> = {
  neutral: "border-transparent bg-neutral text-neutral-foreground",
  success: "border-transparent bg-success text-success-foreground",
  warning: "border-transparent bg-warning text-warning-foreground",
  danger: "border-transparent bg-destructive text-destructive-foreground",
  info: "border-transparent bg-info text-info-foreground",
  outline: "border-border bg-transparent text-muted-foreground",
};

export function Badge({
  tone = "neutral",
  icon: Icon,
  children,
}: {
  tone?: Tone;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${toneClass[tone]}`}
    >
      {Icon ? <Icon className="size-3.5 shrink-0" aria-hidden /> : null}
      {children}
    </span>
  );
}

/** Yellow, always. */
export function AuditBadge() {
  return (
    <Badge tone="warning" icon={TriangleAlert}>
      Perlu audit
    </Badge>
  );
}

/** Grey, always: an event that is not anchored must never look confirmed. */
export function AnchorBadge() {
  return (
    <Badge tone="neutral" icon={CircleDashed}>
      Belum dijangkarkan
    </Badge>
  );
}

export function SampleBadge() {
  return <Badge tone="outline">Data contoh</Badge>;
}

export function PageTitle({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{title}</h1>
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
      <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-foreground">
        <span className="h-4 w-1 rounded-full bg-highlight" aria-hidden />
        {title}
        {count !== undefined ? (
          <span className="rounded-full bg-accent px-2 py-0.5 font-mono text-xs font-semibold text-accent-foreground">
            {count}
          </span>
        ) : null}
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
      className="rounded-lg border border-destructive bg-destructive/5 px-3 py-2 text-sm font-semibold text-destructive"
    >
      {message}
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-input bg-card/60 px-4 py-6 text-center text-sm text-muted-foreground">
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
      <div role="alert" className={`${cardClass} border-destructive p-4`}>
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
