import { deriveBatches, findBatch } from "./batches";
import { buildEvent } from "./hash";
import {
  PARTNER_ID,
  canCreate,
  canProcess,
  canReceive,
  canSend,
  checkPartnerWallet,
  lossOf,
  sendTarget,
  validateBatchId,
  validateWeights,
  walletForPartnerId,
} from "./rules";
import {
  anchorSingleMemo,
  completeDualMemo,
  createPartialDualMemo,
  formatMemoPayload,
  type SolanaSignerContext,
} from "./solana";
import {
  StoreError,
  appendBuiltEvent,
  finalizeDualTransfer,
  reload,
} from "./store";
import type { Batch, LedgerEvent, Role } from "./types";

class RuleError extends Error {}

export type ActionResult = { ok: true; event: LedgerEvent } | { ok: false; error: string };

function requireBatch(batches: Batch[], id: string): Batch {
  const batch = findBatch(batches, id);
  if (!batch) throw new RuleError(`Batch ${id} tidak ditemukan.`);
  return batch;
}

function check(message: string | null) {
  if (message) throw new RuleError(message);
}

const now = () => new Date().toISOString();

export async function createBatch(
  role: Role,
  input: { id: string; weight: number; photoHash: string | null },
  solana: SolanaSignerContext,
): Promise<ActionResult> {
  try {
    const walletCheck = checkPartnerWallet(role, solana.publicKey?.toBase58());
    if (!walletCheck.ok) throw new RuleError(walletCheck.error);

    const events = await reload();
    const batches = deriveBatches(events);
    if (!canCreate(role)) throw new RuleError("Peran ini tidak dapat membuat batch.");
    check(validateBatchId(input.id, batches.map((b) => b.id)));

    const me = PARTNER_ID[role];
    const built = await buildEvent(events, {
      batchId: input.id,
      type: "COLLECTED",
      weightIn: input.weight,
      weightOut: input.weight,
      loss: 0,
      reason: "",
      from: me,
      to: me,
      timestamp: now(),
      outputBatchId: null,
      photoHash: input.photoHash,
      sample: false,
    });

    const signature = await anchorSingleMemo(solana, formatMemoPayload(built));
    const saved = await appendBuiltEvent({
      ...built,
      anchorStatus: "TERCATAT",
      txSignature: signature,
    });
    return { ok: true, event: saved };
  } catch (error) {
    if (error instanceof RuleError || error instanceof StoreError) {
      return { ok: false, error: error.message };
    }
    const msg = error instanceof Error ? error.message : "Transaksi Solana gagal.";
    return { ok: false, error: msg };
  }
}

export async function sendBatch(
  role: Role,
  input: { batchId: string; weightOut: number; reason: string; photoHash: string | null },
  solana: SolanaSignerContext,
): Promise<ActionResult> {
  try {
    const walletCheck = checkPartnerWallet(role, solana.publicKey?.toBase58());
    if (!walletCheck.ok) throw new RuleError(walletCheck.error);

    const events = await reload();
    const batches = deriveBatches(events);
    const batch = requireBatch(batches, input.batchId);
    const target = sendTarget(role);
    if (!target || !canSend(batch, role)) {
      throw new RuleError(
        batch.status === "AKTIF"
          ? "Peran ini tidak dapat mengirim batch ini."
          : `Batch berstatus ${batch.status} tidak bisa dikirim lagi.`,
      );
    }
    check(validateWeights(batch.weight, input.weightOut, input.reason));

    const recipientWallet = walletForPartnerId(target);
    if (!recipientWallet) {
      throw new RuleError(`Alamat wallet untuk mitra tujuan (${target}) belum diatur.`);
    }

    const built = await buildEvent(events, {
      batchId: batch.id,
      type: "TRANSFERRED",
      weightIn: batch.weight,
      weightOut: input.weightOut,
      loss: lossOf(batch.weight, input.weightOut),
      reason: input.reason.trim(),
      from: PARTNER_ID[role],
      to: target,
      timestamp: now(),
      outputBatchId: null,
      photoHash: input.photoHash,
      sample: false,
    });

    const pendingTxBase64 = await createPartialDualMemo(
      solana,
      recipientWallet,
      formatMemoPayload(built),
    );

    const saved = await appendBuiltEvent({
      ...built,
      anchorStatus: "PENDING_TTD",
      txSignature: null,
      pendingTxBase64,
    });
    return { ok: true, event: saved };
  } catch (error) {
    if (error instanceof RuleError || error instanceof StoreError) {
      return { ok: false, error: error.message };
    }
    const msg = error instanceof Error ? error.message : "Gagal menandatangani transaksi kirim.";
    return { ok: false, error: msg };
  }
}

export async function confirmReceive(
  role: Role,
  input: { batchId: string },
  solana: SolanaSignerContext,
): Promise<ActionResult> {
  try {
    const walletCheck = checkPartnerWallet(role, solana.publicKey?.toBase58());
    if (!walletCheck.ok) throw new RuleError(walletCheck.error);

    const events = await reload();
    const batches = deriveBatches(events);
    const batch = requireBatch(batches, input.batchId);
    if (!canReceive(batch, role)) {
      throw new RuleError("Tidak ada kiriman batch ini yang menunggu konfirmasi peran ini.");
    }

    const pendingTransfer = [...batch.events]
      .reverse()
      .find((e) => e.type === "TRANSFERRED" && e.pendingTxBase64);

    if (!pendingTransfer || !pendingTransfer.pendingTxBase64) {
      throw new RuleError(
        "Transaksi sebagian dari pengirim tidak ditemukan. Pastikan pengiriman dibuat dengan dompet Phantom.",
      );
    }

    const signature = await completeDualMemo(solana, pendingTransfer.pendingTxBase64);

    const receivedEvent = await buildEvent(events, {
      batchId: batch.id,
      type: "RECEIVED",
      weightIn: batch.weight,
      weightOut: batch.weight,
      loss: 0,
      reason: "",
      from: batch.holder,
      to: PARTNER_ID[role],
      timestamp: now(),
      anchorStatus: "TERCATAT",
      txSignature: signature,
      outputBatchId: null,
      photoHash: null,
      sample: false,
    });

    const saved = await finalizeDualTransfer(pendingTransfer.id, signature, receivedEvent);
    return { ok: true, event: saved };
  } catch (error) {
    if (error instanceof RuleError || error instanceof StoreError) {
      return { ok: false, error: error.message };
    }
    const msg = error instanceof Error ? error.message : "Konfirmasi terima di Solana gagal.";
    return { ok: false, error: msg };
  }
}

export async function processBatch(
  role: Role,
  input: {
    batchId: string;
    outputId: string;
    weightOut: number;
    reason: string;
    photoHash: string | null;
  },
  solana: SolanaSignerContext,
): Promise<ActionResult> {
  try {
    const walletCheck = checkPartnerWallet(role, solana.publicKey?.toBase58());
    if (!walletCheck.ok) throw new RuleError(walletCheck.error);

    const events = await reload();
    const batches = deriveBatches(events);
    const batch = requireBatch(batches, input.batchId);
    if (!canProcess(batch, role)) {
      throw new RuleError("Batch ini tidak dapat diproses oleh peran ini.");
    }
    check(validateBatchId(input.outputId, batches.map((b) => b.id)));
    check(validateWeights(batch.weight, input.weightOut, input.reason));

    const me = PARTNER_ID[role];
    const built = await buildEvent(events, {
      batchId: batch.id,
      type: "PROCESSED",
      weightIn: batch.weight,
      weightOut: input.weightOut,
      loss: lossOf(batch.weight, input.weightOut),
      reason: input.reason.trim(),
      from: me,
      to: me,
      timestamp: now(),
      outputBatchId: input.outputId,
      photoHash: input.photoHash,
      sample: false,
    });

    const signature = await anchorSingleMemo(solana, formatMemoPayload(built));
    const saved = await appendBuiltEvent({
      ...built,
      anchorStatus: "TERCATAT",
      txSignature: signature,
    });
    return { ok: true, event: saved };
  } catch (error) {
    if (error instanceof RuleError || error instanceof StoreError) {
      return { ok: false, error: error.message };
    }
    const msg = error instanceof Error ? error.message : "Transaksi Solana gagal.";
    return { ok: false, error: msg };
  }
}