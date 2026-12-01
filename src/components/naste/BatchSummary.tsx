import { Link } from "@tanstack/react-router";

import { formatKg } from "@/lib/naste/format";
import type { Batch } from "@/lib/naste/types";

import { StatusBadges } from "./BatchCard";
import { EmptyState, linkClass } from "./ui";

export function BatchSummary({ batch }: { batch: Batch }) {
  return (
    <div className="mb-6 max-w-md rounded-md border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
        <span className="min-w-0 truncate font-mono text-lg font-bold">{batch.id}</span>
        <span className="shrink-0 font-mono text-lg font-bold">{formatKg(batch.weight)}</span>
      </div>
      <p className="mt-1 mb-2 text-sm text-muted-foreground">
        Dipegang oleh <span className="font-mono text-foreground">{batch.holder}</span>
      </p>
      <StatusBadges batch={batch} />
    </div>
  );
}

export function BatchMissing({ id }: { id: string }) {
  return (
    <EmptyState>
      <p className="font-semibold text-foreground">Batch {id} tidak ditemukan.</p>
      <Link to="/" className={`${linkClass} mt-3 inline-block`}>
        Ke dashboard
      </Link>
    </EmptyState>
  );
}

export function BatchBlocked({ batch, message }: { batch: Batch; message: string }) {
  return (
    <EmptyState>
      <p className="font-semibold text-foreground">{message}</p>
      <Link
        to="/batch/$batchId"
        params={{ batchId: batch.id }}
        className={`${linkClass} mt-3 inline-block`}
      >
        Lihat detail {batch.id}
      </Link>
    </EmptyState>
  );
}
