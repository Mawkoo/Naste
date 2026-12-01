import type { Batch, Role } from "./types";

/** Pseudonymous partner ID per role. Real partner names never enter the data. */
export const PARTNER_ID: Record<Role, string> = {
  BANK_SAMPAH: "BS-01",
  PENGEPUL: "PG-01",
  FASILITAS: "FD-01",
  AUDITOR: "AUD-01",
};

/** Alamat wallet Devnet terdaftar per mitra operasional. Auditor bersifat read-only. */
export const PARTNER_WALLET: Record<Role, string> = {
  BANK_SAMPAH: "GAFHZkvkseevcA1QKhrnxgi9mr6LtizjK8wYA2KLmEvf",
  PENGEPUL: "GAFHZkvkseevcA1QKhrnxgi9mr6LtizjK8wYA2KLmEvf",
  FASILITAS: "GAFHZkvkseevcA1QKhrnxgi9mr6LtizjK8wYA2KLmEvf",
  AUDITOR: "",
};

export const ROLE_LABEL: Record<Role, string> = {
  BANK_SAMPAH: "Bank Sampah",
  PENGEPUL: "Pengepul",
  FASILITAS: "Fasilitas Daur Ulang",
  AUDITOR: "Auditor",
};

export const ROLES: Role[] = ["BANK_SAMPAH", "PENGEPUL", "FASILITAS", "AUDITOR"];

export const AUDIT_LOSS_RATIO = 0.3;
export const MAX_WEIGHT_KG = 100_000;
export const MAX_REASON_LENGTH = 200;

export function walletForPartnerId(partnerId: string): string {
  const role = ROLES.find((r) => PARTNER_ID[r] === partnerId);
  return role ? PARTNER_WALLET[role] : "";
}

export function checkPartnerWallet(
  role: Role,
  connectedAddress: string | null | undefined,
): { ok: true } | { ok: false; error: string } {
  const registered = PARTNER_WALLET[role];
  if (!registered) return { ok: true };
  if (!connectedAddress) {
    return {
      ok: false,
      error: `Hubungkan dompet Phantom untuk peran ${ROLE_LABEL[role]} terlebih dahulu.`,
    };
  }
  if (connectedAddress !== registered) {
    return {
      ok: false,
      error: `Wallet tidak cocok! ${ROLE_LABEL[role]} terdaftar dengan ${registered.slice(0, 4)}…${registered.slice(-4)}, sedangkan yang terhubung ${connectedAddress.slice(0, 4)}…${connectedAddress.slice(-4)}.`,
    };
  }
  return { ok: true };
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Parses a weight typed by a user ("95", "95,5"). Returns an error message when unusable. */
export function parseWeight(raw: string): { value: number } | { error: string } {
  const text = raw.trim().replace(",", ".");
  if (text === "") return { error: "Berat wajib diisi." };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return { error: "Berat harus angka dengan paling banyak 2 desimal." };
  }
  const value = Number(text);
  if (!(value > 0)) return { error: "Berat harus lebih dari 0 kg." };
  if (value > MAX_WEIGHT_KG) return { error: `Berat paling banyak ${MAX_WEIGHT_KG} kg.` };
  return { value };
}

export function validateBatchId(id: string, existingIds: readonly string[]): string | null {
  if (id === "") return "ID batch wajib diisi.";
  if (id.length < 3 || id.length > 20) return "ID batch harus 3–20 karakter.";
  if (!/^[A-Z0-9]+(-[A-Z0-9]+)*$/.test(id)) {
    return "ID batch hanya boleh huruf kapital, angka, dan tanda hubung (contoh: PET-002).";
  }
  if (existingIds.includes(id)) return `ID batch ${id} sudah dipakai.`;
  return null;
}

export function lossOf(weightIn: number, weightOut: number): number {
  return round2(weightIn - weightOut);
}

/** Output may not exceed input, and any loss needs a reason. */
export function validateWeights(weightIn: number, weightOut: number, reason: string): string | null {
  if (weightOut > weightIn) return "Berat keluar tidak boleh melebihi berat masuk.";
  if (reason.length > MAX_REASON_LENGTH) {
    return `Alasan paling banyak ${MAX_REASON_LENGTH} karakter.`;
  }
  if (lossOf(weightIn, weightOut) > 0 && reason.trim() === "") {
    return "Susut wajib diberi alasan.";
  }
  return null;
}

/** Loss above 30% of the input weight is flagged "Perlu audit". */
export function needsAudit(weightIn: number, loss: number): boolean {
  return weightIn > 0 && loss / weightIn > AUDIT_LOSS_RATIO;
}

/** Where a role hands batches over to; null when the role never sends. */
export function sendTarget(role: Role): string | null {
  if (role === "BANK_SAMPAH") return PARTNER_ID.PENGEPUL;
  if (role === "PENGEPUL") return PARTNER_ID.FASILITAS;
  return null;
}

export function canCreate(role: Role): boolean {
  return role === "BANK_SAMPAH";
}

/** A batch already sent (PENDING) or processed (DITUTUP) cannot be sent again. */
export function canSend(batch: Batch, role: Role): boolean {
  return (
    sendTarget(role) !== null &&
    batch.kind === "PET" &&
    batch.status === "AKTIF" &&
    batch.holder === PARTNER_ID[role]
  );
}

/** A handover only counts once the recipient confirms it. */
export function canReceive(batch: Batch, role: Role): boolean {
  return batch.status === "PENDING" && batch.pendingTo === PARTNER_ID[role];
}

export function canProcess(batch: Batch, role: Role): boolean {
  return (
    role === "FASILITAS" &&
    batch.kind === "PET" &&
    batch.status === "AKTIF" &&
    batch.holder === PARTNER_ID.FASILITAS
  );
}

export function canSplit(batch: Batch, role: Role): boolean {
  return (
    role === "PENGEPUL" &&
    batch.kind === "PET" &&
    batch.status === "AKTIF" &&
    batch.holder === PARTNER_ID.PENGEPUL
  );
}

export function canMerge(role: Role): boolean {
  return role === "PENGEPUL";
}