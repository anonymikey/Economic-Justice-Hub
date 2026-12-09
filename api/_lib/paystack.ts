/// <reference path="../vercel-runtime.d.ts" />
import crypto from "node:crypto";
import { supabaseRequest } from "./donations";

type JsonRecord = Record<string, unknown>;
const paystackBaseUrl = (process.env.PAYSTACK_BASE_URL ?? "https://api.paystack.co").replace(/\/$/, "");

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
  return {
    providers: providers ?? [],
    autoFailover: routing?.[0]?.auto_failover !== false,
  };
}

export async function recordProviderHealth(provider: string, status: "healthy" | "degraded" | "down", error = "") {
  await supabaseRequest(`payment_provider_settings?provider=eq.${encodeURIComponent(provider)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ last_health_status: status, last_health_check_at: new Date().toISOString(), last_error: error, updated_at: new Date().toISOString() }),
  });
}
