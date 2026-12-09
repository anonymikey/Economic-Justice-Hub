import { assertPaymentConfiguration, courtneyRequest, jsonError, updateDonationFromProvider } from "../_lib/donations";
import { paystackRequest } from "../_lib/paystack";

type VercelRequest = { method?: string; body?: Record<string, unknown> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const provider = req.body?.provider === "paystack" ? "paystack" : "courtney";
    if (provider === "paystack") {
      const reference = String(req.body?.reference ?? "").trim();
      if (!reference) return res.status(400).json({ error: "reference is required" });
      const result = await paystackRequest<{ status?: boolean; data?: Record<string, unknown>; message?: string }>(`/transaction/verify/${encodeURIComponent(reference)}`, { method: "GET" });
      const data = result.data ?? {};
      const status = data.status === "success" ? "completed" : data.status === "failed" ? "failed" : "pending";
      await updateDonationFromProvider({ ...data, status, reference, paystackReference: reference });
      return res.status(200).json({ ok: true, status, receipt: data.receipt_number ?? null, message: data.gateway_response ?? result.message ?? null });
    }
    assertPaymentConfiguration();
    const checkoutRequestId = String(req.body?.checkoutRequestId ?? "").trim();
    if (!checkoutRequestId) return res.status(400).json({ error: "checkoutRequestId is required" });
    const providerResult = await courtneyRequest<Record<string, unknown>>("/v2/status", { method: "POST", body: JSON.stringify({ checkout_request_id: checkoutRequestId }) });
    await updateDonationFromProvider({ ...providerResult, checkoutRequestId });
    return res.status(200).json({ ok: true, status: providerResult.status ?? "pending", receipt: providerResult.mpesaReceipt ?? null, message: providerResult.resultDesc ?? providerResult.message ?? null });
  } catch (error) {
    console.error("[donations/status]", error);
    return res.status(500).json({ error: jsonError(error) });
  }
}
