import { requireAdmin } from "../_lib/admin";
import { supabaseRequest } from "../_lib/donations";

type VercelRequest = { method?: string; headers?: Record<string, string | string[] | undefined>; body?: Record<string, unknown> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!req.method || !["GET", "PATCH"].includes(req.method)) return res.status(405).json({ error: "Method not allowed" });
  if (!(await requireAdmin(req))) return res.status(403).json({ error: "Admin access required" });
  try {
    if (req.method === "GET") {
      const [providers, routing] = await Promise.all([supabaseRequest("payment_provider_settings?select=*&order=priority.asc"), supabaseRequest("payment_routing_settings?select=*&id=eq.true&limit=1")]);
      return res.status(200).json({ providers, routing: routing[0] ?? { auto_failover: true } });
    }
    const body = req.body ?? {};
    if (typeof body.provider === "string" && typeof body.enabled === "boolean") {
      await supabaseRequest(`payment_provider_settings?provider=eq.${encodeURIComponent(body.provider)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ enabled: body.enabled, updated_at: new Date().toISOString() }) });
    }
    if (typeof body.autoFailover === "boolean") {
      await supabaseRequest("payment_routing_settings?id=eq.true", { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ auto_failover: body.autoFailover, updated_at: new Date().toISOString() }) });
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("[donations/admin-settings]", error);
    return res.status(500).json({ error: error instanceof Error ? error.message : "Unable to update provider settings" });
  }
}
