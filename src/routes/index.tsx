import { Link, createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { BatchCard } from "@/components/naste/BatchCard";
import { EmptyState, PageTitle, Section, StoreGate, btnPrimary, btnSecondary } from "@/components/naste/ui";
import { deriveBatches } from "@/lib/naste/batches";
import { pageHead } from "@/lib/naste/head";
import { PARTNER_ID, ROLE_LABEL, canCreate, canReceive } from "@/lib/naste/rules";
import type { StoreState } from "@/lib/naste/store";
import type { Batch, Role } from "@/lib/naste/types";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Dashboard",
      "Dashboard NASTE per peran: batch PET yang dipegang, kiriman yang menunggu konfirmasi, dan semua batch.",
    ),
  component: DashboardPage,
});

function DashboardPage() {
  return <StoreGate>{(state) => <Dashboard state={state} />}</StoreGate>;
}

function BatchList({ batches, role, empty }: { batches: Batch[]; role: Role; empty: string }) {
  if (batches.length === 0) return <EmptyState>{empty}</EmptyState>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {batches.map((batch) => (
        <BatchCard key={batch.id} batch={batch} role={role} />
      ))}
    </ul>
  );
}

function Dashboard({ state }: { state: StoreState }) {
  const { role, events } = state;
  const batches = useMemo(() => deriveBatches(events), [events]);
  const me = PARTNER_ID[role];

  if (role === "AUDITOR") {
    const flagged = batches.filter((b) => b.needsAudit);
    return (
      <>
        <PageTitle
          title="Dashboard Auditor"
          lead="Hanya baca. Auditor tidak dapat membuat, mengirim, atau memproses batch."
        />
        <dl className="mb-6 grid grid-cols-3 gap-3">
          {[
            ["Batch", batches.length],
            ["Event", events.length],
            ["Perlu audit", flagged.length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-md border border-border bg-card p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-mono text-2xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <Link to="/auditor" className={`${btnPrimary} mb-8`}>
          Buka halaman Auditor
        </Link>
        <Section title="Perlu audit" count={flagged.length}>
          <BatchList
            batches={flagged}
            role={role}
            empty="Tidak ada batch dengan susut di atas 30%."
          />
        </Section>
        <Section title="Semua batch" count={batches.length}>
          <BatchList batches={batches} role={role} empty="Belum ada batch yang dicatat." />
        </Section>
      </>
    );
  }

  const incoming = batches.filter((b) => canReceive(b, role));
  const held = batches.filter((b) => b.holder === me && b.status === "AKTIF");
  const outgoing = batches.filter((b) => b.holder === me && b.status === "PENDING");

  return (
    <>
      <PageTitle
        title={`Dashboard ${ROLE_LABEL[role]}`}
        lead={`ID Mitra Aktif: ${me} · Pantau dan kelola perpindahan batch material PET.`}
      />

      {canCreate(role) ? (
        <Link to="/buat" className={`${btnPrimary} mb-8`}>
          Buat batch baru
        </Link>
      ) : null}

      {role === "PENGEPUL" && held.length >= 2 ? (
        <div className="mb-8 flex flex-wrap gap-2">
          <Link to="/gabung" className={btnSecondary}>
            Gabung batch (MERGED)
          </Link>
        </div>
      ) : null}

      {role !== "BANK_SAMPAH" ? (
        <Section title="Menunggu konfirmasi terima Anda" count={incoming.length}>
          <BatchList
            batches={incoming}
            role={role}
            empty="Tidak ada kiriman yang menunggu konfirmasi."
          />
        </Section>
      ) : null}

      <Section title="Batch di tangan Anda" count={held.length}>
        <BatchList batches={held} role={role} empty="Belum ada batch yang Anda pegang." />
      </Section>

      {role !== "FASILITAS" ? (
        <Section title="Sudah dikirim, menunggu konfirmasi penerima" count={outgoing.length}>
          <BatchList batches={outgoing} role={role} empty="Tidak ada kiriman yang masih menunggu." />
        </Section>
      ) : null}

      <Section title="Semua batch" count={batches.length}>
        <BatchList batches={batches} role={role} empty="Belum ada batch yang dicatat." />
      </Section>
    </>
  );
}
