import crypto from "node:crypto";
import { Connection, PublicKey } from "@solana/web3.js";

const RPC_URL = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
const GENESIS = "GENESIS";

const connection = new Connection(RPC_URL, "confirmed");

function sha256Hex(input) {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

function canonicalPayload(e) {
  return JSON.stringify([
    e.id,
    e.batchId,
    e.type,
    e.weightIn,
    e.weightOut,
    e.loss,
    e.reason,
    e.from,
    e.to,
    e.timestamp,
  ]);
}

function computeEventHash(e, prevHash) {
  return sha256Hex(`${canonicalPayload(e)}|${prevHash}`);
}

function isValidBase58Signature(sig) {
  if (typeof sig !== "string") return false;
  return /^[1-9A-HJ-NP-Za-km-z]{64,96}$/.test(sig.trim());
}

/**
 * Memeriksa rantai hash lokal dan bukti transaksi Memo di Solana Devnet.
 * Backend bersifat read-only: tidak memiliki wallet maupun private key.
 */
export async function cekBuktiOnchain(batchData) {
  if (!batchData || typeof batchData !== "object") {
    return {
      ok: false,
      pesan: "Data batch tidak dikirim oleh aplikasi.",
    };
  }

  const batchId = String(batchData.batchId || "").trim();
  const events = Array.isArray(batchData.events) ? batchData.events : [];

  if (!batchId || events.length === 0) {
    return {
      ok: false,
      batchId,
      pesan: "Batch tidak memiliki riwayat event untuk diperiksa.",
    };
  }

  let rantaiHashLokalValid = true;
  let jumlahTercatatOnChain = 0;
  let jumlahCocok = 0;
  let jumlahBelumDijangkarkan = 0;
  let jumlahTidakCocok = 0;
  let perluAuditMassBalance = false;

  const detailEvent = [];

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const hashHitungUlang = computeEventHash(ev, ev.prevHash);
    const hashLokalCocok = hashHitungUlang === ev.hash;

    const nomorSekarang = Number(String(ev.id || "").replace(/^EV-/, ""));
    const nomorSebelumnya =
      i > 0 ? Number(String(events[i - 1].id || "").replace(/^EV-/, "")) : 0;
    const berurutanLangsung =
      i > 0 &&
      Number.isInteger(nomorSekarang) &&
      Number.isInteger(nomorSebelumnya) &&
      nomorSekarang === nomorSebelumnya + 1;

    const sambunganPrevOk =
      nomorSekarang === 1
        ? ev.prevHash === GENESIS
        : berurutanLangsung
          ? ev.prevHash === events[i - 1].hash
          : typeof ev.prevHash === "string" && ev.prevHash.length === 64;

    if (!hashLokalCocok || !sambunganPrevOk) {
      rantaiHashLokalValid = false;
    }

    if (ev.weightIn > 0 && ev.loss / ev.weightIn > 0.3) {
      perluAuditMassBalance = true;
    }

    if (!ev.txSignature) {
      jumlahBelumDijangkarkan++;
      detailEvent.push({
        eventId: ev.id,
        type: ev.type,
        from: ev.from,
        to: ev.to,
        weightIn: ev.weightIn,
        weightOut: ev.weightOut,
        loss: ev.loss,
        hashLokalCocok,
        statusChain: "BELUM_DIJANGKARKAN",
        signers: [],
        blockTime: null,
        keterangan: "Event belum dijangkarkan ke Solana Devnet (tidak memiliki txSignature).",
      });
      continue;
    }

    jumlahTercatatOnChain++;

    if (!isValidBase58Signature(ev.txSignature)) {
      jumlahTidakCocok++;
      detailEvent.push({
        eventId: ev.id,
        type: ev.type,
        from: ev.from,
        to: ev.to,
        weightIn: ev.weightIn,
        weightOut: ev.weightOut,
        loss: ev.loss,
        hashLokalCocok,
        statusChain: "TIDAK_COCOK",
        signers: [],
        blockTime: null,
        keterangan: "Format txSignature tidak valid.",
      });
      continue;
    }

    try {
      const tx = await connection.getParsedTransaction(ev.txSignature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });

      if (!tx) {
        jumlahTidakCocok++;
        detailEvent.push({
          eventId: ev.id,
          type: ev.type,
          from: ev.from,
          to: ev.to,
          weightIn: ev.weightIn,
          weightOut: ev.weightOut,
          loss: ev.loss,
          hashLokalCocok,
          statusChain: "TIDAK_COCOK",
          signers: [],
          blockTime: null,
          keterangan: "Transaksi tidak ditemukan di jaringan Solana Devnet.",
        });
        continue;
      }

      const signers = tx.transaction.message.accountKeys
        .filter((k) => k.signer)
        .map((k) => k.pubkey.toBase58());

      const blockTime = tx.blockTime
        ? new Date(tx.blockTime * 1000).toISOString()
        : null;

      if (tx.meta?.err) {
        jumlahTidakCocok++;
        detailEvent.push({
          eventId: ev.id,
          type: ev.type,
          from: ev.from,
          to: ev.to,
          weightIn: ev.weightIn,
          weightOut: ev.weightOut,
          loss: ev.loss,
          hashLokalCocok,
          statusChain: "TIDAK_COCOK",
          signers,
          blockTime,
          keterangan: "Transaksi di Solana Devnet berstatus error.",
        });
        continue;
      }

      let memoText = null;
      for (const ix of tx.transaction.message.instructions) {
        const isMemo =
          ix.program === "spl-memo" ||
          (ix.programId && new PublicKey(ix.programId).toBase58() === MEMO_PROGRAM_ID);
        if (isMemo && typeof ix.parsed === "string") {
          memoText = ix.parsed;
          break;
        }
      }

      if (!memoText) {
        jumlahTidakCocok++;
        detailEvent.push({
          eventId: ev.id,
          type: ev.type,
          from: ev.from,
          to: ev.to,
          weightIn: ev.weightIn,
          weightOut: ev.weightOut,
          loss: ev.loss,
          hashLokalCocok,
          statusChain: "TIDAK_COCOK",
          signers,
          blockTime,
          keterangan: "Instruksi Memo tidak ditemukan dalam transaksi.",
        });
        continue;
      }

      const parts = memoText.split("|");
      if (parts.length < 5 || parts[0] !== "NASTE") {
        jumlahTidakCocok++;
        detailEvent.push({
          eventId: ev.id,
          type: ev.type,
          from: ev.from,
          to: ev.to,
          weightIn: ev.weightIn,
          weightOut: ev.weightOut,
          loss: ev.loss,
          hashLokalCocok,
          statusChain: "TIDAK_COCOK",
          signers,
          blockTime,
          keterangan: "Format muatan Memo tidak sesuai standar NASTE.",
        });
        continue;
      }

      // Event RECEIVED berbagi transaksi dual-signature dengan TRANSFERRED pasangannya
      const pairedTransfer =
        ev.type === "RECEIVED"
          ? events.find(
              (other) =>
                other.batchId === ev.batchId &&
                other.type === "TRANSFERRED" &&
                other.txSignature === ev.txSignature,
            )
          : undefined;

      const expectedType = pairedTransfer ? "TRANSFERRED" : ev.type;
      const expectedHash = pairedTransfer ? pairedTransfer.hash : ev.hash;

      const [, memoBatchId, memoType, memoHash] = parts;
      const cocok =
        memoBatchId === ev.batchId &&
        memoType === expectedType &&
        memoHash === expectedHash &&
        hashLokalCocok;

      if (cocok) {
        jumlahCocok++;
        detailEvent.push({
          eventId: ev.id,
          type: ev.type,
          from: ev.from,
          to: ev.to,
          weightIn: ev.weightIn,
          weightOut: ev.weightOut,
          loss: ev.loss,
          hashLokalCocok,
          statusChain: "COCOK",
          signers,
          jumlahPenandatangan: signers.length,
          blockTime,
          keterangan: pairedTransfer
            ? `Cocok melalui transaksi dual-signature bersama ${pairedTransfer.id} (${signers.length} penandatangan).`
            : "ID batch, tipe event, dan hash cocok dengan Memo di Solana Devnet.",
        });
      } else {
        jumlahTidakCocok++;
        detailEvent.push({
          eventId: ev.id,
          type: ev.type,
          from: ev.from,
          to: ev.to,
          weightIn: ev.weightIn,
          weightOut: ev.weightOut,
          loss: ev.loss,
          hashLokalCocok,
          statusChain: "TIDAK_COCOK",
          signers,
          blockTime,
          keterangan: !hashLokalCocok
            ? "Hash data lokal telah berubah dan tidak cocok dengan Memo di chain!"
            : `Ketidakcocokan antara data lokal dan Memo chain (chain: ${memoBatchId}|${memoType}).`,
        });
      }
    } catch (err) {
      jumlahTidakCocok++;
      detailEvent.push({
        eventId: ev.id,
        type: ev.type,
        from: ev.from,
        to: ev.to,
        weightIn: ev.weightIn,
        weightOut: ev.weightOut,
        loss: ev.loss,
        hashLokalCocok,
        statusChain: "TIDAK_COCOK",
        signers: [],
        blockTime: null,
        keterangan: `Gagal membaca transaksi dari Devnet: ${err instanceof Error ? err.message : "RPC error"}`,
      });
    }
  }

  let ringkasanStatus = "BELUM_DIJANGKARKAN";
  if (!rantaiHashLokalValid || jumlahTidakCocok > 0) {
    ringkasanStatus = "TIDAK_COCOK_TERDETEKSI_MANIPULASI";
  } else if (jumlahCocok > 0 && jumlahBelumDijangkarkan === 0) {
    ringkasanStatus = "SEMUA_EVENT_COCOK_ONCHAIN";
  } else if (jumlahCocok > 0 && jumlahBelumDijangkarkan > 0) {
    ringkasanStatus = "SEBAGIAN_COCOK_ONCHAIN";
  }

  return {
    ok: true,
    batchId,
    ringkasanStatus,
    rantaiHashLokalValid,
    perluAuditMassBalance,
    jumlahEvent: events.length,
    jumlahTercatatOnChain,
    jumlahCocok,
    jumlahBelumDijangkarkan,
    jumlahTidakCocok,
    detailEvent,
  };
}