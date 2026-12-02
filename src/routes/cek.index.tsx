import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import jsQR from "jsqr";
import {
  ArrowRight,
  Camera,
  ImageUp,
  QrCode,
  Recycle,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { AlurSistem } from "@/components/naste/AlurSistem";
import { StatusBadges } from "@/components/naste/BatchCard";
import { ThemeToggle } from "@/components/naste/ThemeToggle";
import { StoreGate, btnPrimary, btnSecondary, inputClass } from "@/components/naste/ui";
import { deriveBatches } from "@/lib/naste/batches";
import { formatKg } from "@/lib/naste/format";
import { pageHead } from "@/lib/naste/head";

export const Route = createFileRoute("/cek/")({
  head: () =>
    pageHead(
      "Verifikasi Publik Batch",
      "Periksa integritas rantai hash dan bukti on-chain batch daur ulang PET secara publik.",
    ),
  component: PublicLookupPage,
});

function extractBatchIdFromQr(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return "";
  const urlMatch = trimmed.match(/\/cek\/([^/?#]+)/i);
  if (urlMatch?.[1]) {
    return decodeURIComponent(urlMatch[1]).trim().toUpperCase();
  }
  return trimmed.toUpperCase();
}

function PublicLookupPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function goToBatch(rawId: string) {
    const cleaned = extractBatchIdFromQr(rawId);
    if (!cleaned) return;
    setScannerOpen(false);
    void navigate({ to: "/cek/$batchId", params: { batchId: cleaned } });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    goToBatch(query);
  }

  useEffect(() => {
    if (!scannerOpen) return;

    let active = true;
    let stream: MediaStream | null = null;
    let frameId = 0;

    async function startCamera() {
      setScanError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanError(
          "Peramban tidak mendukung akses kamera langsung. Gunakan tombol Unggah Gambar QR di bawah.",
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const scanLoop = () => {
          if (!active) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c && v.readyState === v.HAVE_ENOUGH_DATA) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imageData = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: "dontInvert",
              });
              if (code?.data) {
                const extracted = extractBatchIdFromQr(code.data);
                if (extracted) {
                  setScannerOpen(false);
                  void navigate({ to: "/cek/$batchId", params: { batchId: extracted } });
                  return;
                }
              }
            }
          }
          frameId = requestAnimationFrame(scanLoop);
        };

        frameId = requestAnimationFrame(scanLoop);
      } catch {
        if (active) {
          setScanError(
            "Kamera tidak dapat diakses atau izin ditolak. Gunakan tombol Unggah Gambar QR di bawah.",
          );
        }
      }
    }

    void startCamera();

    return () => {
      active = false;
      cancelAnimationFrame(frameId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [scannerOpen, navigate]);

  function onUploadQrImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setScanError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setScanError("Gagal memproses gambar QR.");
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (!code?.data) {
          setScanError("Kode QR tidak terbaca pada gambar tersebut. Pastikan gambar jelas.");
          return;
        }
        goToBatch(code.data);
      };
      img.onerror = () => setScanError("File gambar tidak valid.");
      if (typeof reader.result === "string") {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-8">
          <Link to="/cek" className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-highlight shadow-card">
              <Recycle className="size-6" aria-hidden />
            </span>
            <div>
              <span className="block text-xl font-extrabold tracking-[0.18em] text-primary">
                NASTE
              </span>
              <span className="block text-[11px] text-muted-foreground">
                Portal Verifikasi Publik
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link to="/login" className={`${btnSecondary} !min-h-10 !px-3 !text-xs`}>
              Portal Mitra
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 md:px-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <ShieldCheck className="size-3.5" aria-hidden />
            Verifikasi Terbuka · Tanpa Login Mitra
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Cek Integritas & Jejak Batch PET
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
            Masukkan ID Batch yang tertera pada kemasan atau pindai kode QR untuk memeriksa riwayat
            perpindahan, keseimbangan massa, dan bukti on-chain Solana Devnet.
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="mt-6 flex flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Contoh: PET-001, PET-002, atau FLK-001"
              aria-label="Masukkan ID Batch"
              className={`${inputClass} !pl-9 font-mono uppercase`}
            />
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen((prev) => !prev)}
            className={`${btnSecondary} inline-flex items-center justify-center gap-2`}
          >
            <QrCode className="size-4" aria-hidden />
            <span>{scannerOpen ? "Tutup Kamera" : "Scan QR"}</span>
          </button>
          <button
            type="submit"
            disabled={query.trim() === ""}
            className={`${btnPrimary} inline-flex items-center justify-center gap-2`}
          >
            <span>Periksa Batch</span>
            <ArrowRight className="size-4" aria-hidden />
          </button>
        </form>

        {scannerOpen ? (
          <section
            aria-label="Pemindai Kode QR Batch"
            className="mt-4 rounded-xl border border-primary/40 bg-card p-4 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Camera className="size-4 text-primary" aria-hidden />
                <span>Arahkan Kode QR Batch ke Kamera</span>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                aria-label="Tutup pemindai QR"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="relative mx-auto aspect-video max-w-md overflow-hidden rounded-lg border border-border bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />
            </div>

            {scanError ? (
              <p className="mt-3 text-xs font-semibold text-destructive">{scanError}</p>
            ) : (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Otomatis membuka halaman verifikasi begitu QR Code terdeteksi.
              </p>
            )}

            <div className="mt-3 flex justify-center border-t border-border pt-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={onUploadQrImage}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`${btnSecondary} !min-h-9 !px-3 !text-xs inline-flex items-center gap-1.5`}
              >
                <ImageUp className="size-3.5" aria-hidden />
                <span>Unggah Gambar QR</span>
              </button>
            </div>
          </section>
        ) : null}

        <StoreGate>
          {(state) => {
            const batches = deriveBatches(state.events);
            return (
              <section className="mt-8">
                <div className="mb-3 flex items-center gap-2">
                  <QrCode className="size-4 text-primary" aria-hidden />
                  <h2 className="text-sm font-bold text-foreground">
                    Batch Tersedia untuk Uji Pindai ({batches.length})
                  </h2>
                </div>

                {batches.length === 0 ? (
                  <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
                    Belum ada data batch tersimpan di browser ini.
                  </p>
                ) : (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {batches.map((b) => (
                      <li key={b.id}>
                        <Link
                          to="/cek/$batchId"
                          params={{ batchId: b.id }}
                          className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono text-base font-extrabold text-primary">
                              {b.id}
                            </span>
                            <span className="font-mono text-sm font-bold">
                              {formatKg(b.weight)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Pemegang saat ini: <span className="font-mono">{b.holder}</span> ·{" "}
                            {b.events.length} event
                          </p>
                          <div className="mt-2.5">
                            <StatusBadges batch={b} />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          }}
        </StoreGate>
        <div className="mt-8">
          <AlurSistem />
        </div>
      </main>
    </div>
  );
}