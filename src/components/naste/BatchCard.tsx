import { Link } from "@tanstack/react-router";

import { formatKg } from "@/lib/naste/format";
import { canProcess, canReceive, canSend, canSplit, sendTarget } from "@/lib/naste/rules";
import type { Batch, Role } from "@/lib/naste/types";

import { Badge, btnPrimary, btnSecondary, linkClass } from "./ui";

export function StatusBadges({ batch }: { batch: Batch }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge tone={batch.status === "AKTIF" ? "info" : "neutral"}>
        {batch.status === "PENDING" && batch.pendingTo
          ? `PENDING · menunggu ${batch.pendingTo}`
          : batch.status}
      </Badge>
      <Badge>{batch.kind === "FLAKE" ? "Flake PET" : "PET"}</Badge>
      {batch.needsAudit ? <Badge tone="warning">Perlu audit</Badge> : null}
      {batch.sample ? <Badge>Data contoh</Badge> : null}
    </span>
  );
}

/** Action buttons a role may use on a batch. Anything not allowed is simply not rendered. */
export function BatchActions({ batch, role }: { batch: Batch; role: Role }) {
  const params = { batchId: batch.id };
  if (canReceive(batch, role)) {
    return (
      <Link to="/terima/$batchId" params={params} className={btnPrimary}>
        Konfirmasi terima
      </Link>
    );
  }
  return (
    <>
      {canSend(batch, role) ? (
        <Link to="/kirim/$batchId" params={params} className={btnPrimary}>
          Kirim ke {sendTarget(role)}
        </Link>
      ) : null}
      {canSplit(batch, role) ? (
        <Link to="/pecah/$batchId" params={params} className={btnSecondary}>
          Pecah (SPLIT)
        </Link>
      ) : null}
      {canProcess(batch, role) ? (
        <Link to="/proses/$batchId" params={params} className={btnPrimary}>
          Catat PROCESSED
        </Link>
      ) : null}
    </>
  );
}

export function BatchCard({ batch, role }: { batch: Batch; role: Role }) {
  return (
    <li className="rounded-md border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
        <Link
          to="/batch/$batchId"
          params={{ batchId: batch.id }}
          className={`${linkClass} min-w-0 truncate font-mono text-lg`}
        >
          {batch.id}
        </Link>
        <span className="shrink-0 font-mono text-lg font-bold">{formatKg(batch.weight)}</span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Dipegang oleh <span className="font-mono text-foreground">{batch.holder}</span>
      </p>
      <div className="mt-2">
        <StatusBadges batch={batch} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        <BatchActions batch={batch} role={role} />
      </div>
    </li>
  );
}
