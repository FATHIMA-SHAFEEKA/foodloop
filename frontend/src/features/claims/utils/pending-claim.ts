import { useSyncExternalStore } from "react";
import { createClaimRequestSchema } from "../schemas/claim-input.schemas";
import type { CreateClaimRequest } from "../schemas/claim-input.schemas";
import { normalizeApiError } from "../../../services/api-error";
import { isRecoveryExpired } from "./claim-recovery";

export type Operation = "reserve" | "cancel" | "collect";
export type SavedRequest = { key: string; createdAt: number; input?: CreateClaimRequest };
const active = new Set<string>();
const event = "foodloop-claim-recovery-change";
const slot = (user: string, op: Operation, id: string) => `foodloop:claim-pending:v2:${encodeURIComponent(user)}:${op}:${encodeURIComponent(id)}`;
function notify() { window.dispatchEvent(new Event(event)); }
function subscribe(callback: () => void) {
  window.addEventListener(event, callback);
  return () => window.removeEventListener(event, callback);
}
function raw(name: string) { try { return sessionStorage.getItem(name) ?? ""; } catch { return "!"; } }
function decode(value: string, op: Operation, id: string): SavedRequest | null {
  if (!value) return null;
  const item = JSON.parse(value) as SavedRequest;
  if (!item || !/^[A-Za-z0-9_-]{16,128}$/.test(item.key) || !Number.isFinite(item.createdAt)) throw new Error("Invalid recovery request");
  if (op === "reserve") {
    const input = createClaimRequestSchema.parse(item.input);
    if (input.listingId !== id) throw new Error("Invalid recovery resource");
    return { key: item.key, createdAt: item.createdAt, input };
  }
  return { key: item.key, createdAt: item.createdAt };
}
export function usePendingClaim(user: string, op: Operation, id: string) {
  const name = slot(user, op, id);
  const snapshot = useSyncExternalStore(subscribe, () => JSON.stringify([raw(name), active.has(name)]));
  const [value, busy] = JSON.parse(snapshot) as [string, boolean];
  try { return { request: decode(value, op, id), busy, invalid: false }; }
  catch { return { request: null, busy, invalid: true }; }
}
export async function recoverableClaim<T>(user: string, op: Operation, id: string, key: string, input: CreateClaimRequest | undefined, execute: () => Promise<T>): Promise<T> {
  if (!user || !id || active.has(slot(user, op, id))) throw new Error("Request already in progress or unavailable");
  const name = slot(user, op, id);
  const previous = decode(raw(name), op, id);
  const request = previous ?? { key, createdAt: Date.now(), input };
  if (request.key !== key || isRecoveryExpired(request) || (op === "reserve" && JSON.stringify(request.input) !== JSON.stringify(createClaimRequestSchema.parse(input)))) throw new Error("Recover the original request before continuing");
  sessionStorage.setItem(name, JSON.stringify(request));
  active.add(name); notify();
  try {
    const result = await execute();
    try { sessionStorage.removeItem(name); } catch { /* Keep original key if cleanup fails. */ }
    return result;
  } catch (error) {
    const kind = normalizeApiError(error).kind;
    if (!previous && ["validation", "authentication", "authorization", "not-found", "rate-limit"].includes(kind)) {
      try { sessionStorage.removeItem(name); } catch { /* Fail closed. */ }
    }
    throw error;
  } finally { active.delete(name); notify(); }
}
