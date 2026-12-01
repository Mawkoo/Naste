import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { BatchBlocked, BatchMissing, BatchSummary } from "@/components/naste/BatchSummary";
import { PhotoField } from "@/components/naste/PhotoField";
import {
  Field,
  FormError,
  NoAccess,
  PageTitle,
  StoreGate,
  btnPrimary,
  btnSecondary,
  inputClass,
} from "@/components/naste/ui";
import { splitBatch } from "@/lib/naste/actions";
import { deriveBatches, findBatch } from "@/lib/naste/batches";
import { formatKg } from "@/lib/naste/format";
import { pageHead } from "@/lib/naste/head";
import {
  MAX_REASON_LENGTH,
  canSplit,
  lossOf,
  needsAudit,
  parseWeight,
  round2,
  validateBatchId,
} from "@/lib/naste/rules";
import type { Batch, Role } from "@/lib/naste/types";

export const Route = createFileRoute("/pecah/$batchId")({
  head: () =>
    pageHead("Catat SPLIT", "Form Pengepul untuk memecah satu batch PET menjadi beberapa sub-batch."),
  component: SplitPage,
});

function SplitPage() {
  const { batchId } = Route.useParams();
  return (
    <StoreGate>
      {(state) => {
        const batches = deriveBatches(state.events);
        const batch = findBatch(batches, batchId);
        if (state.role !== "PENGEPUL") return <NoAccess what="form SPLIT" />;
        if (!batch) return <BatchMissing id={batchId} />;
        if (!canSplit(batch, state.role)) {
          return (
            <BatchBlocked
              batch={batch}
              message={`Batch ${batch.id} tidak dapat dipecah (status ${batch.status}, dipegang ${batch.holder}).`}
            />
          );
        }
        return (
          <SplitForm
            key={batch.id}
            batch={batch}
            role={state.role}
            existingIds={batches.map((b) => b.id)}
          />
        );
      }}
    </StoreGate>
  );
}

interface SplitRow {
  id: string;
  weight: string;
}

function SplitForm({
  batch,
  role,
  existingIds,
}: {
  batch: Batch;
  role: Role;
  existingIds: string[];
}) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const navigate = useNavigate();

  const [rows, setRows] = useState<SplitRow[]>([
    { id: `${batch.id}-A`, weight: "" },
    { id: `${batch.id}-B`, weight: "" },
  ]);
  const [reason, setReason] = useState("");
  const [photoHash, setPhotoHash] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsedWeights = rows.map((r) => parseWeight(r.weight));
  const allWeightsValid = parsedWeights.every((p) => "value" in p);
  const totalOut = allWeightsValid
    ? round2(parsedWeights.reduce((sum, p) => sum + ("value" in p ? p.value : 0), 0))
    : null;
  const loss = totalOut !== null ? lossOf(batch.weight, totalOut) : null;
  const needsReason = loss !== null && loss > 0;
  const highLoss = loss !== null && needsAudit(batch.weight, loss);

  function updateRow(index: number, patch: Partial<SplitRow>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function addRow() {
    if (rows.length >= 5) return;
    const suffix = String.fromCharCode(65 + rows.length);
    setRows((prev) => [...prev, { id: `${batch.id}-${suffix}`, weight: "" }]);
  }

  function removeRow(index: number) {
    if (rows.length <= 2) return;
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const seen = new Set<string>();
    const outputs: { id: string; weight: number }[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row) continue;
      const cleanId = row.id.toUpperCase().trim();
      const idProblem = validateBatchId(cleanId, existingIds);
      if (idProblem) {
        return setFormError(`Sub-batch #${i + 1}: ${idProblem}`);
      }
      if (seen.has(cleanId)) {
        return setFormError(`ID sub-batch ${cleanId} tidak boleh sama.`);
      }
      seen.add(cleanId);

      const parsed = parseWeight(row.weight);
      if ("error" in parsed) {
        return setFormError(`Berat sub-batch ${cleanId}: ${parsed.error}`);
      }
      outputs.push({ id: cleanId, weight: parsed.value });
    }

    const sumOut = round2(outputs.reduce((s, o) => s + o.weight, 0));
    if (sumOut > batch.weight) {
      return setFormError(
        `Total berat sub-batch (${formatKg(sumOut)}) melebihi berat batch asal (${formatKg(batch.weight)}).`,
      );
    }
    if (reason.length > MAX_REASON_LENGTH) {
      return setFormError(`Alasan susut maksimal ${MAX_REASON_LENGTH} karakter.`);
    }
    if (lossOf(batch.weight, sumOut) > 0 && reason.trim() === "") {
      return setFormError("Susut penyortiran wajib diberi alasan.");
    }

    setSaving(true);
    const result = await splitBatch(
      role,
      {
        batchId: batch.id,
        outputs,
        reason,
        photoHash,
      },
      { connection, publicKey, sendTransaction },
    );

    if (!result.ok) {
      setSaving(false);
      return setFormError(result.error);
    }
    void navigate({ to: "/batch/$batchId", params: { batchId: batch.id } });
  }

  return (
    <>
      <PageTitle
        title={`Pecah Batch ${batch.id} (SPLIT)`}
        lead={`Batch ${batch.id} akan ditutup dan dipecah menjadi beberapa sub-batch PET aktif di bawah kendali Anda.`}
      />
      <BatchSummary batch={batch} />

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="max-w-xl space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground">
              Daftar Sub-Batch Hasil ({rows.length} pecahan)
            </h2>
            {rows.length < 5 ? (
              <button
                type="button"
                onClick={addRow}
                className={`${btnSecondary} inline-flex !min-h-9 items-center gap-1 !px-3 !text-xs`}
              >
                <Plus className="size-3.5" aria-hidden />
                <span>Tambah Pecahan</span>
              </button>
            ) : null}
          </div>

          {rows.map((row, index) => (
            <div
              key={index}
              className="grid grid-cols-[1fr_8.5rem_auto] items-end gap-2 rounded-lg border border-border bg-card p-3"
            >
              <Field label={`ID Sub-Batch #${index + 1}`} htmlFor={`split-id-${index}`}>
                <input
                  id={`split-id-${index}`}
                  className={`${inputClass} font-mono uppercase`}
                  value={row.id}
                  maxLength={20}
                  autoComplete="off"
                  onChange={(e) => updateRow(index, { id: e.target.value.toUpperCase().trim() })}
                />
              </Field>

              <Field label="Berat (kg)" htmlFor={`split-weight-${index}`}>
                <input
                  id={`split-weight-${index}`}
                  className={`${inputClass} font-mono`}
                  inputMode="decimal"
                  placeholder="0"
                  value={row.weight}
                  onChange={(e) => updateRow(index, { weight: e.target.value })}
                />
              </Field>

              <button
                type="button"
                disabled={rows.length <= 2}
                onClick={() => removeRow(index)}
                aria-label={`Hapus sub-batch #${index + 1}`}
                className={`${btnSecondary} !min-h-11 !px-3 text-muted-foreground hover:text-destructive disabled:opacity-40`}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Berat induk tersedia:</span>
            <span className="font-mono font-bold">{formatKg(batch.weight)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span className="text-muted-foreground">Total berat sub-batch:</span>
            <span className="font-mono font-bold">
              {totalOut !== null ? formatKg(totalOut) : "—"}
            </span>
          </div>
          <div className="mt-1 flex justify-between">
            <span className="text-muted-foreground">Susut penyortiran:</span>
            <span className={`font-mono font-bold ${highLoss ? "text-destructive" : ""}`}>
              {loss !== null ? formatKg(Math.max(0, loss)) : "—"}
            </span>
          </div>
        </div>

        {needsReason ? (
          <Field
            label="Alasan susut penyortiran"
            htmlFor="split-reason"
            hint={
              highLoss
                ? "Susut melebihi 30% akan ditandai 'Perlu audit'."
                : "Wajib diisi karena total berat pecahan lebih kecil dari berat induk."
            }
          >
            <input
              id="split-reason"
              className={inputClass}
              value={reason}
              maxLength={MAX_REASON_LENGTH}
              placeholder="Contoh: Pemisahan label dan tutup botol bukan PET"
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        ) : null}

        <PhotoField onHash={setPhotoHash} />
        <FormError message={formError} />

        <button type="submit" className={btnPrimary} disabled={saving}>
          {saving ? "Menandatangani & memecah batch…" : "Simpan SPLIT"}
        </button>
      </form>
    </>
  );
}