import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { BatchBlocked, BatchMissing, BatchSummary } from "@/components/naste/BatchSummary";
import { PhotoField } from "@/components/naste/PhotoField";
import { WeightOutFields } from "@/components/naste/WeightOutFields";
import { FormError, NoAccess, PageTitle, StoreGate, btnPrimary } from "@/components/naste/ui";
import { sendBatch } from "@/lib/naste/actions";
import { deriveBatches, findBatch } from "@/lib/naste/batches";
import { pageHead } from "@/lib/naste/head";
import { canSend, parseWeight, sendTarget, validateWeights } from "@/lib/naste/rules";
import type { Batch, Role } from "@/lib/naste/types";

export const Route = createFileRoute("/kirim/$batchId")({
  head: () =>
    pageHead("Kirim batch", "Form kirim batch PET ke mitra berikutnya sebagai event TRANSFERRED."),
  component: SendPage,
});

function SendPage() {
  const { batchId } = Route.useParams();
  return (
    <StoreGate>
      {(state) => {
        const batch = findBatch(deriveBatches(state.events), batchId);
        const target = sendTarget(state.role);
        if (!target) return <NoAccess what="form kirim" />;
        if (!batch) return <BatchMissing id={batchId} />;
        if (!canSend(batch, state.role)) {
          return (
            <BatchBlocked
              batch={batch}
              message={
                batch.status === "AKTIF"
                  ? `Batch ${batch.id} tidak sedang Anda pegang.`
                  : `Batch ${batch.id} berstatus ${batch.status} dan tidak bisa dikirim lagi.`
              }
            />
          );
        }
        return <SendForm key={batch.id} batch={batch} role={state.role} target={target} />;
      }}
    </StoreGate>
  );
}

function SendForm({ batch, role, target }: { batch: Batch; role: Role; target: string }) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const navigate = useNavigate();

  const [weightOut, setWeightOut] = useState(String(batch.weight));
  const [reason, setReason] = useState("");
  const [photoHash, setPhotoHash] = useState<string | null>(null);
  const [weightError, setWeightError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setWeightError(null);
    setReasonError(null);
    const parsed = parseWeight(weightOut);
    if ("error" in parsed) return setWeightError(parsed.error);
    const problem = validateWeights(batch.weight, parsed.value, reason);
    if (problem) {
      return parsed.value > batch.weight ? setWeightError(problem) : setReasonError(problem);
    }
    setSaving(true);
    const result = await sendBatch(
      role,
      {
        batchId: batch.id,
        weightOut: parsed.value,
        reason,
        photoHash,
      },
      { connection, publicKey, signTransaction },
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
        title={`Kirim ${batch.id} ke ${target}`}
        lead={`Serah terima baru sah setelah ${target} menekan "Konfirmasi terima" dan menandatangani transaksi yang sama.`}
      />
      <BatchSummary batch={batch} />
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="max-w-md space-y-5">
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
          {saving ? "Menandatangani…" : `Tanda tangani & kirim ke ${target}`}
        </button>
      </form>
    </>
  );
}