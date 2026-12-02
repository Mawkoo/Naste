import { ArrowRight, Lock, PackagePlus, QrCode, Recycle } from "lucide-react";

const LANGKAH_ALUR = [
  {
    nomor: "1",
    kode: "BS-01",
    judul: "Pencatatan Awal Batch",
    deskripsi:
      "Bank Sampah menimbang botol PET dan mengunggah foto bukti. Sistem otomatis membuat sidik jari digital (hash SHA-256) yang unik.",
    icon: PackagePlus,
  },
  {
    nomor: "2",
    kode: "PG-01 → FD-01",
    judul: "Serah Terima & Daur Ulang",
    deskripsi:
      "Perpindahan ke Pengepul hingga diolah menjadi Flake PET dicatat berantai. Susut berat > 30% otomatis ditandai perlu audit.",
    icon: Recycle,
  },
  {
    nomor: "3",
    kode: "Solana Devnet",
    judul: "Penguncian Segel Digital",
    deskripsi:
      "Hanya kode pseudonim dan hash catatan yang dikunci ke blockchain (tanpa nama asli atau foto) agar riwayat tidak bisa diubah diam-diam.",
    icon: Lock,
  },
  {
    nomor: "4",
    kode: "Publik & Auditor",
    judul: "Pindai QR & Verifikasi",
    deskripsi:
      "Pembeli maupun Auditor cukup memindai QR Code batch untuk mencocokkan catatan lokal dengan bukti on-chain secara instan.",
    icon: QrCode,
  },
] as const;

export function AlurSistem() {
  return (
    <section
      aria-labelledby="system-flow-title"
      className="rounded-xl border border-border bg-card p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="system-flow-title" className="text-base font-extrabold text-foreground">
            Bagaimana NASTE Bekerja? (Alur Keterlacakan)
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Blockchain di NASTE berfungsi sebagai segel digital anti-ubah pada riwayat perpindahan
            dan berat material PET.
          </p>
        </div>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LANGKAH_ALUR.map((item, idx) => {
          const Icon = item.icon;
          const bukanTerakhir = idx < LANGKAH_ALUR.length - 1;

          return (
            <li
              key={item.nomor}
              className="relative flex flex-col justify-between rounded-lg border border-border bg-background/70 p-3.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                    <Icon className="size-3.5" aria-hidden />
                    <span>Langkah {item.nomor}</span>
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                    {item.kode}
                  </span>
                </div>

                <h3 className="mt-2.5 text-sm font-bold text-foreground">{item.judul}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {item.deskripsi}
                </p>
              </div>

              {bukanTerakhir ? (
                <span
                  aria-hidden
                  className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-primary lg:hidden"
                >
                  <span>Lanjut ke Langkah {idx + 2}</span>
                  <ArrowRight className="size-3" />
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}