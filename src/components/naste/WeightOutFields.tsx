import { formatKg } from "@/lib/naste/format";
import { MAX_REASON_LENGTH, lossOf, needsAudit, parseWeight } from "@/lib/naste/rules";

import { Badge, Field, inputClass } from "./ui";

/** Shared by the send and PROCESSED forms: output weight, live loss, and the loss reason. */
export function WeightOutFields({
  weightIn,
  weightOut,
  reason,
  onWeightOut,
  onReason,
  weightError,
  reasonError,
}: {
  weightIn: number;
  weightOut: string;
  reason: string;
  onWeightOut: (value: string) => void;
  onReason: (value: string) => void;
  weightError: string | null;
  reasonError: string | null;
}) {
  const parsed = parseWeight(weightOut);
  const loss = "value" in parsed && parsed.value <= weightIn ? lossOf(weightIn, parsed.value) : null;

  return (
    <>
      <Field label="Berat masuk (kg)" htmlFor="weight-in" hint="Diambil dari catatan terakhir batch.">
        <input id="weight-in" className={inputClass} value={weightIn} disabled readOnly />
      </Field>
      <Field
        label="Berat keluar (kg)"
        htmlFor="weight-out"
        hint="Tidak boleh melebihi berat masuk."
        error={weightError}
      >
        <input
          id="weight-out"
          className={inputClass}
          inputMode="decimal"
          value={weightOut}
          maxLength={12}
          autoComplete="off"
          onChange={(e) => onWeightOut(e.target.value)}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
        <span className="text-muted-foreground">Susut:</span>
        <span className="font-mono font-bold">{loss === null ? "—" : formatKg(loss)}</span>
        {loss !== null && needsAudit(weightIn, loss) ? (
          <Badge tone="warning">Perlu audit</Badge>
        ) : null}
      </div>
      <Field
        label="Alasan susut"
        htmlFor="reason"
        hint="Wajib diisi bila ada susut."
        error={reasonError}
      >
        <textarea
          id="reason"
          className={`${inputClass} py-2`}
          rows={3}
          maxLength={MAX_REASON_LENGTH}
          value={reason}
          onChange={(e) => onReason(e.target.value)}
        />
      </Field>
    </>
  );
}
