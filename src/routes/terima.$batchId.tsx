import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { BatchBlocked, BatchMissing, BatchSummary } from "@/components/naste/BatchSummary";
import { FormError, NoAccess, PageTitle, StoreGate, btnPrimary } from "@/components/naste/ui";
import { confirmReceive } from "@/lib/naste/actions";
import { deriveBatches, findBatch } from "@/lib/naste/batches";
import { formatKg } from "@/lib/naste/format";
import { pageHead } from "@/lib/naste/head";
import { canReceive } from "@/lib/naste/rules";
import type { Batch, Role } from "@/lib/naste/types";

export const Route = createFileRoute("/terima/$batchId")({
  head: () =>
    pageHead("Konfirmasi terima", "Konfirmasi terima kiriman batch PET sebagai event RECEIVED."),
  component: ReceivePage,
});

function ReceivePage() {
  const { batchId } = Route.useParams();
  return (
    <StoreGate>
      {(state) => {
        const batch = findBatch(deriveBatches(state.events), batchId);
        if (state.role !== "PENGEPUL" && state.role !== "FASILITAS") {
          return <NoAccess what="konfirmasi terima" />;
        }
        if (!batch) return <BatchMissing id={batchId} />;
        if (!canReceive(batch, state.role)) {
          return (
            <BatchBlocked
              batch={batch}
              message={`Tidak ada kiriman ${batch.id} yang menunggu konfirmasi Anda.`}
            />
          );
        }
        return <ReceiveForm batch={batch} role={state.role} />;
      }}
    </StoreGate>
  );
}

function ReceiveForm({ batch, role }: { batch: Batch; role: Role }) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const navigate = useNavigate();

  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onConfirm() {
    setFormError(null);
    setSaving(true);
    const result = await confirmReceive(
      role,
      { batchId: batch.id },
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
        title={`Konfirmasi terima ${batch.id}`}
        lead={`${batch.holder} mengirim ${formatKg(batch.weight)}. Tanda tangani transaksi untuk mengesahkan serah terima ke Devnet.`}
      />
      <BatchSummary batch={batch} />
      <div className="max-w-md space-y-4">
        <FormError message={formError} />
        <button type="button" className={btnPrimary} disabled={saving} onClick={() => void onConfirm()}>
          {saving ? "Menandatangani & mengirim…" : "Tanda tangani & konfirmasi terima"}
        </button>
      </div>
    </>
  );
}