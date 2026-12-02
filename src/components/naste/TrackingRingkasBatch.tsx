import {
  CheckCircle2,
  Clock,
  Factory,
  PackagePlus,
  Recycle,
  Truck,
  type LucideIcon,
} from "lucide-react";

import { formatKg } from "@/lib/naste/format";
import type { Batch } from "@/lib/naste/types";

type StepState = "selesai" | "aktif" | "pending" | "menunggu";

interface TrackingStep {
  id: string;
  kode: string;
  judul: string;
  keterangan: string;
  waktu: string | null;
  state: StepState;
  icon: LucideIcon;
}

function formatWaktuSingkat(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const STATE_BADGE: Record<StepState, { label: string; className: string; cardClass: string }> = {
  selesai: {
    label: "Selesai",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    cardClass: "border-emerald-500/40 bg-emerald-500/[0.03]",
  },
  aktif: {
    label: "Posisi Saat Ini",
    className: "bg-primary/15 text-primary",
    cardClass: "border-primary ring-1 ring-primary/30 bg-primary/[0.04]",
  },
  pending: {
    label: "Menunggu Terima",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    cardClass: "border-amber-500/50 bg-amber-500/[0.04]",
  },
  menunggu: {
    label: "Belum Sampai",
    className: "bg-muted text-muted-foreground",
    cardClass: "border-border bg-background/60 opacity-75",
  },
};

export function TrackingRingkasBatch({
  batch,
  lineage,
}: {
  batch: Batch;
  lineage: Batch[];
}) {
  const allEvents = lineage.flatMap((b) => b.events);

  const collectedEv = allEvents.find((e) => e.type === "COLLECTED");
  const receivedPgEv = allEvents.find((e) => e.type === "RECEIVED" && e.to === "PG-01");
  const sentPgEv = allEvents.find((e) => e.type === "TRANSFERRED" && e.to === "PG-01");
  const receivedFdEv = allEvents.find((e) => e.type === "RECEIVED" && e.to === "FD-01");
  const sentFdEv = allEvents.find((e) => e.type === "TRANSFERRED" && e.to === "FD-01");
  const processedEv = allEvents.find((e) => e.type === "PROCESSED");

  const isFlakeDone =
    Boolean(processedEv) || batch.kind === "FLAKE" || batch.status === "DITUTUP";
  const isAtFd = isFlakeDone || Boolean(receivedFdEv) || batch.holder === "FD-01";
  const isPendingFd = !isAtFd && batch.status === "PENDING" && batch.pendingTo === "FD-01";
  const isAtPg = isAtFd || isPendingFd || Boolean(receivedPgEv) || batch.holder === "PG-01";
  const isPendingPg = !isAtPg && batch.status === "PENDING" && batch.pendingTo === "PG-01";

  const step1State: StepState = isAtPg || isPendingPg ? "selesai" : "aktif";

  let step2State: StepState = "menunggu";
  if (isAtFd || isPendingFd) step2State = "selesai";
  else if (isAtPg) step2State = "aktif";
  else if (isPendingPg) step2State = "pending";

  let step3State: StepState = "menunggu";
  if (isFlakeDone) step3State = "selesai";
  else if (isAtFd) step3State = "aktif";
  else if (isPendingFd) step3State = "pending";

  const step4State: StepState = isFlakeDone ? "selesai" : "menunggu";

  const steps: TrackingStep[] = [
    {
      id: "bs",
      kode: "BS-01",
      judul: "Bank Sampah",
      keterangan: collectedEv
        ? `Tercatat ${formatKg(collectedEv.weightOut)}`
        : `Tercatat ${formatKg(batch.weight)}`,
      waktu: formatWaktuSingkat(collectedEv?.timestamp ?? batch.events[0]?.timestamp),
      state: step1State,
      icon: PackagePlus,
    },
    {
      id: "pg",
      kode: "PG-01",
      judul: "Pengepul",
      keterangan: receivedPgEv
        ? `Diterima ${formatKg(receivedPgEv.weightOut)}`
        : isPendingPg
          ? `Dikirim ${formatKg(sentPgEv?.weightOut ?? batch.weight)}`
          : isAtPg
            ? `Dikelola (${formatKg(batch.weight)})`
            : "Menunggu serah terima",
      waktu: formatWaktuSingkat(receivedPgEv?.timestamp ?? sentPgEv?.timestamp),
      state: step2State,
      icon: Truck,
    },
    {
      id: "fd",
      kode: "FD-01",
      judul: "Fasilitas Daur Ulang",
      keterangan: receivedFdEv
        ? `Diterima ${formatKg(receivedFdEv.weightOut)}`
        : isPendingFd
          ? `Dikirim ${formatKg(sentFdEv?.weightOut ?? batch.weight)}`
          : isAtFd
            ? `Diproses (${formatKg(batch.weight)})`
            : "Menunggu pengiriman",
      waktu: formatWaktuSingkat(receivedFdEv?.timestamp ?? sentFdEv?.timestamp),
      state: step3State,
      icon: Factory,
    },
    {
      id: "flake",
      kode: processedEv?.outputBatchId ?? (batch.kind === "FLAKE" ? batch.id : "FLAKE"),
      judul: "Flake PET",
      keterangan: isFlakeDone
        ? `Hasil olahan ${formatKg(processedEv?.weightOut ?? batch.weight)}`
        : "Belum diolah menjadi flake",
      waktu: formatWaktuSingkat(processedEv?.timestamp),
      state: step4State,
      icon: Recycle,
    },
  ];

  const selesaiCount = steps.filter((s) => s.state === "selesai").length;

  return (
    <section
      aria-labelledby="tracking-summary-title"
      className="rounded-xl border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="tracking-summary-title" className="text-sm font-bold text-foreground">
            Pelacakan Posisi Batch
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Ringkasan tahap perjalanan material dari pengumpulan hingga menjadi Flake PET.
          </p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
          {selesaiCount}/4 Tahap Selesai
        </span>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => {
          const Icon = step.icon;
          const style = STATE_BADGE[step.state];

          return (
            <li
              key={step.id}
              className={`flex flex-col justify-between rounded-lg border p-3.5 transition-colors ${style.cardClass}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                      step.state === "selesai"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : step.state === "aktif"
                          ? "bg-primary text-primary-foreground"
                          : step.state === "pending"
                            ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                            : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${style.className}`}
                  >
                    {step.state === "selesai" ? (
                      <CheckCircle2 className="size-3" aria-hidden />
                    ) : step.state === "pending" ? (
                      <Clock className="size-3" aria-hidden />
                    ) : null}
                    <span>{style.label}</span>
                  </span>
                </div>

                <div className="mt-3">
                  <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                    {step.kode}
                  </span>
                  <h3 className="text-sm font-bold text-foreground">{step.judul}</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">{step.keterangan}</p>
                </div>
              </div>

              <div className="mt-3 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                {step.waktu ? <span>{step.waktu} WIB</span> : <span>—</span>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}