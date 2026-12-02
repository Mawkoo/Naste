import { needsAudit } from "./rules";
import type { Batch, LedgerEvent } from "./types";

/** Batches are never stored: their state is always derived from the event list. */
export function deriveBatches(events: readonly LedgerEvent[]): Batch[] {
  const map = new Map<string, Batch>();

  const ensure = (id: string, e: LedgerEvent, kind: Batch["kind"]): Batch => {
    let batch = map.get(id);
    if (!batch) {
      batch = {
        id,
        kind,
        weight: e.weightOut,
        holder: e.to,
        status: "AKTIF",
        pendingTo: null,
        parentId: null,
        childIds: [],
        needsAudit: false,
        sample: e.sample,
        events: [],
      };
      map.set(id, batch);
    }
    return batch;
  };

  for (const e of events) {
    const batch = ensure(e.batchId, e, "PET");
    batch.events.push(e);
    if (needsAudit(e.weightIn, e.loss)) batch.needsAudit = true;

    if (e.type === "COLLECTED") {
      batch.weight = e.weightOut;
      batch.holder = e.to;
    } else if (e.type === "TRANSFERRED") {
      batch.weight = e.weightOut;
      batch.holder = e.from;
      batch.status = "PENDING";
      batch.pendingTo = e.to;
    } else if (e.type === "RECEIVED") {
      batch.weight = e.weightOut;
      batch.holder = e.to;
      batch.status = "AKTIF";
      batch.pendingTo = null;
    } else if (e.type === "SPLIT") {
      batch.status = "DITUTUP";
      batch.pendingTo = null;
      for (const out of e.splitOutputs ?? []) {
        const child = ensure(out.id, e, "PET");
        child.kind = "PET";
        child.weight = out.weight;
        child.holder = e.to;
        child.status = "AKTIF";
        child.pendingTo = null;
        child.parentId = batch.id;
        child.parentIds = [batch.id];
        child.events.push(e);
        if (!batch.childIds.includes(child.id)) batch.childIds.push(child.id);
      }
    } else if (e.type === "MERGED") {
      batch.kind = "PET";
      batch.weight = e.weightOut;
      batch.holder = e.to;
      batch.status = "AKTIF";
      batch.pendingTo = null;
      const sources = e.mergedFrom ?? [];
      batch.parentId = sources[0] ?? null;
      batch.parentIds = [...sources];
      for (const srcId of sources) {
        const src = map.get(srcId);
        if (src) {
          src.status = "DITUTUP";
          src.pendingTo = null;
          src.events.push(e);
          if (!src.childIds.includes(batch.id)) src.childIds.push(batch.id);
        }
      }
    } else {
      batch.status = "DITUTUP";
      batch.pendingTo = null;
      if (e.outputBatchId) {
        const child = ensure(e.outputBatchId, e, "FLAKE");
        child.kind = "FLAKE";
        child.weight = e.weightOut;
        child.holder = e.to;
        child.parentId = batch.id;
        child.events.push(e);
        if (!batch.childIds.includes(child.id)) batch.childIds.push(child.id);
      }
    }
  }
  return [...map.values()];
}

export function findBatch(batches: readonly Batch[], id: string): Batch | undefined {
  return batches.find((b) => b.id === id);
}

/** Oldest ancestor first, ending with the batch itself. */
export function ancestry(batches: readonly Batch[], id: string): Batch[] {
  const chain: Batch[] = [];
  let current = findBatch(batches, id);
  while (current && !chain.includes(current)) {
    chain.unshift(current);
    current = current.parentId ? findBatch(batches, current.parentId) : undefined;
  }
  return chain;
}
