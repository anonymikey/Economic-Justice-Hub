import { courtneyConfigured } from "../_lib/donations";
import { getPaymentRouting, paystackConfigured } from "../_lib/paystack";

type VercelRequest = { method?: string };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const routing = await getPaymentRouting();
    const configured = (routing.providers as Array<Record<string, unknown>>).map((provider) => ({
      provider: provider.provider,
      enabled: provider.enabled === true && (provider.provider === "paystack" ? paystackConfigured() : provider.provider === "courtney" ? courtneyConfigured() : true),
      scope: provider.scope,
      health: provider.last_health_status ?? "unknown",
    }));
    return res.status(200).json({ ok: true, autoFailover: routing.autoFailover, providers: configured, paystackConfigured: paystackConfigured(), courtneyConfigured: courtneyConfigured() });
  } catch (error) {
    console.error("[donations/config]", error);
    return res.status(200).json({ ok: true, autoFailover: true, providers: [{ provider: "paystack", enabled: paystackConfigured(), scope: "global", health: "unknown" }, { provider: "courtney", enabled: courtneyConfigured(), scope: "kenya_stk", health: "unknown" }], paystackConfigured: paystackConfigured(), courtneyConfigured: courtneyConfigured() });
  }
}
