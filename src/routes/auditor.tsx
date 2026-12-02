
import { useConnection } from "@solana/wallet-adapter-react";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { EventItem } from "@/components/naste/EventTimeline";
import { TanyaIntegritasBatch } from "@/components/naste/TanyaIntegritasBatch";
import {
    Badge,
    EmptyState,
    Field,
    FormError,
    NoAccess,
    PageTitle,
    Section,
    StoreGate,
    btnDanger,
    btnPrimary,
    btnSecondary,
    inputClass,
} from "@/components/naste/ui";

import { verifyChain, type VerifyRow } from "@/lib/naste/hash";
import { deriveBatches } from "@/lib/naste/batches";
import { pageHead } from "@/lib/naste/head";
import { parseWeight } from "@/lib/naste/rules";
import { verifyEventOnChain } from "@/lib/naste/solana";
import {
    reload,
    tamperDelete,
    tamperWeight,
    type StoreState,
} from "@/lib/naste/store";

import type { LedgerEvent } from "@/lib/naste/types";

export const Route = createFileRoute("/auditor")({
    head: () =>
        pageHead(
            "Auditor",
            "Halaman Auditor: verifikasi rantai hash seluruh event, pencocokan Memo on-chain, dan alat uji manipulasi.",
        ),
    component: AuditorPage,
});

function AuditorPage() {
    return (
        <StoreGate>
            {(state) =>
                state.role === "AUDITOR" ? (
                    <Auditor state={state} />
                ) : (
                    <NoAccess what="halaman Auditor" />
                )
            }
        </StoreGate>
    );
}

interface Verification {
    events: LedgerEvent[];
    rows: VerifyRow[];
}

function Auditor({ state }: { state: StoreState }) {
    const { connection } = useConnection();
    const { events } = state;
    const batches = deriveBatches(events);

    const [verification, setVerification] = useState<Verification | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showTamper, setShowTamper] = useState(false);

    // A result only counts for the exact data it was computed from.
    const current =
        verification && verification.events === events ? verification : null;

    const stale = verification !== null && current === null;

    const localMismatches = current
        ? current.rows.filter((r) => !r.hashOk || !r.linkOk).length
        : 0;

    const chainMismatches = current
        ? current.rows.filter((r) => r.onChain?.status === "TIDAK_COCOK")
              .length
        : 0;

    const unanchoredCount = current
        ? current.rows.filter(
              (r) => r.onChain?.status === "BELUM_DIJANGKARKAN",
          ).length
        : 0;

    const anchoredMatchedCount = current
        ? current.rows.filter((r) => r.onChain?.status === "COCOK").length
        : 0;

    async function onVerify() {
        setBusy(true);
        setError(null);

        try {
            const fresh = await reload();
            const localRows = await verifyChain(fresh);

            const chainResults = await Promise.all(
                fresh.map((event) =>
                    verifyEventOnChain(connection, event, fresh),
                ),
            );

            const rows: VerifyRow[] = localRows.map((row, idx) => {
                const chainResult = chainResults[idx];
                return chainResult ? { ...row, onChain: chainResult } : row;
            });

            setVerification({ events: fresh, rows });
        } catch {
            setError(
                "Verifikasi gagal dijalankan. Periksa koneksi internet ke Solana Devnet.",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <PageTitle
                title="Halaman Auditor"
                lead="Hanya baca. Verifikasi menghitung ulang rantai hash lokal lalu mencocokkannya dengan transaksi Memo di Solana Devnet."
            />

            <Section title="Verifikasi">
                <button
                    type="button"
                    className={btnPrimary}
                    disabled={busy || events.length === 0}
                    onClick={() => void onVerify()}
                >
                    {busy
                        ? "Memeriksa hash & Devnet…"
                        : "Verifikasi rantai hash & chain"}
                </button>

                <div className="mt-3 space-y-2" aria-live="polite">
                    <FormError message={error} />

                    {stale ? (
                        <p className="text-sm text-muted-foreground">
                            Data berubah sejak verifikasi terakhir. Jalankan
                            verifikasi lagi.
                        </p>
                    ) : null}

                    {current ? (
                        <div
                            data-testid="verify-summary"
                            className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card p-3 text-sm"
                        >
                            {localMismatches === 0 && chainMismatches === 0 ? (
                                <>
                                    <Badge tone="success">Cocok</Badge>

                                    <span>
                                        Rantai hash lokal valid (
                                        {current.rows.length} event);{" "}
                                        {anchoredMatchedCount} event cocok
                                        dengan Memo di Solana Devnet
                                        {unanchoredCount > 0
                                            ? `, ${unanchoredCount} belum dijangkarkan`
                                            : ""}
                                        .
                                    </span>
                                </>
                            ) : (
                                <>
                                    <Badge tone="danger">Tidak cocok</Badge>

                                    <span>
                                        Terdeteksi manipulasi! {localMismatches}{" "}
                                        ketidaksesuaian hash lokal dan{" "}
                                        {chainMismatches} ketidaksesuaian
                                        terhadap Memo on-chain.
                                    </span>
                                </>
                            )}
                        </div>
                    ) : null}
                </div>
            </Section>

            <TanyaIntegritasBatch batches={batches} />

            <Section title="Semua event" count={events.length}>
                {events.length === 0 ? (
                    <EmptyState>Belum ada event yang dicatat.</EmptyState>
                ) : (
                    <ol className="space-y-3">
                        {events.map((event) => (
                            <EventItem
                                key={event.id}
                                event={event}
                                showBatch
                                result={current?.rows.find(
                                    (r) => r.eventId === event.id,
                                )}
                            />
                        ))}
                    </ol>
                )}
            </Section>
            <div className="mt-8 border-t border-border pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-xs font-semibold text-muted-foreground">
                            Pengujian Ketahanan Integritas
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Simulasikan perubahan data lokal untuk menguji deteksi rantai hash dan audit AI.
                        </p>
                    </div>
                    <button
                        type="button"
                        className={btnSecondary}
                        aria-expanded={showTamper}
                        onClick={() => setShowTamper((prev) => !prev)}
                    >
                        {showTamper
                            ? "Sembunyikan Alat Uji Manipulasi"
                            : "Mode Simulasi Audit"}
                    </button>
                </div>

                {showTamper ? (
                    <div className="mt-4">
                        <TamperTool events={events} />
                    </div>
                ) : null}
            </div>
        </>
    );
}

function TamperTool({ events }: { events: LedgerEvent[] }) {
    const [weightId, setWeightId] = useState("");
    const [weight, setWeight] = useState("");
    const [weightError, setWeightError] = useState<string | null>(null);
    const [deleteId, setDeleteId] = useState("");
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [done, setDone] = useState<string | null>(null);

    // Kecualikan event terakhir di tiap batch agar rantai ujung tiap batch tetap terlindungi saat demo.
    const lastEventIdByBatch = new Map<string, string>();
    for (const e of events) {
        lastEventIdByBatch.set(e.batchId, e.id);
    }
    const deletable = events.filter(
        (e) => lastEventIdByBatch.get(e.batchId) !== e.id,
    );
    const label = (e: LedgerEvent) => `${e.id} · ${e.batchId} · ${e.type}`;

    async function onChangeWeight() {
        setDone(null);

        const parsed = parseWeight(weight);

        if (weightId === "") {
            return setWeightError("Pilih event lebih dulu.");
        }

        if ("error" in parsed) {
            return setWeightError(parsed.error);
        }

        const target = events.find((e) => e.id === weightId);

        if (target && target.weightOut === parsed.value) {
            return setWeightError(
                "Isi berat yang berbeda dari berat tersimpan.",
            );
        }

        setWeightError(null);

        await tamperWeight(weightId, parsed.value);

        setDone(
            `Berat keluar ${weightId} diubah langsung di localStorage tanpa menghitung ulang hash.`,
        );
    }

    async function onDelete() {
        setDone(null);

        if (deleteId === "") {
            return setDeleteError("Pilih event lebih dulu.");
        }

        setDeleteError(null);

        await tamperDelete(deleteId);

        setDone(`${deleteId} dihapus langsung dari localStorage.`);
        setDeleteId("");
    }

    return (
        <section
            aria-labelledby="tamper-title"
            className="rounded-md border-2 border-dashed border-destructive bg-card p-4"
        >
            <Badge tone="danger">ALAT UJI MANIPULASI · KHUSUS DEMO</Badge>

            <h2 id="tamper-title" className="mt-2 text-lg font-bold">
                Alat uji manipulasi
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
                Bukan fitur aplikasi. Alat ini sengaja merusak data dengan
                mengubah localStorage secara langsung, supaya rantai yang putus
                terlihat saat diverifikasi. Pakai "Reset data demo" untuk
                memulihkan.
            </p>

            {events.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                    Belum ada event untuk dimanipulasi.
                </p>
            ) : (
                <div className="mt-4 grid gap-6 sm:grid-cols-2">
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold">
                            Ubah berat satu event
                        </h3>

                        <Field
                            label="Event"
                            htmlFor="tamper-weight-event"
                        >
                            <select
                                id="tamper-weight-event"
                                className={inputClass}
                                value={weightId}
                                onChange={(e) => setWeightId(e.target.value)}
                            >
                                <option value="">Pilih event…</option>

                                {events.map((e) => (
                                    <option key={e.id} value={e.id}>
                                        {label(e)}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <Field
                            label="Berat keluar baru (kg)"
                            htmlFor="tamper-weight"
                            error={weightError}
                        >
                            <input
                                id="tamper-weight"
                                className={inputClass}
                                inputMode="decimal"
                                maxLength={12}
                                value={weight}
                                onChange={(e) => setWeight(e.target.value)}
                            />
                        </Field>

                        <button
                            type="button"
                            className={btnDanger}
                            onClick={() => void onChangeWeight()}
                        >
                            Ubah berat di localStorage
                        </button>
                    </div>

                    <div className="space-y-3">
                        <h3 className="text-sm font-bold">
                            Hapus satu event
                        </h3>

                        <Field
                            label="Event terakhir pada masing-masing batch tidak ditawarkan agar demo manipulasi rantai tetap valid."
                            htmlFor="tamper-delete-event"
                            hint="Event terakhir tidak ditawarkan: tanpa penjangkaran, penghapusan di ujung rantai tidak terlihat oleh verifikasi."
                            error={deleteError}
                        >
                            <select
                                id="tamper-delete-event"
                                className={inputClass}
                                value={deleteId}
                                onChange={(e) => setDeleteId(e.target.value)}
                            >
                                <option value="">Pilih event…</option>

                                {deletable.map((e) => (
                                    <option key={e.id} value={e.id}>
                                        {label(e)}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <button
                            type="button"
                            className={btnDanger}
                            onClick={() => void onDelete()}
                        >
                            Hapus event dari localStorage
                        </button>
                    </div>
                </div>
            )}

            {done ? (
                <p
                    role="status"
                    className="mt-4 text-sm font-semibold text-foreground"
                >
                    {done} Jalankan "Verifikasi rantai hash & chain" untuk
                    melihat akibatnya.
                </p>
            ) : null}
        </section>
    );
}
