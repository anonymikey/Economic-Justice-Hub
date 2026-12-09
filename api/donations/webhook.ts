import { updateDonationFromProvider } from "../_lib/donations";

type VercelRequest = { method?: string; body?: Record<string, unknown> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const payload = req.body ?? {};
  // CourtneyTech retries callbacks when a non-200 response is returned. Acknowledge immediately.
  res.status(200).json({ ok: true });
  try {
    const event = String(payload.event ?? "");
    const data = (payload.data && typeof payload.data === "object" ? payload.data : payload) as Record<string, unknown>;
    const status = event === "payment.cancelled" ? "cancelled" : event === "payment.failed" ? "failed" : String(data.status ?? payload.status ?? "pending");
    await updateDonationFromProvider({ ...data, status });
  } catch (error) {
    console.error("[donations/webhook]", error);
  }
}
