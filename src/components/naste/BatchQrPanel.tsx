import { Link } from "@tanstack/react-router";
import { Check, Copy, Download, ExternalLink, QrCode } from "lucide-react";
import { useMemo, useState } from "react";

import { generateQrMatrix, qrToSvgString } from "@/lib/naste/qr";

import { btnSecondary } from "./ui";

export function BatchQrPanel({ batchId }: { batchId: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const verifyUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:8080";
    return `${origin}/cek/${encodeURIComponent(batchId)}`;
  }, [batchId]);

  const matrix = useMemo(() => generateQrMatrix(verifyUrl), [verifyUrl]);
  const margin = 3;
  const dim = matrix.length + margin * 2;

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika izin clipboard diblokir
    }
  }

  function onDownloadSvg() {
    const svg = qrToSvgString(verifyUrl);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `QR-NASTE-${batchId}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={`${btnSecondary} inline-flex items-center gap-1.5`}
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          <QrCode className="size-4" aria-hidden />
          <span>{open ? "Sembunyikan QR Publik" : "QR & Verifikasi Publik"}</span>
        </button>

        <Link
          to="/cek/$batchId"
          params={{ batchId }}
          className={`${btnSecondary} inline-flex items-center gap-1.5`}
        >
          <ExternalLink className="size-4" aria-hidden />
          <span>Buka Halaman Publik</span>
        </Link>
      </div>

      {open ? (
        <div className="mt-4 flex flex-col items-start gap-4 rounded-lg border border-border bg-muted/40 p-4 sm:flex-row sm:items-center">
          <div className="shrink-0 rounded-lg border border-border bg-white p-2 shadow-sm">
            <svg
              viewBox={`0 0 ${dim} ${dim}`}
              shapeRendering="crispEdges"
              className="size-36"
              role="img"
              aria-label={`Kode QR verifikasi publik untuk batch ${batchId}`}
            >
              <rect width={dim} height={dim} fill="#ffffff" />
              <g fill="#0f172a">
                {matrix.map((row, r) =>
                  row.map((dark, c) =>
                    dark ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c + margin}
                        y={r + margin}
                        width={1}
                        height={1}
                      />
                    ) : null,
                  ),
                )}
              </g>
            </svg>
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm font-bold text-foreground">
              Label QR Keterlacakan · <span className="font-mono">{batchId}</span>
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tempelkan kode QR ini pada kemasan karung atau bal plastik PET. Pihak ketiga dapat
              memindai untuk memeriksa rantai hash dan bukti on-chain tanpa akun mitra.
            </p>
            <p className="truncate rounded border border-border bg-card px-2.5 py-1.5 font-mono text-xs text-foreground">
              {verifyUrl}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                className={`${btnSecondary} inline-flex !min-h-9 items-center gap-1.5 !px-3 !text-xs`}
                onClick={() => void onCopy()}
              >
                {copied ? (
                  <>
                    <Check className="size-3.5 text-primary" aria-hidden />
                    <span>Tautan Disalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden />
                    <span>Salin Tautan</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className={`${btnSecondary} inline-flex !min-h-9 items-center gap-1.5 !px-3 !text-xs`}
                onClick={onDownloadSvg}
              >
                <Download className="size-3.5" aria-hidden />
                <span>Unduh QR (SVG)</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}