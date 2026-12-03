import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Lock, QrCode, Recycle } from "lucide-react";

import { AlurSistem } from "@/components/naste/AlurSistem";
import { ROLE_STYLE, RoleBadge } from "@/components/naste/roles";
import { ThemeToggle } from "@/components/naste/ThemeToggle";
import { btnPrimary } from "@/components/naste/ui";
import { pageHead } from "@/lib/naste/head";
import { PARTNER_ID, ROLES, ROLE_LABEL } from "@/lib/naste/rules";
import { setRole, useStore } from "@/lib/naste/store";
import type { Role } from "@/lib/naste/types";

export const Route = createFileRoute("/login")({
  head: () =>
    pageHead(
      "Masuk Mitra",
      "Pilih akun mitra operasional atau Auditor untuk masuk ke sistem keterlacakan NASTE.",
    ),
  component: LoginPage,
});

const ROLE_DESC: Record<Role, { subtitle: string; akses: string }> = {
  BANK_SAMPAH: {
    subtitle: "Pengelola Bank Sampah / Dawis",
    akses: "Membuat batch PET awal (berat, foto bukti) dan menyerahkan batch ke Pengepul.",
  },
  PENGEPUL: {
    subtitle: "Mitra Pengepul Material",
    akses: "Menerima serah terima batch dari Bank Sampah dan meneruskannya ke Fasilitas Daur Ulang.",
  },
  FASILITAS: {
    subtitle: "Fasilitas Pemrosesan Daur Ulang",
    akses: "Menerima batch PET dari Pengepul dan mencatat hasil pengolahan menjadi Flake PET.",
  },
  AUDITOR: {
    subtitle: "Auditor Independen (Read-Only)",
    akses: "Memeriksa riwayat batch, memverifikasi rantai hash terhadap Memo Devnet, dan audit AI.",
  },
};

function LoginPage() {
  const navigate = useNavigate();
  const state = useStore();

  function masukSebagai(role: Role) {
    setRole(role);
    void navigate({ to: "/" });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-highlight shadow-card">
              <Recycle className="size-6" aria-hidden />
            </span>
            <div>
              <span className="block text-xl font-extrabold tracking-[0.18em] text-primary">
                NASTE
              </span>
              <span className="block text-[11px] text-muted-foreground">
                Keterlacakan Material Daur Ulang PET
              </span>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-8 md:px-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Masuk ke Portal Mitra NASTE
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
            Pilih akun peran sesuai hak akses operasional Anda pada rantai pasok daur ulang plastik
            PET.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {ROLES.map((role) => {
            const { icon: Icon } = ROLE_STYLE[role];
            const info = ROLE_DESC[role];
            const aktif = state.role === role;

            return (
              <div
                key={role}
                className={`flex flex-col justify-between rounded-xl border bg-card p-5 transition-shadow hover:shadow-md ${
                  aktif ? "border-primary ring-1 ring-primary/30" : "border-border"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <RoleBadge role={role} />
                    <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                      ID: {PARTNER_ID[role]}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <Icon className="size-4 text-muted-foreground" aria-hidden />
                    <h2 className="text-sm font-bold text-foreground">{info.subtitle}</h2>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {info.akses}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => masukSebagai(role)}
                  className={`${btnPrimary} mt-5 inline-flex w-full items-center justify-center gap-2`}
                >
                  <span>Masuk sebagai {ROLE_LABEL[role]}</span>
                  <ArrowRight className="size-4" aria-hidden />
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-6">
          <AlurSistem />
        </div>

        <div className="mt-6 flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <strong>Perlindungan Data Pribadi (UU PDP):</strong> Sistem menggunakan pengenal pseudonim (
            <span className="font-mono">BS-01</span>, <span className="font-mono">PG-01</span>,{" "}
            <span className="font-mono">FD-01</span>, <span className="font-mono">AUD-01</span>)
            untuk memisahkan identitas mitra dari catatan publik blockchain.
          </span>
        </div>
        <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <QrCode className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="text-sm font-bold text-foreground">
                Pembeli atau Pihak Ketiga?
              </p>
              <p className="text-xs text-muted-foreground">
                Cek integritas batch PET & bukti blockchain secara publik tanpa perlu akun mitra.
              </p>
            </div>
          </div>
          <Link
            to="/cek"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary bg-card px-3.5 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <span>Verifikasi Publik</span>
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </main>
    </div>
  );
}