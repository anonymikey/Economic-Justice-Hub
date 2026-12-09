/// <reference path="../vercel-runtime.d.ts" />
import { getEffectiveMaintenance, getMaintenanceSetting } from "../_lib/maintenance";

type VercelRequest = { method?: string };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const state = getEffectiveMaintenance(await getMaintenanceSetting());
    return res.status(200).json({ ok: true, ...state });
  } catch (error) {
    console.error("[maintenance/status]", error);
    // Fail open if the maintenance table has not yet been created, so a migration
    // cannot accidentally take the public site offline.
    return res.status(200).json({ ok: true, enabled: false });
  }
}
