import { useConnection } from "@solana/wallet-adapter-react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Info,
  Lock,
  Recycle,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { StatusBadges } from "@/components/naste/BatchCard";
import { EventTimeline } from "@/components/naste/EventTimeline";
import { ThemeToggle } from "@/components/naste/ThemeToggle";
import { TrackingRingkasBatch } from "@/components/naste/TrackingRingkasBatch";
import {
  Badge,
  StoreGate,
  btnPrimary,
  btnSecondary,
  linkClass,
} from "@/components/naste/ui";
import { ancestry, deriveBatches, findBatch } from "@/lib/naste/batches";
import { formatKg } from "@/lib/naste/format";
import { verifyChain, type VerifyRow } from "@/lib/naste/hash";
import { pageHead } from "@/lib/naste/head";
import { verifyEventOnChain } from "@/lib/naste/solana";
import type { Batch, LedgerEvent } from "@/lib/naste/types";

export const Route = createFileRoute("/cek/$batchId")({
  head: ({ params }) =>
    pageHead(
      `Verifikasi Publik ${params.batchId}`,
      `Hasil pemeriksaan integritas rantai hash dan bukti blockchain untuk batch ${params.batchId}.`,
    ),
  component: PublicBatchVerifyPage,
});

function PublicBatchVerifyPage() {
  const { batchId } = Route.useParams();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-8">
          <Link to="/cek" className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-highlight shadow-card">
              <Recycle className="size-6" aria-hidden />
            </span>
            <div>
              <span className="block text-xl font-extrabold tracking-[0.18em] text-primary">
                NASTE
              </span>
              <span className="block text-[11px] text-muted-foreground">
                Portal Verifikasi Publik
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link to="/login" className={`${btnSecondary} !min-h-10 !px-3 !text-xs`}>
              Portal Mitra
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 md:px-8">
        <div className="mb-5">
          <Link
            to="/cek"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            <span>Cari ID Batch lain</span>
          </Link>
        </div>

        <StoreGate>
          {(state) => {
            const batches = deriveBatches(state.events);
            const batch = findBatch(batches, batchId);

            if (!batch) {
              return (
                <div className="rounded-xl border border-border bg-card p-6 text-center">
                  <AlertTriangle
                    className="mx-auto size-10 text-destructive"
                    aria-hidden
                  />
                  <h1 className="mt-3 text-xl font-extrabold">
                    Batch <span className="font-mono">{batchId}</span> Tidak Ditemukan
                  </h1>
                  <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                    ID batch belum tercatat di sistem atau kode QR tidak valid. Periksa kembali
                    penulisan ID batch pada kemasan.
                  </p>
                  <Link to="/cek" className={`${btnPrimary} mt-5 inline-flex`}>
                    Kembali ke Pencarian Batch
                  </Link>
                </div>
              );
            }

            return (
              <PublicBatchReport
                batch={batch}
                batches={batches}
                allEvents={state.events}
              />
            );
          }}
        </StoreGate>
      </main>
    </div>
  );
}

function PublicBatchReport({
  batch,
  batches,
  allEvents,
}: {
  batch: Batch;
  batches: Batch[];
  allEvents: LedgerEvent[];
}) {
  const { connection } = useConnection();
  const [localRows, setLocalRows] = useState<VerifyRow[] | null>(null);
  const [chainRows, setChainRows] = useState<VerifyRow[] | null>(null);
  const [checkingChain, setCheckingChain] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);

  const lineage = useMemo(() => ancestry(batches, batch.id), [batches, batch.id]);
  const relevantIds = useMemo(() => {
    const ids = new Set<string>();
    for (const b of lineage) {
      for (const e of b.events) ids.add(e.id);
    }
    return ids;
  }, [lineage]);

  useEffect(() => {
    let active = true;
    void verifyChain(allEvents).then((rows) => {
      if (active) {
        setLocalRows(rows.filter((r) => relevantIds.has(r.eventId)));
        setChainRows(null);
      }
    });
    return () => {
      active = false;
    };
  }, [allEvents, relevantIds]);

  async function onCheckDevnet() {
    setCheckingChain(true);
    setChainError(null);
    try {
      const baseRows = await verifyChain(allEvents);
      const relevantEvents = allEvents.filter((e) => relevantIds.has(e.id));
      const results = await Promise.all(
        relevantEvents.map((ev) => verifyEventOnChain(connection, ev, allEvents)),
      );
      const enriched: VerifyRow[] = baseRows
        .filter((r) => relevantIds.has(r.eventId))
        .map((base) => {
          const idx = relevantEvents.findIndex((ev) => ev.id === base.eventId);
          const chainResult = idx >= 0 ? results[idx] : undefined;
          return chainResult ? { ...base, onChain: chainResult } : base;
        });
      setChainRows(enriched);
    } catch {
      setChainError("Gagal terhubung ke Solana Devnet. Coba beberapa saat lagi.");
    } finally {
      setCheckingChain(false);
    }
  }

  const activeRows = chainRows ?? localRows;
  const localBroken = activeRows ? activeRows.filter((r) => !r.hashOk || !r.linkOk).length : 0;
  const chainMismatch = chainRows
    ? chainRows.filter((r) => r.onChain?.status === "TIDAK_COCOK").length
    : 0;
  const chainMatched = chainRows
    ? chainRows.filter((r) => r.onChain?.status === "COCOK").length
    : 0;
  const chainUnanchored = chainRows
    ? chainRows.filter((r) => r.onChain?.status === "BELUM_DIJANGKARKAN").length
    : 0;

  const isTampered = localBroken > 0 || chainMismatch > 0;
  const anchoredSignatures = Array.from(
    new Set(
      batch.events
        .map((e) => e.txSignature)
        .filter((s): s is string => typeof s === "string" && s.length > 0),
    ),
  );

  return (
    <div className="space-y-6">
      {/* Banner Status Keaslian */}
      <section
        className={`rounded-xl border-2 p-5 ${
          isTampered
            ? "border-destructive bg-destructive/5"
            : "border-primary/40 bg-card"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {isTampered ? (
              <AlertTriangle className="mt-0.5 size-7 shrink-0 text-destructive" aria-hidden />
            ) : (
              <CheckCircle2 className="mt-0.5 size-7 shrink-0 text-primary" aria-hidden />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-mono text-2xl font-extrabold">{batch.id}</h1>
                <StatusBadges batch={batch} />
              </div>
              <p className="mt-1 text-sm font-medium text-foreground">
                {isTampered
                  ? "Peringatan: Terdeteksi ketidaksesuaian integritas data pada rantai riwayat batch ini."
                  : "Rantai hash SHA-256 lokal utuh dan tidak ditemukan perubahan data pasca-pencatatan."}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={checkingChain}
            onClick={() => void onCheckDevnet()}
            className={`${btnPrimary} inline-flex items-center gap-1.5`}
          >
            <ShieldCheck className="size-4" aria-hidden />
            <span>
              {checkingChain ? "Memeriksa Solana Devnet…" : "Cocokkan Bukti On-Chain"}
            </span>
          </button>
        </div>

        {chainError ? (
          <p className="mt-3 text-xs font-semibold text-destructive">{chainError}</p>
        ) : null}

        {chainRows ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background/80 p-3 text-xs">
            {chainMismatch > 0 || localBroken > 0 ? (
              <>
                <Badge tone="danger">Manipulasi Terdeteksi</Badge>
                <span>
                  {localBroken} hash lokal rusak · {chainMismatch} event tidak cocok dengan Memo
                  Solana Devnet.
                </span>
              </>
            ) : chainMatched > 0 ? (
              <>
                <Badge tone="success">Terverifikasi On-Chain</Badge>
                <span>
                  {chainMatched} dari {chainRows.length} event dalam silsilah batch ini cocok
                  dengan transaksi Memo di Solana Devnet
                  {chainUnanchored > 0 ? ` (${chainUnanchored} belum dijangkarkan)` : ""}.
                </span>
              </>
            ) : (
              <>
                <Badge tone="neutral">Belum Dijangkarkan</Badge>
                <span>
                  Hash lokal konsisten, tetapi event pada batch ini belum dijangkarkan ke Solana
                  Devnet.
                </span>
              </>
            )}
          </div>
        ) : null}
      </section>

      {/* Ringkasan Material */}
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-bold text-foreground">Ringkasan Material</h2>
        <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">Jenis Material</dt>
            <dd className="mt-0.5 text-base font-bold">
              {batch.kind === "FLAKE" ? "Flake PET" : "Plastik PET"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Berat Tercatat</dt>
            <dd className="mt-0.5 font-mono text-base font-bold">{formatKg(batch.weight)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Pemegang Terakhir</dt>
            <dd className="mt-0.5 font-mono text-base font-bold">{batch.holder}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Keseimbangan Massa</dt>
            <dd className="mt-0.5 text-base font-bold">
              {batch.needsAudit ? (
                <span className="text-destructive">Susut &gt; 30% (Perlu Audit)</span>
              ) : (
                <span className="text-primary">Aman (≤ 30%)</span>
              )}
            </dd>
          </div>
        </dl>

        {anchoredSignatures.length > 0 ? (
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-xs font-semibold text-muted-foreground">
              Bukti Transaksi Solana Explorer (Devnet):
            </p>
            <ul className="mt-1.5 flex flex-wrap gap-2">
              {anchoredSignatures.map((sig) => (
                <li key={sig}>
                  <a
                    href={`https://explorer.solana.com/tx/${sig}?cluster=devnet`}
                    target="_blank"
                    rel="noreferrer"
                    className={`${linkClass} inline-flex items-center gap-1 font-mono text-xs`}
                  >
                    <span>
                      {sig.slice(0, 8)}…{sig.slice(-8)}
                    </span>
                    <ExternalLink className="size-3" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* Silsilah Batch */}
      {lineage.length > 1 ? (
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-bold text-foreground">Asal-Usul Induk Batch</h2>
          <ol className="mt-3 space-y-1.5 text-xs">
            {lineage.map((b, idx) => (
              <li key={b.id} style={{ paddingLeft: `${idx * 1.25}rem` }}>
                {idx > 0 ? <span className="mr-1 text-muted-foreground">└</span> : null}
                <Link
                  to="/cek/$batchId"
                  params={{ batchId: b.id }}
                  className={`${linkClass} font-mono font-bold`}
                >
                  {b.id}
                </Link>{" "}
                <span className="text-muted-foreground">
                  ({b.kind === "FLAKE" ? "Flake PET" : "PET"} · {formatKg(b.weight)})
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* Pelacakan Ringkas Gaya Paket */}
      <TrackingRingkasBatch batch={batch} lineage={lineage} />

      {/* Timeline Event */}
      <section>
        <h2 className="mb-3 text-base font-bold text-foreground">
          Riwayat Perjalanan Material ({batch.events.length} Event)
        </h2>
        <EventTimeline events={batch.events} />
      </section>

      {/* Catatan Privasi & Oracle Problem */}
      <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
        <p className="flex items-start gap-2">
          <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <strong>Perlindungan Data Pribadi (UU PDP):</strong> Identitas mitra ditampilkan dalam
            bentuk kode pseudonim (<span className="font-mono">BS-01</span>,{" "}
            <span className="font-mono">PG-01</span>, <span className="font-mono">FD-01</span>)
            tanpa mengekspos data pribadi maupun dokumen foto mentah ke publik.
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <strong>Batasan Verifikasi:</strong> Pencocokan kriptografis membuktikan catatan
            digital tidak dimanipulasi sejak dicatat, namun tidak menggantikan inspeksi fisik
            kualitas plastik di lapangan.
          </span>
        </p>
      </div>
    </div>
  );
}