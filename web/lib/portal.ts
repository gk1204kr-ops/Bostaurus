"use client";

export interface BasketEntry {
  kind: "test" | "package";
  id: string;
  code: string;
  name: string;
  categoryOrSummary: string;
  amount: string | null;
  currency: string;
}

const STORAGE_KEY = "bostaurus_web_basket_v1";
const BASKET_EVENT = "bostaurus:basket";
const AUTH_EVENT = "bostaurus:auth";

export function notifyAuthChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(AUTH_EVENT));
}

export function subscribeAuth(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(AUTH_EVENT, onChange);
  return () => window.removeEventListener(AUTH_EVENT, onChange);
}

export function readBasket(): BasketEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeBasket(entries: BasketEntry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    window.dispatchEvent(new CustomEvent(BASKET_EVENT, { detail: entries.length }));
  } catch {
    // Ignore storage quota errors
  }
}

export function toggleBasketItem(entry: BasketEntry): { items: BasketEntry[]; added: boolean } {
  const current = readBasket();
  const exists = current.some((item) => item.kind === entry.kind && item.id === entry.id);
  const next = exists
    ? current.filter((item) => !(item.kind === entry.kind && item.id === entry.id))
    : [...current, entry];
  writeBasket(next);
  return { items: next, added: !exists };
}

export function removeBasketItem(kind: "test" | "package", id: string): BasketEntry[] {
  const next = readBasket().filter((item) => !(item.kind === kind && item.id === id));
  writeBasket(next);
  return next;
}

export function clearBasket() {
  writeBasket([]);
}

export function subscribeBasket(onChange: (entries: BasketEntry[]) => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => onChange(readBasket());
  window.addEventListener(BASKET_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(BASKET_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string[]>;
  };
}

export async function portalRequest<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<ApiEnvelope<T>> {
  const cleanPath = path.replace(/^\/+/, "");
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`/api/portal/${cleanPath}`, {
    ...options,
    headers,
    credentials: "same-origin",
  });
  const json = (await res.json()) as ApiEnvelope<T>;
  return json;
}

export function extractPortalError(body: ApiEnvelope<unknown>, fallback = "Request failed."): string {
  const fields = body.error?.fields;
  if (fields) {
    const details = Object.entries(fields)
      .filter(([, list]) => Array.isArray(list) && list.length > 0)
      .map(([k, list]) => `${k === "_root" ? "Form" : k}: ${list.join(", ")}`)
      .join(" · ");
    if (details) return details;
  }
  return body.error?.message ?? fallback;
}
