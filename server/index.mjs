import express from "express";
import { jalankanAgent } from "./agent.mjs";

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const HOST = "127.0.0.1";

app.use(express.json({ limit: "64kb" }));

const ALLOWED_EVENT_FIELDS = [
  "id",
  "batchId",
  "type",
  "weightIn",
  "weightOut",
  "loss",
  "reason",
  "from",
  "to",
  "timestamp",
  "prevHash",
  "hash",
  "anchorStatus",
  "txSignature",
  "outputBatchId",
];

/**
 * Daftar putih field (UU PDP): membuang field sensitif seperti nama mitra, foto, atau lokasi.
 */
function sanitasiBatchData(raw) {
  if (!raw || typeof raw !== "object") return null;

  const batchId = typeof raw.batchId === "string" ? raw.batchId.trim().slice(0, 32) : "";
  const kind = raw.kind === "FLAKE" ? "FLAKE" : "PET";
  const weight = typeof raw.weight === "number" && Number.isFinite(raw.weight) ? raw.weight : 0;
  const holder = typeof raw.holder === "string" ? raw.holder.trim().slice(0, 20) : "";
  const status = typeof raw.status === "string" ? raw.status.trim().slice(0, 20) : "";
  const needsAudit = Boolean(raw.needsAudit);

  const rawEvents = Array.isArray(raw.events) ? raw.events.slice(0, 50) : [];
  const events = rawEvents.map((ev) => {
    const clean = {};
    for (const key of ALLOWED_EVENT_FIELDS) {
      if (ev && Object.prototype.hasOwnProperty.call(ev, key)) {
        clean[key] = ev[key];
      }
    }
    return clean;
  });

  if (!batchId) return null;
  return { batchId, kind, weight, holder, status, needsAudit, events };
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "NASTE AI Agent Backend",
    hasApiKey: Boolean(process.env.GROQ_API_KEY),
  });
});

app.post("/api/agent", async (req, res) => {
  try {
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        ok: false,
        error: "GROQ_API_KEY belum dikonfigurasi di server/.env.",
      });
    }

    const pertanyaanRaw = req.body?.pertanyaan;
    if (typeof pertanyaanRaw !== "string" || pertanyaanRaw.trim().length === 0) {
      return res.status(400).json({
        ok: false,
        error: "Pertanyaan wajib diisi.",
      });
    }

    const pertanyaan = pertanyaanRaw.trim();
    if (pertanyaan.length > 500) {
      return res.status(400).json({
        ok: false,
        error: "Pertanyaan maksimal 500 karakter.",
      });
    }

    const batchData = sanitasiBatchData(req.body?.batchData);

    const hasil = await jalankanAgent({ pertanyaan, batchData });
    return res.json({
      ok: true,
      ...hasil,
    });
  } catch (error) {
    const pesan = error instanceof Error ? error.message : "Terjadi kesalahan pada server AI.";
    return res.status(500).json({
      ok: false,
      error: pesan,
    });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`NASTE AI Agent server berjalan di http://${HOST}:${PORT}`);
});