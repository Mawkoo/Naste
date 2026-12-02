/**
- The only module that touches localStorage. Everything here runs in the browser:
- state stays at LOADING during SSR and is filled in after the first subscribe.
 */
import { useSyncExternalStore } from "react";

import { buildChain, buildEvent } from "./hash";
import { ROLES } from "./rules";
import { SAMPLE_DRAFTS } from "./seed";
import type { EventDraft, LedgerEvent, Role } from "./types";

const EVENTS_KEY = "naste.events.v1";
const ROLE_KEY = "naste.role.v1";

export interface StoreState {
  status: "loading" | "ready" | "error";
  events: LedgerEvent[];
  role: Role;
  error: string | null;
}

const LOADING: StoreState = { status: "loading", events: [], role: "BANK_SAMPAH", error: null };

let state: StoreState = LOADING;
let started = false;
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function setState(next: StoreState) {
  state = next;
  for (const listener of listeners) listener();
}

function fail(error: unknown) {
  const message =
    error instanceof StoreError ? error.message : "Data tidak dapat dibaca dari penyimpanan browser.";
  setState({ status: "error", events: [], role: state.role, error: message });
}

export class StoreError extends Error {}

const EVENT_TYPES = ["COLLECTED", "TRANSFERRED", "RECEIVED", "PROCESSED", "SPLIT", "MERGED"];

function isEvent(value: unknown): value is LedgerEvent {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  const str = (k: string) => typeof v[k] === "string";
  const num = (k: string) => typeof v[k] === "number" && Number.isFinite(v[k]);
  const optStr = (k: string) => v[k] === null || typeof v[k] === "string";
  return (
    str("id") &&
    str("batchId") &&
    EVENT_TYPES.includes(v["type"] as string) &&
    num("weightIn") &&
    num("weightOut") &&
    num("loss") &&
    str("reason") &&
    str("from") &&
    str("to") &&
    str("timestamp") &&
    str("prevHash") &&
    str("hash") &&
    optStr("outputBatchId") &&
    optStr("photoHash") &&
    typeof v["sample"] === "boolean"
  );
}

/** null means "never initialised" (first visit). */
function readEvents(): LedgerEvent[] | null {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(EVENTS_KEY);
  } catch {
    throw new StoreError("Penyimpanan browser tidak dapat diakses.");
  }
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new StoreError("Data tersimpan rusak dan tidak dapat dibaca.");
  }
  if (!Array.isArray(parsed) || !parsed.every(isEvent)) {
    throw new StoreError("Data tersimpan tidak sesuai format yang dikenal.");
  }
  return parsed;
}

function writeEvents(events: LedgerEvent[]) {
  try {
    window.localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
  } catch {
    throw new StoreError("Data tidak dapat disimpan. Penyimpanan browser penuh atau diblokir.");
  }
}

function readRole(): Role {
  try {
    const raw = window.localStorage.getItem(ROLE_KEY);
    return ROLES.find((r) => r === raw) ?? "BANK_SAMPAH";
  } catch {
    return "BANK_SAMPAH";
  }
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

async function load() {
  try {
    let events = readEvents();
    if (events === null) {
      events = await buildChain(SAMPLE_DRAFTS);
      writeEvents(events);
    }
    setState({ status: "ready", events, role: readRole(), error: null });
  } catch (error) {
    fail(error);
  }
}

function start() {
  if (started) return;
  started = true;
  window.addEventListener("storage", () => void enqueue(load));
  void enqueue(load);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

export function useStore(): StoreState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}

/** Re-reads localStorage, e.g. before verifying, so edits made outside the app are seen. */
export function reload(): Promise<LedgerEvent[]> {
  return enqueue(async () => {
    await load();
    return state.events;
  });
}

export function setRole(role: Role) {
  try {
    window.localStorage.setItem(ROLE_KEY, role);
  } catch {
    // The role still applies for this visit.
  }
  setState({ ...state, role });
}

/**
- Appends one event. `build` sees the freshly read events and may throw to refuse.
- Appending is the only way the app itself adds to the record; nothing edits or deletes.
 */
export function appendEvent(build: (events: LedgerEvent[]) => EventDraft): Promise<LedgerEvent> {
  return enqueue(async () => {
    const events = readEvents() ?? [];
    const event = await buildEvent(events, build(events));
    const next = [...events, event];
    writeEvents(next);
    setState({ ...state, status: "ready", events: next, error: null });
    return event;
  });
}

/** Appends a pre-built event (e.g. after receiving Solana txSignature). */
export function appendBuiltEvent(event: LedgerEvent): Promise<LedgerEvent> {
  return enqueue(async () => {
    const events = readEvents() ?? [];
    const next = [...events, event];
    writeEvents(next);
    setState({ ...state, status: "ready", events: next, error: null });
    return event;
  });
}

/** Marks the pending TRANSFERRED event as anchored and appends RECEIVED after dual-signature confirms. */
export function finalizeDualTransfer(
  transferEventId: string,
  txSignature: string,
  receivedEvent: LedgerEvent,
): Promise<LedgerEvent> {
  return enqueue(async () => {
    const events = readEvents() ?? [];
    const updated = events.map((e) =>
      e.id === transferEventId
        ? {
            ...e,
            anchorStatus: "TERCATAT" as const,
            txSignature,
            pendingTxBase64: null,
          }
        : e,
    );
    const next = [...updated, receivedEvent];
    writeEvents(next);
    setState({ ...state, status: "ready", events: next, error: null });
    return receivedEvent;
  });
}

/** "Reset data demo": back to the example journey. */
export function resetDemo(): Promise<void> {
  return enqueue(async () => {
    try {
      const events = await buildChain(SAMPLE_DRAFTS);
      writeEvents(events);
      setState({ ...state, status: "ready", events, error: null });
    } catch (error) {
      fail(error);
    }
  });
}

/** Removes every record so a journey can be entered from scratch. */
export function clearAll(): Promise<void> {
  return enqueue(async () => {
    try {
      writeEvents([]);
      setState({ ...state, status: "ready", events: [], error: null });
    } catch (error) {
      fail(error);
    }
  });
}

// --- Tamper test tool: writes straight to localStorage WITHOUT recomputing hashes. ---

export function tamperWeight(eventId: string, weightOut: number): Promise<void> {
  return enqueue(async () => {
    const events = (readEvents() ?? []).map((e) => (e.id === eventId ? { ...e, weightOut } : e));
    writeEvents(events);
    setState({ ...state, status: "ready", events, error: null });
  });
}

export function tamperDelete(eventId: string): Promise<void> {
  return enqueue(async () => {
    const events = (readEvents() ?? []).filter((e) => e.id !== eventId);
    writeEvents(events);
    setState({ ...state, status: "ready", events, error: null });
  });
}