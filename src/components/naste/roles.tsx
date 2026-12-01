import { Factory, ShieldCheck, Truck, Warehouse, type LucideIcon } from "lucide-react";

import { ROLE_LABEL } from "@/lib/naste/rules";
import type { Role } from "@/lib/naste/types";

/** One colour and icon per role. Full class strings so Tailwind can see them. */
export const ROLE_STYLE: Record<Role, { icon: LucideIcon; badge: string; fill: string }> = {
  BANK_SAMPAH: {
    icon: Warehouse,
    badge: "border-role-bank/30 bg-role-bank/12 text-role-bank",
    fill: "var(--role-bank)",
  },
  PENGEPUL: {
    icon: Truck,
    badge: "border-role-pengepul/30 bg-role-pengepul/12 text-role-pengepul",
    fill: "var(--role-pengepul)",
  },
  FASILITAS: {
    icon: Factory,
    badge: "border-role-fasilitas/30 bg-role-fasilitas/12 text-role-fasilitas",
    fill: "var(--role-fasilitas)",
  },
  AUDITOR: {
    icon: ShieldCheck,
    badge: "border-role-auditor/30 bg-role-auditor/12 text-role-auditor",
    fill: "var(--role-auditor)",
  },
};

export function RoleBadge({ role }: { role: Role }) {
  const { icon: Icon, badge } = ROLE_STYLE[role];
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${badge}`}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{ROLE_LABEL[role]}</span>
    </span>
  );
}
