import { deriveBatches, findBatch } from "./batches";
import {
  PARTNER_ID,
  canCreate,
  canProcess,
  canReceive,
  canSend,
  lossOf,
  sendTarget,
  validateBatchId,
  validateWeights,
} from "./rules";
import { StoreError, appendEvent } from "./store";
import type { Batch, EventDraft, LedgerEvent, Role } from "./types";

class RuleError extends Error {}

export type ActionResult = { ok: true; event: LedgerEvent } | { ok: false; error: string };

async function run(build: (batches: Batch[]) => EventDraft): Promise<ActionResult> {
  try {
    const event = await appendEvent((events) => build(deriveBatches(events)));
    return { ok: true, event };
  } catch (error) {
    if (error instanceof RuleError || error instanceof StoreError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Catatan tidak dapat disimpan. Coba lagi." };
  }
}

function requireBatch(batches: Batch[], id: string): Batch {
  const batch = findBatch(batches, id);
  if (!batch) throw new RuleError(`Batch ${id} tidak ditemukan.`);
  return batch;
}

function check(message: string | null) {
  if (message) throw new RuleError(message);
}

const now = () => new Date().toISOString();

export function createBatch(
  role: Role,
  input: { id: string; weight: number; photoHash: string | null },
): Promise<ActionResult> {
  return run((batches) => {
    if (!canCreate(role)) throw new RuleError("Peran ini tidak dapat membuat batch.");
    check(validateBatchId(input.id, batches.map((b) => b.id)));
    const me = PARTNER_ID[role];
    return {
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
    };
  });
}

export function sendBatch(
  role: Role,
  input: { batchId: string; weightOut: number; reason: string; photoHash: string | null },
): Promise<ActionResult> {
  return run((batches) => {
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
    return {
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
    };
  });
}

export function confirmReceive(role: Role, input: { batchId: string }): Promise<ActionResult> {
  return run((batches) => {
    const batch = requireBatch(batches, input.batchId);
    if (!canReceive(batch, role)) {
      throw new RuleError("Tidak ada kiriman batch ini yang menunggu konfirmasi peran ini.");
    }
    return {
      batchId: batch.id,
      type: "RECEIVED",
      weightIn: batch.weight,
      weightOut: batch.weight,
      loss: 0,
      reason: "",
      from: batch.holder,
      to: PARTNER_ID[role],
      timestamp: now(),
      outputBatchId: null,
      photoHash: null,
      sample: false,
    };
  });
}

export function processBatch(
  role: Role,
  input: {
    batchId: string;
    outputId: string;
    weightOut: number;
    reason: string;
    photoHash: string | null;
  },
): Promise<ActionResult> {
  return run((batches) => {
    const batch = requireBatch(batches, input.batchId);
    if (!canProcess(batch, role)) {
      throw new RuleError("Batch ini tidak dapat diproses oleh peran ini.");
    }
    check(validateBatchId(input.outputId, batches.map((b) => b.id)));
    check(validateWeights(batch.weight, input.weightOut, input.reason));
    const me = PARTNER_ID[role];
    return {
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
    };
  });
}
