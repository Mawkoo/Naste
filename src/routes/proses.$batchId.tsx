import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { BatchBlocked, BatchMissing, BatchSummary } from "@/components/naste/BatchSummary";
import { PhotoField } from "@/components/naste/PhotoField";
import { WeightOutFields } from "@/components/naste/WeightOutFields";
import {
  Field,
  FormError,
  NoAccess,
  PageTitle,
  StoreGate,
  btnPrimary,
  inputClass,
} from "@/components/naste/ui";
import { processBatch } from "@/lib/naste/actions";
import { deriveBatches, findBatch } from "@/lib/naste/batches";
import { pageHead } from "@/lib/naste/head";
import { canProcess, parseWeight, validateBatchId, validateWeights } from "@/lib/naste/rules";
import type { Batch, Role } from "@/lib/naste/types";

export const Route = createFileRoute("/proses/$batchId")({
  head: () =>
    pageHead("Catat PROCESSED", "Form Fasilitas Daur Ulang untuk mencatat batch PET menjadi batch flake."),
  component: ProcessPage,
});

function ProcessPage() {
  const { batchId } = Route.useParams();
  return (
    <StoreGate>
      {(state) => {
        const batches = deriveBatches(state.events);
        const batch = findBatch(batches, batchId);
        if (state.role !== "FASILITAS") return <NoAccess what="form PROCESSED" />;
        if (!batch) return <BatchMissing id={batchId} />;
        if (!canProcess(batch, state.role)) {
          return (
            <BatchBlocked
              batch={batch}
              message={`Batch ${batch.id} tidak dapat diproses (status ${batch.status}, dipegang ${batch.holder}).`}
            />
          );
        }
        return (
          <ProcessForm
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

function ProcessForm({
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

  const [outputId, setOutputId] = useState("");
  const [weightOut, setWeightOut] = useState("");
  const [reason, setReason] = useState("");
  const [photoHash, setPhotoHash] = useState<string | null>(null);
  const [idError, setIdError] = useState<string | null>(null);
  const [weightError, setWeightError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const idProblem = validateBatchId(outputId, existingIds);
    const parsed = parseWeight(weightOut);
    const weightProblem = "error" in parsed ? parsed.error : null;
    const ruleProblem =
      "value" in parsed ? validateWeights(batch.weight, parsed.value, reason) : null;
    const overweight = "value" in parsed && parsed.value > batch.weight;
    setIdError(idProblem);
    setWeightError(weightProblem ?? (overweight ? ruleProblem : null));
    setReasonError(overweight ? null : ruleProblem);
    if (idProblem || "error" in parsed || ruleProblem) return;

    setSaving(true);
    const result = await processBatch(
      role,
      {
        batchId: batch.id,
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
        title={`Catat PROCESSED untuk ${batch.id}`}
        lead={`${batch.id} akan berstatus DITUTUP dan batch flake baru tercatat sebagai anaknya.`}
      />
      <BatchSummary batch={batch} />
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="max-w-md space-y-5">
        <Field
          label="ID batch flake"
          htmlFor="output-id"
          hint="Harus unik. Contoh: FLK-002"
          error={idError}
        >
          <input
            id="output-id"
            className={`${inputClass} font-mono`}
            value={outputId}
            maxLength={20}
            autoComplete="off"
            onChange={(e) => setOutputId(e.target.value.toUpperCase().trim())}
          />
        </Field>
        <WeightOutFields
          weightIn={batch.weight}
          weightOut={weightOut}
          reason={reason}
          onWeightOut={setWeightOut}
          onReason={setReason}
          weightError={weightError}
          reasonError={reasonError}
        />
        <PhotoField onHash={setPhotoHash} />
        <FormError message={formError} />
        <button type="submit" className={btnPrimary} disabled={saving}>
          {saving ? "Menandatangani & menyimpan…" : "Simpan PROCESSED"}
        </button>
      </form>
    </>
  );
}