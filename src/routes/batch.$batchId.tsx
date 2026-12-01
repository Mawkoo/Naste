
import { Link, createFileRoute } from "@tanstack/react-router";

import { BatchActions, StatusBadges } from "@/components/naste/BatchCard";
import { BatchQrPanel } from "@/components/naste/BatchQrPanel";
import { BatchMissing } from "@/components/naste/BatchSummary";
import { EventTimeline } from "@/components/naste/EventTimeline";
import { TanyaIntegritasBatch } from "@/components/naste/TanyaIntegritasBatch";
import { PageTitle, Section, StoreGate, linkClass } from "@/components/naste/ui";

import { ancestry, deriveBatches, findBatch } from "@/lib/naste/batches";
import { formatKg } from "@/lib/naste/format";
import { pageHead } from "@/lib/naste/head";

import type { Batch, Role } from "@/lib/naste/types";

export const Route = createFileRoute("/batch/$batchId")({
    head: ({ params }) =>
        pageHead(
            `Batch ${params.batchId}`,
            `Riwayat event dan penelusuran induk-anak batch ${params.batchId}.`,
        ),
    component: BatchPage,
});

function BatchPage() {
    const { batchId } = Route.useParams();

    return (
        <StoreGate>
            {(state) => {
                const batches = deriveBatches(state.events);
                const batch = findBatch(batches, batchId);

                if (!batch) return <BatchMissing id={batchId} />;

                return (
                    <BatchDetail
                        batch={batch}
                        batches={batches}
                        role={state.role}
                    />
                );
            }}
        </StoreGate>
    );
}

function BatchLink({
    batch,
    current,
}: {
    batch: Batch;
    current: boolean;
}) {
    const label = `${batch.id} · ${batch.kind === "FLAKE" ? "Flake PET" : "PET"} · ${formatKg(batch.weight)}`;

    if (current) {
        return (
            <span className="font-mono text-sm font-bold" aria-current="true">
                {label} (batch ini)
            </span>
        );
    }

    return (
        <Link
            to="/batch/$batchId"
            params={{ batchId: batch.id }}
            className={`${linkClass} font-mono text-sm`}
        >
            {label}
        </Link>
    );
}

function BatchDetail({
    batch,
    batches,
    role,
}: {
    batch: Batch;
    batches: Batch[];
    role: Role;
}) {
    const lineage = ancestry(batches, batch.id);

    const children = batch.childIds
        .map((id) => findBatch(batches, id))
        .filter((b): b is Batch => b !== undefined);

    return (
        <>
            <PageTitle title={`Batch ${batch.id}`} />

            <div className="mb-8 rounded-md border border-border bg-card p-4">
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                        <dt className="text-xs text-muted-foreground">
                            Berat tercatat
                        </dt>
                        <dd className="font-mono text-xl font-bold">
                            {formatKg(batch.weight)}
                        </dd>
                    </div>

                    <div>
                        <dt className="text-xs text-muted-foreground">
                            Dipegang oleh
                        </dt>
                        <dd className="font-mono text-xl font-bold">
                            {batch.holder}
                        </dd>
                    </div>

                    <div>
                        <dt className="text-xs text-muted-foreground">
                            Jumlah event
                        </dt>
                        <dd className="font-mono text-xl font-bold">
                            {batch.events.length}
                        </dd>
                    </div>
                </dl>

                <div className="mt-3">
                    <StatusBadges batch={batch} />
                </div>

                <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
                    <BatchActions batch={batch} role={role} />
                </div>

                <BatchQrPanel batchId={batch.id} />
            </div>

            <Section title="Penelusuran induk-anak">
                <ol className="space-y-2 rounded-md border border-border bg-card p-4">
                    {lineage.map((b, index) => (
                        <li
                            key={b.id}
                            style={{ paddingLeft: `${index * 1.25}rem` }}
                        >
                            {index > 0 ? (
                                <span className="mr-1 text-muted-foreground">
                                    └
                                </span>
                            ) : null}

                            <BatchLink
                                batch={b}
                                current={b.id === batch.id}
                            />
                        </li>
                    ))}

                    {children.map((b) => (
                        <li
                            key={b.id}
                            style={{
                                paddingLeft: `${lineage.length * 1.25}rem`,
                            }}
                        >
                            <span className="mr-1 text-muted-foreground">
                                └
                            </span>

                            <BatchLink batch={b} current={false} />
                        </li>
                    ))}
                </ol>

                {lineage.length === 1 && children.length === 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                        Batch ini belum punya induk maupun anak.
                    </p>
                ) : null}
            </Section>

            <Section title="Timeline event" count={batch.events.length}>
                <EventTimeline events={batch.events} />

                <p className="mt-3 text-sm text-muted-foreground">
                    Event tidak bisa diubah atau dihapus. Koreksi dicatat
                    sebagai event baru.
                </p>
            </Section>

            <TanyaIntegritasBatch batches={batches} />
        </>
    );
}