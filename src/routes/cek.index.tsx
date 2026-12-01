import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, QrCode, Recycle, Search, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { StatusBadges } from "@/components/naste/BatchCard";
import { ThemeToggle } from "@/components/naste/ThemeToggle";
import { StoreGate, btnPrimary, btnSecondary, inputClass } from "@/components/naste/ui";
import { deriveBatches } from "@/lib/naste/batches";
import { formatKg } from "@/lib/naste/format";
import { pageHead } from "@/lib/naste/head";

export const Route = createFileRoute("/cek/")({
  head: () =>
    pageHead(
      "Verifikasi Publik Batch",
      "Periksa integritas rantai hash dan bukti on-chain batch daur ulang PET secara publik.",
    ),
  component: PublicLookupPage,
});

function PublicLookupPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = query.trim().toUpperCase();
    if (!cleaned) return;
    void navigate({ to: "/cek/$batchId", params: { batchId: cleaned } });
  }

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

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 md:px-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <ShieldCheck className="size-3.5" aria-hidden />
            Verifikasi Terbuka · Tanpa Login Mitra
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Cek Keaslian & Jejak Batch PET
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
            Masukkan ID Batch yang tertera pada kemasan atau pindai kode QR untuk memeriksa riwayat
            perpindahan, keseimbangan massa, dan bukti on-chain Solana Devnet.
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="mt-6 flex flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Contoh: PET-001, PET-002, atau FLK-001"
              aria-label="Masukkan ID Batch"
              className={`${inputClass} !pl-9 font-mono uppercase`}
            />
          </div>
          <button
            type="submit"
            disabled={query.trim() === ""}
            className={`${btnPrimary} inline-flex items-center justify-center gap-2`}
          >
            <span>Periksa Batch</span>
            <ArrowRight className="size-4" aria-hidden />
          </button>
        </form>

        <StoreGate>
          {(state) => {
            const batches = deriveBatches(state.events);
            return (
              <section className="mt-8">
                <div className="mb-3 flex items-center gap-2">
                  <QrCode className="size-4 text-primary" aria-hidden />
                  <h2 className="text-sm font-bold text-foreground">
                    Batch Tersedia untuk Uji Pindai ({batches.length})
                  </h2>
                </div>

                {batches.length === 0 ? (
                  <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
                    Belum ada data batch tersimpan di browser ini.
                  </p>
                ) : (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {batches.map((b) => (
                      <li key={b.id}>
                        <Link
                          to="/cek/$batchId"
                          params={{ batchId: b.id }}
                          className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono text-base font-extrabold text-primary">
                              {b.id}
                            </span>
                            <span className="font-mono text-sm font-bold">
                              {formatKg(b.weight)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Pemegang saat ini: <span className="font-mono">{b.holder}</span> ·{" "}
                            {b.events.length} event
                          </p>
                          <div className="mt-2.5">
                            <StatusBadges batch={b} />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          }}
        </StoreGate>
      </main>
    </div>
  );
}