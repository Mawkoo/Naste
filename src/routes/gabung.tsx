import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { PhotoField } from "@/components/naste/PhotoField";
import { WeightOutFields } from "@/components/naste/WeightOutFields";
import {
  EmptyState,
  Field,
  FormError,
  NoAccess,
  PageTitle,
  StoreGate,
  btnPrimary,
  inputClass,
} from "@/components/naste/ui";
import { mergeBatches } from "@/lib/naste/actions";
import { deriveBatches } from "@/lib/naste/batches";
import { formatKg } from "@/lib/naste/format";
import { pageHead } from "@/lib/naste/head";
import {
  canSplit,
  parseWeight,
  round2,
  validateBatchId,
  validateWeights,
} from "@/lib/naste/rules";
import type { Batch, Role } from "@/lib/naste/types";

export const Route = createFileRoute("/gabung")({
  head: () =>
    pageHead(
      "Gabung Batch (MERGED)",
      "Form Pengepul untuk menggabungkan beberapa batch PET aktif menjadi satu batch baru.",
    ),
  component: MergePage,
});

function MergePage() {
  return (
    <StoreGate>
      {(state) => {
        if (state.role !== "PENGEPUL") return <NoAccess what="form MERGED" />;
        const batches = deriveBatches(state.events);
        const eligible = batches.filter((b) => canSplit(b, state.role));

        if (eligible.length < 2) {
          return (
            <>
              <PageTitle
                title="Gabung Batch (MERGED)"
                lead="Gabungkan minimal 2 batch PET aktif di tangan Pengepul menjadi satu batch konsolidasi."
              />
              <EmptyState>
                Anda membutuhkan minimal 2 batch PET berstatus AKTIF untuk melakukan penggabungan.
                Saat ini tersedia {eligible.length} batch aktif.
              </EmptyState>
            </>
          );
        }

        return (
          <MergeForm
            eligible={eligible}
            role={state.role}
            existingIds={batches.map((b) => b.id)}
          />
        );
      }}
    </StoreGate>
  );
}

function MergeForm({
  eligible,
  role,
  existingIds,
}: {
  eligible: Batch[];
  role: Role;
  existingIds: string[];
}) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const navigate = useNavigate();

  const [selectedIds, setSelectedIds] = useState<string[]>(
    eligible.slice(0, 2).map((b) => b.id),
  );
  const [outputId, setOutputId] = useState("");
  const [weightOut, setWeightOut] = useState("");
  const [reason, setReason] = useState("");
  const [photoHash, setPhotoHash] = useState<string | null>(null);
  const [idError, setIdError] = useState<string | null>(null);
  const [weightError, setWeightError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedBatches = eligible.filter((b) => selectedIds.includes(b.id));
  const totalIn = round2(selectedBatches.reduce((sum, b) => sum + b.weight, 0));

  function toggleBatch(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (selectedBatches.length < 2) {
      return setFormError("Pilih minimal 2 batch aktif untuk digabungkan.");
    }

    const idProblem = validateBatchId(outputId, existingIds);
    const parsed = parseWeight(weightOut);
    const weightProblem = "error" in parsed ? parsed.error : null;
    const ruleProblem =
      "value" in parsed ? validateWeights(totalIn, parsed.value, reason) : null;
    const overweight = "value" in parsed && parsed.value > totalIn;

    setIdError(idProblem);
    setWeightError(weightProblem ?? (overweight ? ruleProblem : null));
    setReasonError(overweight ? null : ruleProblem);
    if (idProblem || "error" in parsed || ruleProblem) return;

    setSaving(true);
    const result = await mergeBatches(
      role,
      {
        sourceIds: selectedBatches.map((b) => b.id),
        outputId,
        weightOut: parsed.value,
        reason,
        photoHash,
      },
      { connection, publicKey, sendTransaction },
    );

    if (!result.ok) {
      setSaving(false);
      return setFormError(result.error);
    }
    void navigate({ to: "/batch/$batchId", params: { batchId: outputId } });
  }

  return (
    <>
      <PageTitle
        title="Gabung Batch PET (MERGED)"
        lead="Batch sumber yang dipilih akan berstatus DITUTUP dan digabungkan menjadi satu batch baru."
      />

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="max-w-lg space-y-5">
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-foreground">
            Pilih batch aktif yang akan digabungkan ({selectedBatches.length} dipilih)
          </legend>
          <ul className="space-y-2">
            {eligible.map((b) => {
              const checked = selectedIds.includes(b.id);
              return (
                <li key={b.id}>
                  <label
                    className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 transition-colors ${
                      checked ? "border-primary bg-primary/5" : "border-border bg-card"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBatch(b.id)}
                        className="size-4 accent-primary"
                      />
                      <span className="font-mono text-sm font-bold">{b.id}</span>
                    </span>
                    <span className="font-mono text-sm font-semibold">{formatKg(b.weight)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">
            Total berat masuk gabungan: <strong className="font-mono">{formatKg(totalIn)}</strong>
          </p>
        </fieldset>

        <Field
          label="ID batch hasil gabungan"
          htmlFor="merge-output-id"
          hint="Harus unik. Contoh: PET-M01"
          error={idError}
        >
          <input
            id="merge-output-id"
            className={`${inputClass} font-mono uppercase`}
            value={outputId}
            maxLength={20}
            autoComplete="off"
            onChange={(e) => setOutputId(e.target.value.toUpperCase().trim())}
          />
        </Field>

        {totalIn > 0 ? (
          <WeightOutFields
            weightIn={totalIn}
            weightOut={weightOut}
            reason={reason}
            onWeightOut={setWeightOut}
            onReason={setReason}
            weightError={weightError}
            reasonError={reasonError}
          />
        ) : null}

        <PhotoField onHash={setPhotoHash} />
        <FormError message={formError} />

        <button type="submit" className={btnPrimary} disabled={saving || selectedBatches.length < 2}>
          {saving ? "Menandatangani & menggabungkan…" : "Simpan MERGED"}
        </button>
      </form>
    </>
  );
}