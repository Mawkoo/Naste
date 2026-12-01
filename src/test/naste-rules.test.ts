import { describe, expect, it } from "vitest";

import { deriveBatches, findBatch } from "@/lib/naste/batches";
import { buildChain, verifyChain } from "@/lib/naste/hash";
import {
  canReceive,
  canSend,
  needsAudit,
  validateBatchId,
  validateWeights,
} from "@/lib/naste/rules";
import { SAMPLE_DRAFTS } from "@/lib/naste/seed";

describe("aturan batch", () => {
  it("menolak ID batch yang sudah dipakai", () => {
    expect(validateBatchId("PET-001", ["PET-001"])).not.toBeNull();
    expect(validateBatchId("PET-002", ["PET-001"])).toBeNull();
  });

  it("menolak berat keluar yang melebihi berat masuk", () => {
    expect(validateWeights(100, 100.01, "")).not.toBeNull();
    expect(validateWeights(100, 100, "")).toBeNull();
  });

  it("mewajibkan alasan saat ada susut", () => {
    expect(validateWeights(100, 95, "  ")).not.toBeNull();
    expect(validateWeights(100, 95, "Label dilepas")).toBeNull();
  });

  it("menandai Perlu audit hanya saat susut di atas 30%", () => {
    expect(needsAudit(100, 30)).toBe(false);
    expect(needsAudit(100, 30.01)).toBe(true);
  });
});

describe("data contoh PET-001 sampai FLK-001", () => {
  it("menutup PET-001 dan menghasilkan FLK-001 80 kg", async () => {
    const batches = deriveBatches(await buildChain(SAMPLE_DRAFTS));
    const pet = findBatch(batches, "PET-001");
    const flake = findBatch(batches, "FLK-001");
    expect(pet?.status).toBe("DITUTUP");
    expect(flake?.weight).toBe(80);
    expect(flake?.parentId).toBe("PET-001");
    expect(pet?.needsAudit).toBe(false);
  });

  it("tidak mengizinkan batch PENDING atau DITUTUP dikirim lagi", async () => {
    const pending = deriveBatches(await buildChain(SAMPLE_DRAFTS.slice(0, 2)))[0]!;
    expect(pending.status).toBe("PENDING");
    expect(canSend(pending, "BANK_SAMPAH")).toBe(false);
    const closed = deriveBatches(await buildChain(SAMPLE_DRAFTS))[0]!;
    expect(canSend(closed, "PENGEPUL")).toBe(false);
  });

  it("menganggap serah terima sah hanya setelah penerima mengonfirmasi", async () => {
    const sent = deriveBatches(await buildChain(SAMPLE_DRAFTS.slice(0, 2)))[0]!;
    expect(sent.holder).toBe("BS-01");
    expect(canReceive(sent, "PENGEPUL")).toBe(true);
    expect(canSend(sent, "PENGEPUL")).toBe(false);
    const received = deriveBatches(await buildChain(SAMPLE_DRAFTS.slice(0, 3)))[0]!;
    expect(received.holder).toBe("PG-01");
    expect(canSend(received, "PENGEPUL")).toBe(true);
  });
});

describe("rantai hash", () => {
  it("memakai GENESIS untuk event pertama dan hash heksadesimal tanpa 0x", async () => {
    const events = await buildChain(SAMPLE_DRAFTS);
    expect(events[0]!.prevHash).toBe("GENESIS");
    expect(events[1]!.prevHash).toBe(events[0]!.hash);
    for (const e of events) expect(e.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("cocok untuk rantai yang tidak diubah", async () => {
    const rows = await verifyChain(await buildChain(SAMPLE_DRAFTS));
    expect(rows.every((r) => r.hashOk && r.linkOk)).toBe(true);
  });

  it("tidak cocok setelah berat satu event diubah", async () => {
    const events = await buildChain(SAMPLE_DRAFTS);
    events[3] = { ...events[3]!, weightOut: 99 };
    const rows = await verifyChain(events);
    expect(rows[3]!.hashOk).toBe(false);
  });

  it("sambungan putus setelah satu event dihapus", async () => {
    const events = await buildChain(SAMPLE_DRAFTS);
    events.splice(2, 1);
    const rows = await verifyChain(events);
    expect(rows[2]!.linkOk).toBe(false);
  });
});
