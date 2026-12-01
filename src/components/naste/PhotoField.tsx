import { useEffect, useId, useState } from "react";

import { sha256Hex } from "@/lib/naste/hash";

import { Field } from "./ui";

const MAX_BYTES = 5 * 1024 * 1024;

/** Optional photo. Only its SHA-256 leaves this component; the preview lives in memory. */
export function PhotoField({ onHash }: { onHash: (hash: string | null) => void }) {
  const id = useId();
  const [preview, setPreview] = useState<string | null>(null);
  const [hash, setHash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function onChange(file: File | undefined) {
    setError(null);
    setHash(null);
    setPreview(null);
    onHash(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Berkas harus berupa gambar.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Ukuran foto paling besar 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const digest = await sha256Hex(await file.arrayBuffer());
      setHash(digest);
      setPreview(URL.createObjectURL(file));
      onHash(digest);
    } catch {
      setError("Foto tidak dapat dibaca.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Field
      label="Foto (opsional)"
      htmlFor={id}
      hint="Foto tidak disimpan. Hanya hash foto yang dicatat."
      error={error}
    >
      <input
        id={id}
        type="file"
        accept="image/*"
        className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-md file:border file:border-input file:bg-card file:px-3 file:text-sm file:font-semibold"
        onChange={(e) => void onChange(e.target.files?.[0])}
      />
      {busy ? <p className="mt-2 text-xs text-muted-foreground">Menghitung hash foto…</p> : null}
      {preview && hash ? (
        <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
          <img
            src={preview}
            alt="Pratinjau foto"
            className="h-20 w-20 rounded-md border border-border object-cover"
          />
          <p className="min-w-0 font-mono text-xs break-all text-muted-foreground">
            Hash foto: {hash}
          </p>
        </div>
      ) : null}
    </Field>
  );
}
