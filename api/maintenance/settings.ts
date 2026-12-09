/// <reference path="../vercel-runtime.d.ts" />
import { requireAdmin } from "../_lib/admin";
import { supabaseRequest } from "../_lib/donations";
import { defaultMaintenanceMessage, getEffectiveMaintenance, getMaintenanceSetting, maintenancePayload } from "../_lib/maintenance";

type VercelRequest = { method?: string; headers?: Record<string, string | string[] | undefined>; body?: Record<string, unknown> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!req.method || !["GET", "PATCH"].includes(req.method)) return res.status(405).json({ error: "Method not allowed" });
  if (!(await requireAdmin(req))) return res.status(403).json({ error: "Admin access required" });
  try {
    if (req.method === "GET") {
      const setting = await getMaintenanceSetting();
      return res.status(200).json({ ok: true, setting: { id: true, enabled: setting.enabled === true, message: setting.message || defaultMaintenanceMessage(), starts_at: setting.starts_at ?? null, ends_at: setting.ends_at ?? null, updated_at: setting.updated_at ?? null }, effective: getEffectiveMaintenance(setting) });
    }
    const patch = maintenancePayload(req.body ?? {});
    await supabaseRequest("platform_maintenance_settings?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ id: true, ...patch }),
    });
    const setting = await getMaintenanceSetting();
    return res.status(200).json({ ok: true, setting, effective: getEffectiveMaintenance(setting) });
  } catch (error) {
    console.error("[maintenance/settings]", error);
    return res.status(400).json({ error: error instanceof Error ? error.message : "Unable to update maintenance settings" });
  }
}
