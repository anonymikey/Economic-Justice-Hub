/// <reference path="../vercel-runtime.d.ts" />
import { requireAdmin } from "../_lib/admin";
import { courtneyConfigured, courtneyRequest, jsonError, normalizeKenyanPhone } from "../_lib/donations";
import { paystackConfigured, paystackRequest } from "../_lib/paystack";

type VercelRequest = { method?: string; headers?: Record<string, string | string[] | undefined>; body?: Record<string, unknown> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };
type Provider = "paystack" | "courtney";

function reference(provider: Provider) { return `EJFTEST${provider === "paystack" ? "PS" : "MP"}${Date.now().toString(36).toUpperCase().slice(-6)}`.slice(0, 12); }

function diagnostics(provider: Provider, message: string, configured: boolean) {
  const env = provider === "paystack"
    ? ["PAYSTACK_SECRET_KEY"]
    : ["COURTNEY_API_KEY", "COURTNEY_API_SECRET", "COURTNEY_ACCOUNT_ID"];
  const lower = message.toLowerCase();
  const steps = !configured
    ? [`Add ${env.join(", ")} to Vercel → Project Settings → Environment Variables for Production.`, "Redeploy after saving the variables."]
    : lower.includes("wallet") || lower.includes("balance")
      ? ["Top up the CourtneyTech wallet or use a Premium plan so the provider can cover its transaction fee."]
      : lower.includes("account")
        ? ["Confirm COURTNEY_ACCOUNT_ID is the numeric payment_account_id from CourtneyTech GET /v2/accounts, not the account UUID or till number."]
        : lower.includes("401") || lower.includes("invalid api") || lower.includes("secret")
          ? ["Verify the provider credentials in Vercel Production variables, then redeploy. Never place them in frontend code."]
          : ["Run the provider health check again and review the provider response shown below."];
  return { configured, requiredEnv: env, steps, providerMessage: message };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!(await requireAdmin(req))) return res.status(403).json({ error: "Admin access required" });
  const body = req.body ?? {};
  const provider: Provider = body.provider === "courtney" ? "courtney" : "paystack";
  const action = body.action === "status" ? "status" : "initiate";
  try {
    if (action === "status") {
      if (provider === "paystack") {
        const paymentReference = String(body.reference ?? "").trim();
        if (!paymentReference) return res.status(400).json({ error: "Paystack test reference is required" });
        const result = await paystackRequest<{ status?: boolean; data?: Record<string, unknown>; message?: string }>(`/transaction/verify/${encodeURIComponent(paymentReference)}`, { method: "GET" });
        const data = result.data ?? {};
        return res.status(200).json({ ok: true, provider, status: data.status === "success" ? "completed" : data.status === "failed" ? "failed" : "pending", message: data.gateway_response ?? result.message ?? null });
      }
      const checkoutRequestId = String(body.checkoutRequestId ?? "").trim();
      if (!checkoutRequestId) return res.status(400).json({ error: "CourtneyTech checkout request ID is required" });
      const result = await courtneyRequest<Record<string, unknown>>("/v2/status", { method: "POST", body: JSON.stringify({ checkout_request_id: checkoutRequestId }) });
      return res.status(200).json({ ok: true, provider, status: result.status ?? "pending", receipt: result.mpesaReceipt ?? null, message: result.resultDesc ?? result.message ?? null });
    }

    const amountKes = Number(body.amountKes);
    if (!Number.isInteger(amountKes) || amountKes < 1) return res.status(400).json({ error: "Test amount must be a whole number of at least KES 1" });
    const configured = provider === "paystack" ? paystackConfigured() : courtneyConfigured();
    if (!configured) return res.status(503).json({ error: `${provider === "paystack" ? "Paystack" : "CourtneyTech"} is not configured`, diagnostics: diagnostics(provider, "Provider credentials are not configured", false) });
    const testReference = reference(provider);

    if (provider === "paystack") {
      const email = String(body.email ?? "").trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "A valid admin test email is required for Paystack" });
      const result = await paystackRequest<{ status?: boolean; message?: string; data?: { authorization_url?: string; reference?: string } }>("/transaction/initialize", { method: "POST", body: JSON.stringify({ email, amount: String(amountKes * 100), currency: "KES", reference: testReference, metadata: { purpose: "EJF admin provider test", provider: "paystack" } }) });
      if (!result.status || !result.data?.authorization_url || !result.data.reference) throw new Error(result.message ?? "Paystack did not return a checkout URL");
      return res.status(200).json({ ok: true, provider, reference: result.data.reference, authorizationUrl: result.data.authorization_url, status: "checkout_ready", diagnostics: diagnostics(provider, "Checkout initialized successfully", true) });
    }

    const phone = normalizeKenyanPhone(String(body.phone ?? ""));
    if (!phone) return res.status(400).json({ error: "A valid Kenyan test phone is required: 07XXXXXXXX, 2547XXXXXXXX, or +2547XXXXXXXX" });
    const result = await courtneyRequest<{ success?: boolean; message?: string; checkoutRequestId?: string; transactionId?: string }>("/v2/stkpush", { method: "POST", body: JSON.stringify({ payment_account_id: Number(process.env.COURTNEY_ACCOUNT_ID), phone, amount: amountKes, reference: testReference, description: "EJF test" }) });
    if (!result.success || !result.checkoutRequestId) throw new Error(result.message ?? "CourtneyTech did not return a checkout request ID");
    return res.status(200).json({ ok: true, provider, reference: testReference, checkoutRequestId: result.checkoutRequestId, status: "stk_sent", diagnostics: diagnostics(provider, "STK request accepted; approve it on the test phone", true) });
  } catch (error) {
    const message = jsonError(error);
    return res.status(502).json({ error: `Provider test failed: ${message}`, diagnostics: diagnostics(provider, message, provider === "paystack" ? paystackConfigured() : courtneyConfigured()) });
  }
}
