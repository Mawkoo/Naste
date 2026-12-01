import { Link, useRouterState } from "@tanstack/react-router";
import {
  Info,
  LayoutDashboard,
  PackagePlus,
  Recycle,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { ROLES, PARTNER_ID, canCreate } from "@/lib/naste/rules";
import { clearAll, resetDemo, setRole, useStore, type StoreState } from "@/lib/naste/store";
import type { Role } from "@/lib/naste/types";

import { RoleBadge } from "./roles";
import { ThemeToggle } from "./ThemeToggle";
import { btnSecondary } from "./ui";
import { WalletConnectButton, WalletRoleStatus } from "./wallet";

interface NavItem {
  to: "/" | "/buat" | "/auditor";
  label: string;
  icon: LucideIcon;
}

/** Menu entries a role may see. Anything not allowed is simply not listed. */
function navItems(state: StoreState): NavItem[] {
  const ready = state.status === "ready";
  const items: NavItem[] = [{ to: "/", label: "Dashboard", icon: LayoutDashboard }];
  if (ready && canCreate(state.role)) {
    items.push({ to: "/buat", label: "Buat batch", icon: PackagePlus });
  }
  if (ready && state.role === "AUDITOR") {
    items.push({ to: "/auditor", label: "Auditor", icon: ShieldCheck });
  }
  return items;
}

function isActive(pathname: string, to: NavItem["to"]) {
  return to === "/" ? pathname === "/" : pathname.startsWith(to);
}

export function AppShell({ children }: { children: ReactNode }) {
  const state = useStore();
  const ready = state.status === "ready";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const items = navItems(state);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="h-16 justify-center border-b border-sidebar-border px-4 group-data-[collapsible=icon]:px-2">
          <p className="truncate text-xs font-semibold text-muted-foreground group-data-[collapsible=icon]:hidden">
            Jejak batch PET sampai flake
          </p>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Menu utama</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(pathname, item.to)}
                      tooltip={item.label}
                      className="h-10 font-semibold"
                    >
                      <Link to={item.to}>
                        <item.icon aria-hidden />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border p-4 group-data-[collapsible=icon]:hidden">
          <p className="text-xs text-muted-foreground">Masuk sebagai</p>
          <div className="flex min-w-0 items-center gap-2">
            <RoleBadge role={state.role} />
            <span className="shrink-0 font-mono text-xs text-muted-foreground">
              {PARTNER_ID[state.role]}
            </span>
          </div>
        </SidebarFooter>
      </Sidebar>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col bg-background text-foreground">
        <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur-sm">
          <div className="grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 md:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <SidebarTrigger
                className="hidden size-10 shrink-0 md:inline-flex"
                aria-label="Buka atau tutup menu samping"
              />
              <Link to="/" className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-highlight shadow-card">
                  <Recycle className="size-6" aria-hidden />
                </span>
                <span className="text-xl font-extrabold tracking-[0.18em] text-primary">NASTE</span>
              </Link>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <label
                htmlFor="role"
                className="hidden text-xs font-semibold text-muted-foreground lg:block"
              >
                Peran (login tiruan)
              </label>
              <Select
                value={state.role}
                disabled={!ready}
                onValueChange={(value) => setRole(value as Role)}
              >
                <SelectTrigger
                  id="role"
                  aria-label="Peran (login tiruan)"
                  className="h-11 w-auto max-w-[12.5rem] gap-1.5 rounded-lg bg-card px-2"
                >
                  <RoleBadge role={state.role} />
                </SelectTrigger>
                <SelectContent align="end">
                  {ROLES.map((role) => (
                    <SelectItem key={role} value={role} className="min-h-11">
                      <span className="flex items-center gap-2">
                        <RoleBadge role={role} />
                        <span className="font-mono text-xs text-muted-foreground">
                          {PARTNER_ID[role]}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <WalletRoleStatus role={state.role} />
              <WalletConnectButton />
              <ThemeToggle />
            </div>
          </div>
        </header>

        <p className="flex items-start justify-center gap-2 border-b border-border bg-accent px-4 py-2 text-xs text-accent-foreground">
          <Info className="mt-px size-4 shrink-0" aria-hidden />
          <span>
            Sistem hanya membuktikan data tidak berubah sejak dicatat, bukan kebenaran fisik berat
            atau jenis plastik.
          </span>
        </p>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:px-8">
          <div key={pathname} className="animate-rise">
            {children}
          </div>
        </main>

        <footer className="border-t border-border bg-card pb-16 md:pb-0">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-8">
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

      <nav
        aria-label="Menu utama"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="mx-auto flex max-w-md">
          {items.map((item) => {
            const active = isActive(pathname, item.to);
            return (
              <li key={item.to} className="flex-1">
                <Link
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors duration-150 ${
                    active ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {active ? (
                    <span
                      className="absolute top-0 h-1 w-10 rounded-b-full bg-highlight"
                      aria-hidden
                    />
                  ) : null}
                  <item.icon className="size-5" aria-hidden />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </SidebarProvider>
  );
}
