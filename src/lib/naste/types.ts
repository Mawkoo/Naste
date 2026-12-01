export type Role = "BANK_SAMPAH" | "PENGEPUL" | "FASILITAS" | "AUDITOR";

export type EventType =
  | "COLLECTED"
  | "TRANSFERRED"
  | "RECEIVED"
  | "PROCESSED"
  | "SPLIT"
  | "MERGED";

export const GENESIS = "GENESIS";

/** One immutable ledger record. Only pseudonymous partner IDs appear in `from` / `to`. */
export interface LedgerEvent {
  id: string;
  batchId: string;
  type: EventType;
  /** kg */
  weightIn: number;
  /** kg */
  weightOut: number;
  /** kg */
  loss: number;
  reason: string;
  from: string;
  to: string;
  /** ISO 8601 */
  timestamp: string;
  // --- everything below is NOT part of the hashed payload ---
  prevHash: string;
  hash: string;
  anchorStatus: "BELUM_DIJANGKARKAN" | "TERCATAT" | "PENDING_TTD";
  txSignature?: string | null;
  pendingTxBase64?: string | null;
  /** Batch created by a PROCESSED event (the flake batch). */
  outputBatchId: string | null;
  /** Daftar sub-batch hasil pemecahan (event SPLIT). */
  splitOutputs?: { id: string; weight: number }[] | null;
  /** Daftar ID batch asal yang digabung (event MERGED). */
  mergedFrom?: string[] | null;
  /** SHA-256 of an attached photo; the photo itself is never stored. */
  photoHash: string | null;
  /** True for the seeded example data. */
  sample: boolean;
}

export type EventDraft = Omit<LedgerEvent, "id" | "hash" | "prevHash" | "anchorStatus"> & {
  anchorStatus?: LedgerEvent["anchorStatus"];
};

export type BatchStatus = "AKTIF" | "PENDING" | "DITUTUP";

export interface Batch {
  id: string;
  kind: "PET" | "FLAKE";
  weight: number;
  holder: string;
  status: BatchStatus;
  pendingTo: string | null;
  parentId: string | null;
  parentIds?: string[];
  childIds: string[];
  needsAudit: boolean;
  sample: boolean;
  events: LedgerEvent[];
}