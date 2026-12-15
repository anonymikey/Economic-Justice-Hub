import { requireAdmin } from "../_lib/admin";
import { courtneyConfigured, supabaseRequest } from "../_lib/donations";
import { getPaymentRouting, paystackConfigured } from "../_lib/paystack";

type VercelRequest = { method?: string; headers?: Record<string, string | string[] | undefined>; body?: Record<string, unknown> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!req.method || !["GET", "PATCH"].includes(req.method)) return res.status(405).json({ error: "Method not allowed" });
  if (!(await requireAdmin(req))) return res.status(403).json({ error: "Admin access required" });
  try {
    if (req.method === "GET") {
      const routing = await getPaymentRouting();
      return res.status(200).json({ providers: routing.providers, routing: { auto_failover: routing.autoFailover }, configuration: {
        paystack: { configured: paystackConfigured(), requiredEnv: ["PAYSTACK_SECRET_KEY"] },
        courtney: { configured: courtneyConfigured(), requiredEnv: ["COURTNEY_API_KEY", "COURTNEY_API_SECRET", "COURTNEY_ACCOUNT_ID"], optionalEnv: ["COURTNEY_BASE_URL", "COURTNEY_CALLBACK_BASE_URL", "PUBLIC_SITE_URL"] },
      } });
    }
    const body = req.body ?? {};
    if (typeof body.provider === "string" && typeof body.enabled === "boolean") {
      const provider = body.provider === "courtney" ? "courtney" : body.provider === "paystack" ? "paystack" : "";
      if (!provider) return res.status(400).json({ error: "Unknown payment provider" });
      const currentRouting = await getPaymentRouting();
      const now = Date.now();
      const providers = currentRouting.providers as Array<Record<string, unknown>>;
      const bothProvidersTested = ["paystack", "courtney"].every((name) => {
        const row = providers.find((item) => item.provider === name);
        const checkedAt = Date.parse(String(row?.last_health_check_at ?? ""));
        return Boolean(row && ["healthy", "degraded", "down"].includes(String(row.last_health_status)) && Number.isFinite(checkedAt) && now - checkedAt < 10 * 60 * 1000);
      });
      if (!bothProvidersTested) return res.status(409).json({ error: "Run a fresh health check for both providers before changing provider settings" });
      if (body.enabled === true && providers.find((item) => item.provider === provider)?.last_health_status !== "healthy") return res.status(409).json({ error: `${provider === "courtney" ? "CourtneyTech" : "Paystack"} must pass its health check before it can be enabled` });
      await supabaseRequest("payment_provider_settings?on_conflict=provider", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ provider, enabled: body.enabled, scope: provider === "courtney" ? "kenya_stk" : "global", priority: provider === "courtney" ? 2 : 1, updated_at: new Date().toISOString() }) });
    }
    if (typeof body.autoFailover === "boolean") {
      await supabaseRequest("payment_routing_settings?on_conflict=id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ id: true, auto_failover: body.autoFailover, updated_at: new Date().toISOString() }) });
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("[donations/admin-settings]", error);
    return res.status(500).json({ error: error instanceof Error ? error.message : "Unable to update provider settings" });
  }
}
