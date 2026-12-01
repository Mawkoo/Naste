import type { OnChainVerifyResult } from "./solana";
import { GENESIS, type EventDraft, type LedgerEvent } from "./types";

type HashedFields = Pick<
  LedgerEvent,
  | "id"
  | "batchId"
  | "type"
  | "weightIn"
  | "weightOut"
  | "loss"
  | "reason"
  | "from"
  | "to"
  | "timestamp"
>;

/** Lowercase hex SHA-256, no 0x prefix. Uses Web Crypto, so call it in the browser only. */
export async function sha256Hex(input: string | ArrayBuffer): Promise<string> {
  const data = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The exact event data that is hashed. hash, prevHash and anchor status are left out on purpose. */
export function canonicalPayload(e: HashedFields): string {
  return JSON.stringify([
    e.id,
    e.batchId,
    e.type,
    e.weightIn,
    e.weightOut,
    e.loss,
    e.reason,
    e.from,
    e.to,
    e.timestamp,
  ]);
}

export function computeEventHash(e: HashedFields, prevHash: string): Promise<string> {
  return sha256Hex(`${canonicalPayload(e)}|${prevHash}`);
}

export function nextEventId(events: readonly LedgerEvent[]): string {
  let max = 0;
  for (const e of events) {
    const n = Number(e.id.replace(/^EV-/, ""));
    if (Number.isInteger(n) && n > max) max = n;
  }
  return `EV-${String(max + 1).padStart(4, "0")}`;
}

/** Appends a draft to the chain and returns the new event (does not mutate `events`). */
export async function buildEvent(
  events: readonly LedgerEvent[],
  draft: EventDraft,
): Promise<LedgerEvent> {
  const last = events[events.length - 1];
  const prevHash = last ? last.hash : GENESIS;
  const id = nextEventId(events);
  const hash = await computeEventHash({ ...draft, id }, prevHash);
  return {
    ...draft,
    id,
    prevHash,
    hash,
    anchorStatus: draft.anchorStatus ?? "BELUM_DIJANGKARKAN",
    txSignature: draft.txSignature ?? null,
  };
}

export async function buildChain(drafts: readonly EventDraft[]): Promise<LedgerEvent[]> {
  const events: LedgerEvent[] = [];
  for (const draft of drafts) events.push(await buildEvent(events, draft));
  return events;
}

export interface VerifyRow {
  eventId: string;
  /** Recomputed hash equals the stored hash. */
  hashOk: boolean;
  /** prevHash equals the stored hash of the event before it (GENESIS for the first). */
  linkOk: boolean;
  recomputed: string;
  /** Hasil pencocokan dengan Memo di Solana Devnet (diisi saat Auditor memverifikasi). */
  onChain?: OnChainVerifyResult;
}

export async function verifyChain(events: readonly LedgerEvent[]): Promise<VerifyRow[]> {
  const rows: VerifyRow[] = [];
  let expectedPrev = GENESIS;
  for (const e of events) {
    const recomputed = await computeEventHash(e, e.prevHash);
    rows.push({
      eventId: e.id,
      hashOk: recomputed === e.hash,
      linkOk: e.prevHash === expectedPrev,
      recomputed,
    });
    expectedPrev = e.hash;
  }
  return rows;
}