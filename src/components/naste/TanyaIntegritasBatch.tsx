import { Bot, Info, Lock, Search, Send, Wrench } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Batch } from "@/lib/naste/types";

import { Badge, btnPrimary, btnSecondary, inputClass } from "./ui";

interface JejakToolItem {
  tool: string;
  ringkasan: string;
}

interface SumberCatatanItem {
  id: string;
  judul: string;
  sumber: string;
}

interface AgentResponse {
  ok: boolean;
  jawaban?: string;
  jejakTool?: JejakToolItem[];
  sumberCatatan?: SumberCatatanItem[];
  putaran?: number;
  error?: string;
}

function bersihkanMarkdown(teks: string): string {
  return String(teks || "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/```/g, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^-{3,}$/gm, "")
    .replace(/`/g, "")
    .trim();
}

const CONTOH_PERTANYAAN = [
  "Apakah bukti on-chain batch ini cocok dan tidak dimanipulasi?",
  "Apakah susut berat batch ini aman menurut aturan mass balance?",
  "Apakah batch ini bisa dipastikan asli secara fisik?",
];

export function TanyaIntegritasBatch({
  batch,
  batches,
}: {
  batch?: Batch;
  batches?: Batch[];
}) {

  const daftarBatch = useMemo(
    () => batches ?? (batch ? [batch] : []),
    [batches, batch],
 );
  const [selectedId, setSelectedId] = useState<string>(daftarBatch[0]?.id ?? "");
  const [pertanyaan, setPertanyaan] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasil, setHasil] = useState<AgentResponse | null>(null);

  useEffect(() => {
    if (batch) {
        setSelectedId(batch.id);
        setHasil(null);
        setError(null);
    }
    }, [batch?.id]);

    useEffect(() => {
    const pertama = daftarBatch[0];
    if (!batch && pertama && !daftarBatch.some((b) => b.id === selectedId)) {
        setSelectedId(pertama.id);
    }
    }, [batch, daftarBatch, selectedId]);

  const activeBatch = daftarBatch.find((b) => b.id === selectedId) ?? daftarBatch[0];
  const belumDijangkarkan =
    activeBatch !== undefined && activeBatch.events.every((ev) => !ev.txSignature);

  async function kirimPertanyaan(teksTanya: string) {
    const bersih = teksTanya.trim();
    if (!bersih || loading) return;

    setLoading(true);
    setError(null);

    const minimalBatchData = activeBatch
      ? {
          batchId: activeBatch.id,
          kind: activeBatch.kind,
          weight: activeBatch.weight,
          holder: activeBatch.holder,
          status: activeBatch.status,
          needsAudit: activeBatch.needsAudit,
          events: activeBatch.events.map((ev) => ({
            id: ev.id,
            batchId: ev.batchId,
            type: ev.type,
            weightIn: ev.weightIn,
            weightOut: ev.weightOut,
            loss: ev.loss,
            reason: ev.reason,
            from: ev.from,
            to: ev.to,
            timestamp: ev.timestamp,
            prevHash: ev.prevHash,
            hash: ev.hash,
            anchorStatus: ev.anchorStatus,
            txSignature: ev.txSignature ?? null,
            outputBatchId: ev.outputBatchId,
          })),
        }
      : null;

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pertanyaan: bersih,
          batchData: minimalBatchData,
        }),
      });

      const data = (await res.json()) as AgentResponse;
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Gagal mendapatkan jawaban dari server AI.");
        setHasil(null);
      } else {
        setHasil({
          ...data,
          jawaban: bersihkanMarkdown(data.jawaban ?? ""),
        });
      }
    } catch {
      setError(
        "Tidak dapat terhubung ke server AI (127.0.0.1:3001). Pastikan perintah 'npm run server' sudah dijalankan.",
      );
      setHasil(null);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void kirimPertanyaan(pertanyaan);
  }

  return (
    <section
      aria-labelledby="ai-integrity-title"
      className="rounded-md border border-border bg-card p-4 md:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Bot aria-hidden className="size-4"/>
          </span>
          <div>
            <h2 id="ai-integrity-title" className="text-base font-bold">
              Tanya integritas batch
            </h2>
            <p className="text-xs text-muted-foreground">
              Asisten AI Audit NASTE (verifikasi Memo Devnet + aturan sistem)
            </p>
          </div>
        </div>
        {activeBatch ? (
          <Badge tone={belumDijangkarkan ? "warning" : "success"}>
            {activeBatch.id} · {belumDijangkarkan ? "Belum dijangkarkan" : "Memiliki bukti Devnet"}
          </Badge>
        ) : null}
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-md border border-border bg-muted/50 p-2.5 text-xs text-muted-foreground">
        <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0 text-primary"/>
        <span>
          <strong>Perlindungan Privasi (UU PDP):</strong> Hanya metadata pseudonim (ID batch, kode
          mitra <span className="font-mono">BS-01/PG-01/FD-01</span>, berat, hash SHA-256, dan{" "}
          <span className="font-mono">txSignature</span>) yang dikirim ke AI. Nama asli mitra,
          foto bukti, dan lokasi tidak pernah dikirim.
        </span>
      </div>

      {!batch && daftarBatch.length > 0 ? (
        <div className="mt-3">
          <label htmlFor="ai-batch-select" className="block text-xs font-semibold text-foreground">
            Pilih batch yang ingin diperiksa AI
          </label>
          <select
            id="ai-batch-select"
            className={`${inputClass} mt-1 max-w-sm`}
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setHasil(null);
              setError(null);
            }}
          >
            {daftarBatch.map((b) => (
              <option key={b.id} value={b.id}>
                {b.id} · {b.kind} · {b.weight} kg ({b.status})
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {belumDijangkarkan && activeBatch ? (
        <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
          <Info aria-hidden className="mt-0.5 size-3.5 shrink-0"/>
          <span>
            Batch <strong>{activeBatch.id}</strong> belum memiliki event yang dijangkarkan ke
            Solana Devnet (masih catatan lokal / data contoh). Anda tetap bisa bertanya, dan AI
            akan melaporkan bahwa bukti on-chain belum tersedia.
          </span>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {CONTOH_PERTANYAAN.map((contoh) => (
          <button
            key={contoh}
            type="button"
            disabled={loading}
            className={`${btnSecondary} !min-h-8 !px-2.5 !py-1 !text-xs`}
            onClick={() => {
              setPertanyaan(contoh);
              void kirimPertanyaan(contoh);
            }}
          >
            {contoh}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          className={`${inputClass} flex-1`}
          placeholder="Tanyakan integritas hash, bukti Memo Devnet, atau susut batch ini…"
          value={pertanyaan}
          maxLength={500}
          onChange={(e) => setPertanyaan(e.target.value)}
        />
        <button
          type="submit"
          className={`${btnPrimary} inline-flex shrink-0 items-center justify-center gap-1.5`}
          disabled={loading || pertanyaan.trim() === ""}
        >
          <Send aria-hidden className="size-4"/>
          {loading ? "Memeriksa…" : "Tanya AI"}
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-3 rounded-md bg-destructive/10 p-3 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {hasil && hasil.ok ? (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Wrench aria-hidden className="size-3.5"/>
              Jejak eksekusi tool ({hasil.putaran ?? 1} putaran)
            </p>
            {hasil.jejakTool && hasil.jejakTool.length > 0 ? (
              <ul className="mt-1.5 space-y-1">
                {hasil.jejakTool.map((j, idx) => (
                  <li
                    key={`${j.tool}-${idx}`}
                    className="rounded border border-border bg-muted/40 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-mono font-semibold text-primary">{j.tool}</span>:{" "}
                    <span className="text-foreground">{j.ringkasan}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Tidak ada tool yang dipanggil (pertanyaan dijawab atau ditolak langsung oleh aturan
                sistem).
              </p>
            )}
          </div>

          <div className="rounded-md border border-border bg-background p-3.5">
            <p className="mb-1.5 text-xs font-semibold text-primary">Jawaban Asisten Audit</p>
            <div className="whitespace-pre-line text-sm leading-relaxed text-foreground">
              {hasil.jawaban}
            </div>
          </div>

          {hasil.sumberCatatan && hasil.sumberCatatan.length > 0 ? (
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Search aria-hidden className="size-3.5"/>
                Sumber catatan aturan yang dirujuk
              </p>
              <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                {hasil.sumberCatatan.map((s) => (
                  <li
                    key={s.id}
                    className="rounded border border-border bg-muted/30 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-mono font-bold text-foreground">{s.id}</span> —{" "}
                    <span className="font-medium">{s.judul}</span>
                    <span className="block text-[11px] text-muted-foreground">{s.sumber}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}