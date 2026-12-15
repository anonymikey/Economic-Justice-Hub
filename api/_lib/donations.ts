/// <reference path="../vercel-runtime.d.ts" />
type JsonRecord = Record<string, unknown>;

type DonationStatus = "pending" | "completed" | "failed" | "cancelled";

const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const courtneyBaseUrl = (process.env.COURTNEY_BASE_URL ?? "https://courtneytech.xyz/api").replace(/\/$/, "");

export function courtneyConfigured() {
  return Boolean(process.env.COURTNEY_API_KEY && process.env.COURTNEY_API_SECRET && process.env.COURTNEY_ACCOUNT_ID);
}

export function normalizeKenyanPhone(phone: string) {
  const compact = phone.trim().replace(/[\s().-]/g, "");
  if (/^0[17]\d{8}$/.test(compact)) return `254${compact.slice(1)}`;
  if(/^\+254[17]\d{8}$/.test(compact)) return compact.slice(1);
  if (/^254[17]\d{8}$/.test(compact)) return compact;
  return null;
}

export function assertPaymentConfiguration() {
  const missing: string[] = [];
  if (!process.env.COURTNEY_API_KEY) missing.push("COURTNEY_API_KEY");
  if (!process.env.COURTNEY_API_SECRET) missing.push("COURTNEY_API_SECRET");
  if (!process.env.COURTNEY_ACCOUNT_ID) missing.push("COURTNEY_ACCOUNT_ID");
  if (!supabaseUrl) missing.push("SUPABASE_URL or VITE_SUPABASE_URL");
  if (!supabaseServiceKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (missing.length) throw new Error(`Payment service is not configured: ${missing.join(", ")}`);
}

function supabaseHeaders(prefer?: string) {
  return {
    apikey: supabaseServiceKey,
    Authorization: `Bearer ${supabaseServiceKey}`,
    "Content-Type": "application/json",
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

export async function supabaseRequest<T = JsonRecord>(path: string, init: RequestInit = {}): Promise<T> {
  let requestBody = init.body;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      ...init,
      ...(requestBody !== undefined ? { body: requestBody } : {}),
      headers: { ...supabaseHeaders(), ...(init.headers ?? {}) },
    });
    const text = await response.text();
    let body: unknown = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }
    if (response.ok) return body as T;
    const message = typeof body === "object" && body && "message" in body ? String((body as JsonRecord).message) : `HTTP ${response.status}`;
    const missingColumn = /Could not find the '([^']+)' column/.exec(message)?.[1];
    if (missingColumn && typeof requestBody === "string") {
      try {
        const payload = JSON.parse(requestBody) as JsonRecord;
        if (Object.prototype.hasOwnProperty.call(payload, missingColumn)) {
          delete payload[missingColumn];
          requestBody = JSON.stringify(payload);
          continue;
        }
      } catch { /* Continue to the normal error below. */ }
    }
    throw new Error(`Supabase request failed: ${message}`);
  }
  throw new Error("Supabase request failed after schema compatibility retries");
}

export async function createDonation(input: {
  donorName: string;
  donorEmail: string;
  donorPhone: string;
  amountKes: number;
  reference: string;
  anonymous: boolean;
  provider: "paystack" | "courtney";
}) {
  const rows = await supabaseRequest<JsonRecord[]>("donations", {
    method: "POST",
    headers: supabaseHeaders("return=representation"),
    body: JSON.stringify({
      donor_name: input.anonymous ? "Anonymous" : input.donorName,
      donor_email: input.anonymous ? "" : input.donorEmail,
      donor_phone: input.donorPhone,
      amount_kes: input.amountKes,
      payment_method: input.provider === "paystack" ? "paystack" : "mpesa",
      provider: input.provider,
      reference: input.reference,
      status: "pending",
      anonymous: input.anonymous,
    }),
  });
  return rows[0] ?? {};
}

export async function updateDonation(filter: string, patch: JsonRecord) {
  return supabaseRequest(`donations?${filter}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
  });
}

export async function updateDonationFromProvider(data: JsonRecord, fallbackReference?: string) {
  const transactionId = String(data.transactionId ?? data.transaction_id ?? "");
  const checkoutRequestId = String(data.checkoutRequestId ?? data.checkout_request_id ?? "");
  const reference = String(data.accountReference ?? data.reference ?? fallbackReference ?? "");
  const status = String(data.status ?? "pending") as DonationStatus;
  const patch: JsonRecord = {
    ...(data.provider ? { provider: String(data.provider) } : {}),
    ...(transactionId ? { provider_transaction_id: transactionId } : {}),
    ...(checkoutRequestId ? { checkout_request_id: checkoutRequestId } : {}),
    ...(data.paystackReference ? { paystack_reference: String(data.paystackReference) } : {}),
    ...(data.mpesaReceipt ? { mpesa_receipt: String(data.mpesaReceipt) } : {}),
    ...(data.resultDesc ? { provider_message: String(data.resultDesc) } : {}),
    ...(Number.isFinite(Number(data.amountKes)) ? { provider_amount_kes: Number(data.amountKes) } : {}),
    ...(status === "completed" || status === "failed" || status === "cancelled" ? { status } : {}),
  };
  if (!Object.keys(patch).length) return;
  if (checkoutRequestId) {
    await updateDonation(`checkout_request_id=eq.${encodeURIComponent(checkoutRequestId)}`, patch);
    return;
  }
  if (transactionId) {
    await updateDonation(`provider_transaction_id=eq.${encodeURIComponent(transactionId)}`, patch);
    return;
  }
  if (reference) await updateDonation(`reference=eq.${encodeURIComponent(reference)}`, patch);
}

export async function courtneyRequest<T = JsonRecord>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${courtneyBaseUrl}${path}`, {
    ...init,
    headers: {
      "X-API-Key": process.env.COURTNEY_API_KEY ?? "",
      "X-API-Secret": process.env.COURTNEY_API_SECRET ?? "",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok) {
    const message = typeof body === "object" && body && "message" in body ? String((body as JsonRecord).message) : `HTTP ${response.status}`;
    throw new Error(`CourtneyTech request failed: ${message}`);
  }
  return body as T;
}

export function callbackBaseUrl() {
  const configured = process.env.COURTNEY_CALLBACK_BASE_URL ?? process.env.PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  throw new Error("COURTNEY_CALLBACK_BASE_URL or PUBLIC_SITE_URL must be configured");
}

export function jsonError(error: unknown) {
  return error instanceof Error ? error.message : "Unexpected payment error";
}
