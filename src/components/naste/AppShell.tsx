import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { ROLES, ROLE_LABEL, PARTNER_ID, canCreate } from "@/lib/naste/rules";
import { clearAll, resetDemo, setRole, useStore } from "@/lib/naste/store";
import type { Role } from "@/lib/naste/types";

import { btnSecondary } from "./ui";

const navLink =
  "inline-flex min-h-11 items-center border-b-2 border-transparent px-1 text-sm font-semibold text-muted-foreground hover:text-foreground";
const navActive = { className: `${navLink} border-primary! text-foreground!` };

export function AppShell({ children }: { children: ReactNode }) {
  const state = useStore();
  const ready = state.status === "ready";

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b-2 border-foreground bg-card">
        <div className="mx-auto w-full max-w-4xl px-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 py-3">
            <Link to="/" className="min-w-0">
              <span className="block font-mono text-2xl leading-none font-bold tracking-[0.2em] text-primary">
                NASTE
              </span>
              <span className="mt-1 block truncate text-xs text-muted-foreground">
                Jejak batch PET sampai flake
              </span>
            </Link>
            <div className="shrink-0">
              <label
                htmlFor="role"
                className="mb-1 block font-mono text-[0.65rem] font-bold tracking-widest text-muted-foreground uppercase"
              >
                Peran (login tiruan)
              </label>
              <select
                id="role"
                className="min-h-11 w-full rounded-md border border-input bg-card px-2 text-sm font-semibold text-foreground disabled:text-muted-foreground"
                value={state.role}
                disabled={!ready}
                onChange={(e) => setRole(e.target.value as Role)}
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABEL[role]} ({PARTNER_ID[role]})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <nav aria-label="Menu utama" className="flex gap-5">
            <Link to="/" className={navLink} activeProps={navActive} activeOptions={{ exact: true }}>
              Dashboard
            </Link>
            {ready && canCreate(state.role) ? (
              <Link to="/buat" className={navLink} activeProps={navActive}>
                Buat batch
              </Link>
            ) : null}
            {ready && state.role === "AUDITOR" ? (
              <Link to="/auditor" className={navLink} activeProps={navActive}>
                Auditor
              </Link>
            ) : null}
          </nav>
        </div>
      </header>

      <p className="border-b border-border bg-accent px-4 py-2 text-center text-xs text-accent-foreground">
        Sistem hanya membuktikan data tidak berubah sejak dicatat, bukan kebenaran fisik berat atau
        jenis plastik.
      </p>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">{children}</main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Prototype. Semua data hanya tersimpan di browser ini.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={btnSecondary}
              disabled={state.status === "loading"}
              onClick={() => {
                if (window.confirm("Kembalikan semua data ke data contoh?")) void resetDemo();
              }}
            >
              Reset data demo
            </button>
            <button
              type="button"
              className={btnSecondary}
              disabled={!ready}
              onClick={() => {
                if (window.confirm("Hapus semua data, termasuk data contoh?")) void clearAll();
              }}
            >
              Kosongkan data
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
