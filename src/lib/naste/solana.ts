import { Buffer } from "buffer";
import {
  PublicKey,
  Transaction,
  TransactionInstruction,
  type Connection,
} from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";

import type { LedgerEvent } from "./types";

if (typeof globalThis !== "undefined" && !globalThis.Buffer) {
  globalThis.Buffer = Buffer;
}

export const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
);

export function formatMemoPayload(
  event: Pick<LedgerEvent, "batchId" | "type" | "hash" | "timestamp">,
): string {
  return `NASTE|${event.batchId}|${event.type}|${event.hash}|${event.timestamp}`;
}

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export interface SolanaSignerContext {
  connection: Connection;
  publicKey: PublicKey | null;
  sendTransaction?: WalletContextState["sendTransaction"];
  signTransaction?: WalletContextState["signTransaction"];
}

/** Mengirim transaksi Memo satu penandatangan ke Devnet dan menunggu konfirmasi. */
export async function anchorSingleMemo(
  ctx: SolanaSignerContext,
  memoText: string,
): Promise<string> {
  if (!ctx.publicKey || !ctx.sendTransaction) {
    throw new Error("Dompet Phantom belum terhubung.");
  }

  const instruction = new TransactionInstruction({
    keys: [{ pubkey: ctx.publicKey, isSigner: true, isWritable: false }],
    programId: MEMO_PROGRAM_ID,
    data: Buffer.from(memoText, "utf-8"),
  });

  const { blockhash, lastValidBlockHeight } =
    await ctx.connection.getLatestBlockhash("confirmed");

  const tx = new Transaction({
    feePayer: ctx.publicKey,
    blockhash,
    lastValidBlockHeight,
  }).add(instruction);

  const signature = await ctx.sendTransaction(tx, ctx.connection);
  const confirmation = await ctx.connection.confirmTransaction(
    { signature, blockhash, lastValidBlockHeight },
    "confirmed",
  );
  if (confirmation.value.err) {
    throw new Error(
      `Transaksi Memo gagal dikonfirmasi di Solana Devnet: ${JSON.stringify(confirmation.value.err)}`,
    );
  }

  return signature;
}

/** Langkah 1 Dual-Signature: pengirim menyusun & menandatangani sebagian transaksi Memo. */
export async function createPartialDualMemo(
  ctx: SolanaSignerContext,
  recipientAddress: string,
  memoText: string,
): Promise<string> {
  if (!ctx.publicKey || !ctx.signTransaction) {
    throw new Error("Dompet Phantom pengirim belum terhubung.");
  }

  let recipientPubkey: PublicKey;
  try {
    recipientPubkey = new PublicKey(recipientAddress);
  } catch {
    throw new Error("Alamat wallet penerima pada konfigurasi mitra tidak valid.");
  }

  const instruction = new TransactionInstruction({
    keys: [
      { pubkey: ctx.publicKey, isSigner: true, isWritable: false },
      { pubkey: recipientPubkey, isSigner: true, isWritable: false },
    ],
    programId: MEMO_PROGRAM_ID,
    data: Buffer.from(memoText, "utf-8"),
  });

  const { blockhash, lastValidBlockHeight } =
    await ctx.connection.getLatestBlockhash("confirmed");

  const tx = new Transaction({
    feePayer: ctx.publicKey,
    blockhash,
    lastValidBlockHeight,
  }).add(instruction);

  const partiallySigned = await ctx.signTransaction(tx);
  const serialized = partiallySigned.serialize({
    requireAllSignatures: false,
    verifySignatures: false,
  });

  return Buffer.from(serialized).toString("base64");
}

/** Langkah 2 Dual-Signature: penerima menandatangani transaksi yang sama lalu mengirim ke Devnet. */
export async function completeDualMemo(
  ctx: SolanaSignerContext,
  pendingTxBase64: string,
): Promise<string> {
  if (!ctx.publicKey || !ctx.signTransaction) {
    throw new Error("Dompet Phantom penerima belum terhubung.");
  }

  const tx = Transaction.from(Buffer.from(pendingTxBase64, "base64"));
  const blockhash = tx.recentBlockhash;
  if (!blockhash) {
    throw new Error("Data transaksi tertunda tidak memiliki blockhash.");
  }

  const validCheck = await ctx.connection.isBlockhashValid(blockhash, {
    commitment: "confirmed",
  });
  if (!validCheck.value) {
    throw new Error(
      "Blockhash transaksi sudah kedaluwarsa (melebihi batas waktu ~60–90 detik sejak pengirim menandatangani). Status batch tetap PENDING dan serah terima belum sah.",
    );
  }

  const fullySigned = await ctx.signTransaction(tx);

  try {
    const signature = await ctx.connection.sendRawTransaction(fullySigned.serialize());
    const confirmation = await ctx.connection.confirmTransaction(signature, "confirmed");
    if (confirmation.value.err) {
      throw new Error(
        `Transaksi dual-signature gagal di Solana Devnet: ${JSON.stringify(confirmation.value.err)}`,
      );
    }
    return signature;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (/blockhash not found|block height exceeded|expired/i.test(msg)) {
      throw new Error(
        "Blockhash transaksi kedaluwarsa sebelum terkonfirmasi di jaringan. Status batch tetap PENDING.",
      );
    }
    throw error;
  }
}

export interface OnChainVerifyResult {
  status: "COCOK" | "TIDAK_COCOK" | "BELUM_DIJANGKARKAN";
  signers: string[];
  blockTime: string | null;
  memoText: string | null;
  reason: string;
}

/** Membaca transaksi Memo dari Solana Devnet dan mencocokkannya dengan event lokal. */
export async function verifyEventOnChain(
  connection: Connection,
  event: LedgerEvent,
  allEvents: readonly LedgerEvent[] = [],
): Promise<OnChainVerifyResult> {
  if (!event.txSignature) {
    return {
      status: "BELUM_DIJANGKARKAN",
      signers: [],
      blockTime: null,
      memoText: null,
      reason: "Event belum memiliki transaksi Memo di Solana Devnet (dianggap belum terverifikasi).",
    };
  }

  try {
    const tx = await connection.getParsedTransaction(event.txSignature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });

    if (!tx) {
      return {
        status: "TIDAK_COCOK",
        signers: [],
        blockTime: null,
        memoText: null,
        reason: "Transaksi tidak ditemukan di Solana Devnet.",
      };
    }

    const signers = tx.transaction.message.accountKeys
      .filter((k) => k.signer)
      .map((k) => k.pubkey.toBase58());

    const blockTime = tx.blockTime
      ? new Date(tx.blockTime * 1000).toLocaleString("id-ID", {
          dateStyle: "medium",
          timeStyle: "medium",
        })
      : null;

    if (tx.meta?.err) {
      return {
        status: "TIDAK_COCOK",
        signers,
        blockTime,
        memoText: null,
        reason: "Transaksi di Solana Devnet berstatus gagal (error).",
      };
    }

    let memoText: string | null = null;
    for (const ix of tx.transaction.message.instructions) {
      const isMemoProgram =
        ("program" in ix && ix.program === "spl-memo") ||
        ix.programId.toBase58() === MEMO_PROGRAM_ID.toBase58();
      if (isMemoProgram && "parsed" in ix && typeof ix.parsed === "string") {
        memoText = ix.parsed;
        break;
      }
    }

    if (!memoText) {
      return {
        status: "TIDAK_COCOK",
        signers,
        blockTime,
        memoText: null,
        reason: "Instruksi Memo tidak ditemukan dalam transaksi ini.",
      };
    }

    const parts = memoText.split("|");
    if (parts.length < 5 || parts[0] !== "NASTE") {
      return {
        status: "TIDAK_COCOK",
        signers,
        blockTime,
        memoText,
        reason: "Format muatan Memo tidak sesuai standar NASTE.",
      };
    }

    // Event RECEIVED berbagi satu transaksi Memo dual-signature dengan TRANSFERRED pasangannya.
    const pairedTransfer =
      event.type === "RECEIVED"
        ? allEvents.find(
            (e) =>
              e.batchId === event.batchId &&
              e.type === "TRANSFERRED" &&
              e.txSignature === event.txSignature,
          )
        : undefined;

    const expectedType = pairedTransfer ? "TRANSFERRED" : event.type;
    const expectedHash = pairedTransfer ? pairedTransfer.hash : event.hash;

    const [, memoBatchId, memoType, memoHash] = parts;
    const mismatchNotes: string[] = [];
    if (memoBatchId !== event.batchId) {
      mismatchNotes.push(`ID batch berbeda (chain: ${memoBatchId}, lokal: ${event.batchId})`);
    }
    if (memoType !== expectedType) {
      mismatchNotes.push(`Tipe event berbeda (chain: ${memoType}, lokal: ${expectedType})`);
    }
    if (memoHash !== expectedHash) {
      mismatchNotes.push("Hash event tidak cocok dengan catatan Memo di chain");
    }

    if (mismatchNotes.length > 0) {
      return {
        status: "TIDAK_COCOK",
        signers,
        blockTime,
        memoText,
        reason: mismatchNotes.join("; "),
      };
    }

    return {
      status: "COCOK",
      signers,
      blockTime,
      memoText,
      reason: pairedTransfer
        ? `Cocok via transaksi dual-signature bersama ${pairedTransfer.id} (${signers.length} penandatangan).`
        : "ID batch, tipe event, dan hash cocok dengan Memo di Solana Devnet.",
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal membaca RPC Solana Devnet.";
    return {
      status: "TIDAK_COCOK",
      signers: [],
      blockTime: null,
      memoText: null,
      reason: `Gagal menghubungi Devnet: ${msg}`,
    };
  }
}