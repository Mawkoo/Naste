import type { ReactNode } from "react";

import { EVENT_LABEL, formatKg, formatTime } from "@/lib/naste/format";
import type { VerifyRow } from "@/lib/naste/hash";
import { needsAudit } from "@/lib/naste/rules";
import type { LedgerEvent } from "@/lib/naste/types";

import { Badge } from "./ui";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export function EventItem({
  event,
  showBatch = false,
  result,
}: {
  event: LedgerEvent;
  showBatch?: boolean;
  result?: VerifyRow | undefined;
}) {
  return (
    <li className="rounded-md border border-border bg-card p-4" data-testid={`event-${event.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-bold">{event.type}</span>
        <span className="text-sm text-muted-foreground">{EVENT_LABEL[event.type]}</span>
        {needsAudit(event.weightIn, event.loss) ? <Badge tone="warning">Perlu audit</Badge> : null}
        {event.sample ? <Badge>Data contoh</Badge> : null}
        <Badge>Belum dijangkarkan</Badge>
      </div>
      <p className="mt-1 font-mono text-xs text-muted-foreground">
        {event.id} · {formatTime(event.timestamp)}
      </p>

      {result ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone={result.hashOk ? "success" : "danger"}>
            {result.hashOk ? "Hash cocok" : "Hash: Tidak cocok"}
          </Badge>
          <Badge tone={result.linkOk ? "success" : "danger"}>
            {result.linkOk ? "Sambungan prevHash cocok" : "Sambungan prevHash: Tidak cocok"}
          </Badge>
        </div>
      ) : null}

      <dl className="mt-3 space-y-1">
        {showBatch ? (
          <Row label="Batch">
            <span className="font-mono">{event.batchId}</span>
          </Row>
        ) : null}
        <Row label="Dari → Ke">
          <span className="font-mono">
            {event.from} → {event.to}
          </span>
        </Row>
        <Row label="Berat masuk">{formatKg(event.weightIn)}</Row>
        <Row label="Berat keluar">{formatKg(event.weightOut)}</Row>
        <Row label="Susut">{formatKg(event.loss)}</Row>
        {event.reason ? <Row label="Alasan susut">{event.reason}</Row> : null}
        {event.outputBatchId ? (
          <Row label="Batch hasil">
            <span className="font-mono">{event.outputBatchId}</span>
          </Row>
        ) : null}
        {event.photoHash ? (
          <Row label="Hash foto">
            <span className="font-mono text-xs break-all">{event.photoHash}</span>
          </Row>
        ) : null}
        <Row label="Hash">
          <span className="font-mono text-xs break-all">{event.hash}</span>
        </Row>
        <Row label="prevHash">
          <span className="font-mono text-xs break-all">{event.prevHash}</span>
        </Row>
        {result && !result.hashOk ? (
          <Row label="Hitung ulang">
            <span className="font-mono text-xs break-all text-destructive">{result.recomputed}</span>
          </Row>
        ) : null}
      </dl>
    </li>
  );
}

export function EventTimeline({ events }: { events: LedgerEvent[] }) {
  return (
    <ol className="space-y-3">
      {events.map((event) => (
        <EventItem key={event.id} event={event} />
      ))}
    </ol>
  );
}
