import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "data", "pengetahuan-lokal.json");

const catatanList = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));

const KATA_UMUM = new Set([
  "apa",
  "apakah",
  "bagaimana",
  "kenapa",
  "mengapa",
  "siapa",
  "kapan",
  "dimana",
  "yang",
  "dan",
  "atau",
  "ini",
  "itu",
  "untuk",
  "dari",
  "pada",
  "dengan",
  "dalam",
  "ke",
  "di",
  "oleh",
  "bisa",
  "dapat",
  "tidak",
  "bukan",
  "jika",
  "kalau",
  "saat",
  "batch",
  "naste",
  "tolong",
  "jelaskan",
  "cek",
  "periksa",
]);

function tokenisasi(teks) {
  return String(teks || "")
    .toLowerCase()
    .replace(/[^a-z0-9%\-\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !KATA_UMUM.has(w));
}

export function cariPengetahuanLokal(query, batas = 3) {
  const tokens = tokenisasi(query);
  if (tokens.length === 0) {
    return catatanList.slice(0, 2).map(({ id, judul, isi, sumber }) => ({
      id,
      judul,
      isi,
      sumber,
    }));
  }

  const hasil = catatanList
    .map((item) => {
      const judulLower = item.judul.toLowerCase();
      const isiLower = item.isi.toLowerCase();
      const kunciLower = item.kata_kunci.map((k) => k.toLowerCase());

      let skor = 0;
      for (const token of tokens) {
        if (kunciLower.some((k) => k === token || k.includes(token))) skor += 4;
        if (judulLower.includes(token)) skor += 3;
        if (isiLower.includes(token)) skor += 1;
      }
      return { item, skor };
    })
    .filter((entry) => entry.skor > 0)
    .sort((a, b) => b.skor - a.skor)
    .slice(0, batas)
    .map(({ item }) => ({
      id: item.id,
      judul: item.judul,
      isi: item.isi,
      sumber: item.sumber,
    }));

  return hasil;
}