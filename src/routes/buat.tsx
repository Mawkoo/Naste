import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { PhotoField } from "@/components/naste/PhotoField";
import {
  Field,
  FormError,
  NoAccess,
  PageTitle,
  StoreGate,
  btnPrimary,
  inputClass,
} from "@/components/naste/ui";
import { createBatch } from "@/lib/naste/actions";
import { deriveBatches } from "@/lib/naste/batches";
import { pageHead } from "@/lib/naste/head";
import { PARTNER_ID, canCreate, parseWeight, validateBatchId } from "@/lib/naste/rules";
import type { StoreState } from "@/lib/naste/store";

export const Route = createFileRoute("/buat")({
  head: () =>
    pageHead("Buat batch", "Form Bank Sampah untuk mencatat batch PET baru sebagai event COLLECTED."),
  component: CreatePage,
});

function CreatePage() {
  return <StoreGate>{(state) => <CreateForm state={state} />}</StoreGate>;
}

function CreateForm({ state }: { state: StoreState }) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const navigate = useNavigate();

  const [id, setId] = useState("");
  const [weight, setWeight] = useState("");
  const [photoHash, setPhotoHash] = useState<string | null>(null);
  const [idError, setIdError] = useState<string | null>(null);
  const [weightError, setWeightError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!canCreate(state.role)) return <NoAccess what="form buat batch" />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const existing = deriveBatches(state.events).map((b) => b.id);
    const idProblem = validateBatchId(id, existing);
    const parsed = parseWeight(weight);
    setIdError(idProblem);
    setWeightError("error" in parsed ? parsed.error : null);
    if (idProblem || "error" in parsed) return;

    setSaving(true);
    const result = await createBatch(
      state.role,
      { id, weight: parsed.value, photoHash },
      { connection, publicKey, sendTransaction },
    );
    setSaving(false);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    void navigate({ to: "/batch/$batchId", params: { batchId: id } });
  }

  return (
    <>
      <PageTitle
        title="Buat batch"
        lead={`Mencatat event COLLECTED atas nama ${PARTNER_ID[state.role]}. Catatan tidak bisa diubah atau dihapus setelah disimpan.`}
      />
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="max-w-md space-y-5">
        <Field label="ID batch" htmlFor="batch-id" hint="Harus unik. Contoh: PET-002" error={idError}>
          <input
            id="batch-id"
            className={`${inputClass} font-mono`}
            value={id}
            maxLength={20}
            autoComplete="off"
            onChange={(e) => setId(e.target.value.toUpperCase().trim())}
          />
        </Field>
        <Field label="Berat (kg)" htmlFor="batch-weight" error={weightError}>
          <input
            id="batch-weight"
            className={inputClass}
            inputMode="decimal"
            value={weight}
            maxLength={12}
            autoComplete="off"
            onChange={(e) => setWeight(e.target.value)}
          />
        </Field>
        <PhotoField onHash={setPhotoHash} />
        <FormError message={formError} />
        <button type="submit" className={btnPrimary} disabled={saving}>
          {saving ? "Menandatangani & menyimpan…" : "Simpan batch"}
        </button>
      </form>
    </>
  );
}