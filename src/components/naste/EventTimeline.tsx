import type { ReactNode } from "react";

import { EVENT_LABEL, formatKg, formatTime } from "@/lib/naste/format";
import type { VerifyRow } from "@/lib/naste/hash";
import { needsAudit } from "@/lib/naste/rules";
import { explorerTxUrl } from "@/lib/naste/solana";
import type { LedgerEvent } from "@/lib/naste/types";

import { Badge, linkClass } from "./ui";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function AnchorBadge({ status }: { status: LedgerEvent["anchorStatus"] }) {
  if (status === "TERCATAT") {
    return <Badge tone="success">Tercatat di Solana Devnet</Badge>;
  }
  if (status === "PENDING_TTD") {
    return <Badge tone="warning">Menunggu tanda tangan penerima</Badge>;
  }
  return <Badge>Belum dijangkarkan</Badge>;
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
  const chain = result?.onChain;

  return (
    <li className="rounded-md border border-border bg-card p-4" data-testid={`event-${event.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-bold">{event.type}</span>
        <span className="text-sm text-muted-foreground">{EVENT_LABEL[event.type]}</span>
        {needsAudit(event.weightIn, event.loss) ? <Badge tone="warning">Perlu audit</Badge> : null}
        {event.sample ? <Badge>Data contoh</Badge> : null}
        <AnchorBadge status={event.anchorStatus} />
      </div>
      <p className="mt-1 font-mono text-xs text-muted-foreground">
        {event.id} · {formatTime(event.timestamp)}
      </p>

      {result ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone={result.hashOk ? "success" : "danger"}>
            {result.hashOk ? "Hash lokal: Cocok" : "Hash lokal: Tidak cocok"}
          </Badge>
          <Badge tone={result.linkOk ? "success" : "danger"}>
            {result.linkOk ? "prevHash: Cocok" : "prevHash: Tidak cocok"}
          </Badge>
          {chain ? (
            <Badge
              tone={
                chain.status === "COCOK"
                  ? "success"
                  : chain.status === "TIDAK_COCOK"
                    ? "danger"
                    : "warning"
              }
            >
              {chain.status === "COCOK"
                ? "Chain Memo: Cocok"
                : chain.status === "TIDAK_COCOK"
                  ? "Chain Memo: Tidak cocok"
                  : "Chain Memo: Belum dijangkarkan"}
            </Badge>
          ) : null}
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
        {event.splitOutputs && event.splitOutputs.length > 0 ? (
          <Row label="Sub-batch">
            <span className="font-mono">
              {event.splitOutputs.map((o) => `${o.id} (${formatKg(o.weight)})`).join(", ")}
            </span>
          </Row>
        ) : event.outputBatchId ? (
          <Row label="Batch hasil">
            <span className="font-mono">{event.outputBatchId}</span>
          </Row>
        ) : null}
        {event.mergedFrom && event.mergedFrom.length > 0 ? (
          <Row label="Batch asal">
            <span className="font-mono">{event.mergedFrom.join(", ")}</span>
          </Row>
        ) : null}
        {event.photoHash ? (
          <Row label="Hash foto">
            <span className="font-mono text-xs break-all">{event.photoHash}</span>
          </Row>
        ) : null}
        {event.txSignature ? (
          <Row label="Tx Solana">
            <a
              href={explorerTxUrl(event.txSignature)}
              target="_blank"
              rel="noreferrer"
              className={`${linkClass} font-mono text-xs break-all`}
            >
              {event.txSignature}
            </a>
          </Row>
        ) : null}
        {chain && chain.signers.length > 0 ? (
          <Row label="Penandatangan">
            <span className="font-mono text-xs break-all">{chain.signers.join(", ")}</span>
          </Row>
        ) : null}
        {chain && chain.blockTime ? (
          <Row label="Waktu blok">
            <span className="text-xs">{chain.blockTime}</span>
          </Row>
        ) : null}
        {chain && chain.status !== "COCOK" ? (
          <Row label="Status chain">
            <span
              className={`text-xs ${
                chain.status === "TIDAK_COCOK" ? "font-semibold text-destructive" : "text-muted-foreground"
              }`}
            >
              {chain.reason}
            </span>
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