import { requireAdmin } from "../_lib/admin";
import { courtneyConfigured, courtneyRequest } from "../_lib/donations";
import { paystackConfigured, paystackRequest, recordProviderHealth } from "../_lib/paystack";

type VercelRequest = { method?: string; headers?: Record<string, string | string[] | undefined> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  if (!(await requireAdmin(req))) return res.status(403).json({ error: "Admin access required" });
  const results: Record<string, unknown> = {};
  if (paystackConfigured()) {
    try { await paystackRequest("/balance", { method: "GET" }); results.paystack = { status: "healthy" }; await recordProviderHealth("paystack", "healthy"); }
    catch (error) { results.paystack = { status: "down", error: error instanceof Error ? error.message : "Unavailable" }; await recordProviderHealth("paystack", "down", results.paystack && typeof results.paystack === "object" ? String((results.paystack as Record<string, unknown>).error) : "Unavailable"); }
  } else results.paystack = { status: "down", error: "PAYSTACK_SECRET_KEY is not configured" };
  if (!courtneyConfigured()) results.courtney = { status: "down", error: "CourtneyTech credentials are not configured" };
  else try { await courtneyRequest("/v2/accounts", { method: "GET" }); results.courtney = { status: "healthy" }; await recordProviderHealth("courtney", "healthy"); }
  catch (error) { results.courtney = { status: "down", error: error instanceof Error ? error.message : "Unavailable" }; await recordProviderHealth("courtney", "down", results.courtney && typeof results.courtney === "object" ? String((results.courtney as Record<string, unknown>).error) : "Unavailable"); }
  return res.status(200).json({ ok: true, checkedAt: new Date().toISOString(), ...results });
}
