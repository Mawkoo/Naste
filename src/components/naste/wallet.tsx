import { WalletAdapterNetwork } from "@solana/wallet-adapter-base";
import { ConnectionProvider, WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import { WalletModalProvider, WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { clusterApiUrl } from "@solana/web3.js";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { checkPartnerWallet } from "@/lib/naste/rules";
import type { Role } from "@/lib/naste/types";

export function NasteWalletProvider({ children }: { children: ReactNode }) {
  const endpoint = useMemo(() => clusterApiUrl(WalletAdapterNetwork.Devnet), []);
  const wallets = useMemo(() => [], []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

export function WalletConnectButton() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="h-11 w-36 animate-pulse rounded-lg border border-border bg-muted" />;
  }

  return (
    <WalletMultiButton
      style={{ height: "2.75rem", borderRadius: "0.5rem", fontSize: "0.875rem" }}
    />
  );
}

export function WalletRoleStatus({ role }: { role: Role }) {
  const { publicKey } = useWallet();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || role === "AUDITOR") return null;

  const check = checkPartnerWallet(role, publicKey?.toBase58());
  if (check.ok) {
    return (
      <span className="hidden rounded-md bg-emerald-500/15 px-2 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 xl:inline-block">
        Wallet cocok
      </span>
    );
  }

  return (
    <span
      title={check.error}
      className="hidden rounded-md bg-destructive/15 px-2 py-1 text-xs font-medium text-destructive xl:inline-block"
    >
      Wallet tidak sesuai peran
    </span>
  );
}