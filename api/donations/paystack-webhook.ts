/// <reference path="../vercel-runtime.d.ts" />
import { updateDonationFromProvider } from "../_lib/donations";
import { verifyPaystackSignature } from "../_lib/paystack";

type VercelRequest = { method?: string; headers?: Record<string, string | string[] | undefined>; body?: unknown; on?: (event: string, callback: (chunk?: Buffer) => void) => void };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void; end: () => void };

export const config = { api: { bodyParser: false } };

async function rawBody(req: VercelRequest) {
  if (!req.on) return JSON.stringify(req.body ?? {});
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on?.("data", (chunk) => { if (chunk) chunks.push(Buffer.from(chunk)); });
    req.on?.("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on?.("error", reject);
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const payload = await rawBody(req);
    const header = req.headers?.["x-paystack-signature"];
    const signature = Array.isArray(header) ? header[0] : header;
    if (!verifyPaystackSignature(payload, signature)) return res.status(401).json({ error: "Invalid webhook signature" });
    const event = JSON.parse(payload) as { event?: string; data?: Record<string, unknown> };
    res.status(200).json({ ok: true });
    if (event.event === "charge.success" && event.data) {
      const data = event.data;
      await updateDonationFromProvider({ ...data, status: "completed", reference: data.reference, transactionId: data.id, mpesaReceipt: data.receipt_number });
    }
    return;
  } catch (error) {
    console.error("[donations/paystack-webhook]", error);
    if (!res) return;
    return res.status(400).json({ error: "Invalid webhook payload" });
  }
}
