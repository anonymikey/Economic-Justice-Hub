/// <reference path="../vercel-runtime.d.ts" />
import crypto from "node:crypto";
import { supabaseRequest } from "./donations";

type JsonRecord = Record<string, unknown>;
const paystackBaseUrl = (process.env.PAYSTACK_BASE_URL ?? "https://api.paystack.co").replace(/\/$/, "");
const defaultPaymentProviders: JsonRecord[] = [
  { provider: "paystack", enabled: true, scope: "global", priority: 1, last_health_status: "unknown", last_health_check_at: null, last_error: "" },
  { provider: "courtney", enabled: true, scope: "kenya_stk", priority: 2, last_health_status: "unknown", last_health_check_at: null, last_error: "" },
];

export function paystackConfigured() {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

export function paystackHeaders() {
  return {
    Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY ?? ""}`,
    "Content-Type": "application/json",
  };
}

export async function paystackRequest<T = JsonRecord>(path: string, init: RequestInit = {}) {
  const response = await fetch(`${paystackBaseUrl}${path}`, {
    ...init,
    headers: { ...paystackHeaders(), ...(init.headers ?? {}) },
  });
  const text = await response.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok || (typeof body === "object" && body && "status" in body && (body as JsonRecord).status === false)) {
    const message = typeof body === "object" && body && "message" in body ? String((body as JsonRecord).message) : `HTTP ${response.status}`;
    throw new Error(`Paystack request failed: ${message}`);
  }
  return body as T;
}

export function verifyPaystackSignature(rawBody: string, signature: string | undefined) {
  if (!signature || !process.env.PAYSTACK_SECRET_KEY) return false;
  const digest = crypto.createHmac("sha512", process.env.PAYSTACK_SECRET_KEY).update(rawBody).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(signature));
}

export async function getPaymentRouting() {
  const [providers, routing] = await Promise.all([
    supabaseRequest<JsonRecord[]>("payment_provider_settings?select=*&order=priority.asc"),
    supabaseRequest<JsonRecord[]>("payment_routing_settings?select=*&id=eq.true&limit=1"),
  ]);
  const storedProviders = providers ?? [];
  const mergedProviders = defaultPaymentProviders.map((fallback) => ({
    ...fallback,
    ...(storedProviders.find((row) => row.provider === fallback.provider) ?? {}),
  }));
  const additionalProviders = storedProviders.filter((row) => !defaultPaymentProviders.some((fallback) => fallback.provider === row.provider));
  return {
    providers: [...mergedProviders, ...additionalProviders].sort((a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999)),
    autoFailover: routing?.[0]?.auto_failover !== false,
  };
}

export async function recordProviderHealth(provider: string, status: "healthy" | "degraded" | "down", error = "") {
  await supabaseRequest("payment_provider_settings?on_conflict=provider", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      provider,
      scope: provider === "courtney" ? "kenya_stk" : "global",
      priority: provider === "courtney" ? 2 : 1,
      last_health_status: status,
      last_health_check_at: new Date().toISOString(),
      last_error: error,
      updated_at: new Date().toISOString(),
    }),
  });
}
