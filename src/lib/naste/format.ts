import type { BatchStatus, EventType } from "./types";

export function formatKg(n: number): string {
  return `${n.toLocaleString("id-ID", { maximumFractionDigits: 2 })} kg`;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export function shortHash(hash: string): string {
  return hash.length > 16 ? `${hash.slice(0, 8)}…${hash.slice(-8)}` : hash;
}

export const EVENT_LABEL: Record<EventType, string> = {
  COLLECTED: "Batch dibuat",
  TRANSFERRED: "Dikirim",
  RECEIVED: "Diterima",
  PROCESSED: "Diproses jadi flake",
  SPLIT: "Dipecah (Split)",
  MERGED: "Digabung (Merged)",
};

export const STATUS_LABEL: Record<BatchStatus, string> = {
  AKTIF: "AKTIF",
  PENDING: "PENDING",
  DITUTUP: "DITUTUP",
};
