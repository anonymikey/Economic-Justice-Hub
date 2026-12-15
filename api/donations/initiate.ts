/// <reference path="../vercel-runtime.d.ts" />
import { assertPaymentConfiguration, callbackBaseUrl, courtneyConfigured, courtneyRequest, createDonation, jsonError, updateDonation } from "../_lib/donations";
import { getPaymentRouting, paystackConfigured, paystackRequest, recordProviderHealth } from "../_lib/paystack";

type VercelRequest = { method?: string; body?: Record<string, unknown> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };
type StkResponse = { success?: boolean; message?: string; checkoutRequestId?: string; transactionId?: string };
type PaystackResponse = { status?: boolean; message?: string; data?: { authorization_url?: string; reference?: string } };

function makeReference(prefix: string) { return `${prefix}${Date.now().toString(36).toUpperCase().slice(-6)}${Math.random().toString(36).slice(2, 3).toUpperCase()}`.slice(0, 12); }
function normalizeKenyanPhone(phone: string) {
  const compact = phone.trim().replace(/[\s().-]/g, "");
  if (/^0[17]\d{8}$/.test(compact)) return `254${compact.slice(1)}`;
  if (/^\+254[17]\d{8}$/.test(compact)) return compact.slice(1);
  if (/^254[17]\d{8}$/.test(compact)) return compact;
  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const body = req.body ?? {};
    const amountKes = Number(body.amountKes);
    const donorName = String(body.donorName ?? "").trim();
    const donorEmail = String(body.donorEmail ?? "").trim().toLowerCase();
    const donorPhoneInput = String(body.donorPhone ?? "").trim();
    const normalizedKenyanPhone = normalizeKenyanPhone(donorPhoneInput);
    const donorPhone = normalizedKenyanPhone ?? donorPhoneInput;
    const anonymous = body.anonymous === true;
    const requestedProvider = body.provider === "courtney" || body.provider === "mpesa" ? "courtney" : "paystack";
    if (!Number.isInteger(amountKes) || amountKes < 50) return res.status(400).json({ error: "Donation amount must be at least KES 50" });
    if (!anonymous && !donorName) return res.status(400).json({ error: "Name is required unless donating anonymously" });
    if (donorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donorEmail)) return res.status(400).json({ error: "Please enter a valid email address or leave it blank" });
    if (requestedProvider === "courtney" && !normalizedKenyanPhone) return res.status(400).json({ error: "Enter a valid Kenyan mobile number: 07XXXXXXXX, 2547XXXXXXXX, or +2547XXXXXXXX" });

    const routing = await getPaymentRouting();
    const providers = routing.providers as Array<Record<string, unknown>>;
    const enabled = (provider: string) => providers.find((row) => row.provider === provider)?.enabled === true;
    const health = (provider: string) => String(providers.find((row) => row.provider === provider)?.last_health_status ?? "unknown");
    const canPaystack = paystackConfigured() && enabled("paystack");
    const canCourtney = enabled("courtney") && Boolean(normalizedKenyanPhone) && courtneyConfigured();
    let provider: "paystack" | "courtney" = requestedProvider;
    if (provider === "paystack" && !canPaystack) {
      if (routing.autoFailover && canCourtney) provider = "courtney";
      else return res.status(503).json({ error: "Paystack is currently unavailable. Please try again later." });
    }
    if (provider === "paystack" && routing.autoFailover && health("paystack") === "down" && canCourtney) provider = "courtney";
    if (provider === "courtney" && !canCourtney) return res.status(503).json({ error: "M-Pesa fallback is not currently available." });

    const reference = makeReference(provider === "paystack" ? "EJFPS" : "EJFMP");
    await createDonation({ donorName, donorEmail, donorPhone, amountKes, reference, anonymous, provider });
    if (provider === "paystack") {
      try {
        const callbackUrl = `${callbackBaseUrl()}/donate?payment=paystack`;
        const result = await paystackRequest<PaystackResponse>("/transaction/initialize", {
          method: "POST",
          body: JSON.stringify({ email: donorEmail || `donation+${reference}@economicjusticeforum.org`, amount: String(amountKes * 100), currency: "KES", reference, callback_url: callbackUrl, metadata: { donor_name: anonymous ? "Anonymous" : donorName, donation_reference: reference, provider: "paystack" } }),
        });
        if (!result.status || !result.data?.authorization_url || !result.data.reference) throw new Error(result.message ?? "Paystack could not start checkout");
        try { await recordProviderHealth("paystack", "healthy"); } catch (healthError) { console.warn("[donations/initiate] Could not record Paystack health", healthError); }
        await updateDonation(`reference=eq.${encodeURIComponent(reference)}`, { paystack_reference: result.data.reference, authorization_url: result.data.authorization_url });
        return res.status(200).json({ ok: true, provider, reference: result.data.reference, authorizationUrl: result.data.authorization_url });
      } catch (error) {
        try { await recordProviderHealth("paystack", "down", error instanceof Error ? error.message : "Paystack initialization failed"); } catch (healthError) { console.warn("[donations/initiate] Could not record Paystack outage", healthError); }
        if (!routing.autoFailover || !canCourtney) throw error;
        provider = "courtney";
        try { await updateDonation(`reference=eq.${encodeURIComponent(reference)}`, { provider: "courtney", payment_method: "mpesa", provider_message: "Paystack unavailable; automatic fallback used" }); }
        catch (handoffError) { console.warn("[donations/initiate] Could not record fallback handoff; continuing with Courtney", handoffError); }
      }
    }

    assertPaymentConfiguration();
    const providerResult = await courtneyRequest<StkResponse>("/v2/stkpush", { method: "POST", body: JSON.stringify({ payment_account_id: Number(process.env.COURTNEY_ACCOUNT_ID), phone: donorPhone, amount: amountKes, reference: reference.slice(0, 12), description: "EJF donation", callback_url: `${callbackBaseUrl()}/api/donations/webhook`, success_callback_url: `${callbackBaseUrl()}/api/donations/webhook`, confirmation_url: `${callbackBaseUrl()}/api/donations/webhook` }) });
    if (!providerResult.success || !providerResult.checkoutRequestId) throw new Error(providerResult.message ?? "The M-Pesa request could not be started");
    await updateDonation(`reference=eq.${encodeURIComponent(reference)}`, { checkout_request_id: providerResult.checkoutRequestId, ...(providerResult.transactionId ? { provider_transaction_id: providerResult.transactionId } : {}) });
    return res.status(200).json({ ok: true, provider, reference, checkoutRequestId: providerResult.checkoutRequestId });
  } catch (error) {
    console.error("[donations/initiate]", error);
    return res.status(500).json({ error: jsonError(error) });
  }
}
