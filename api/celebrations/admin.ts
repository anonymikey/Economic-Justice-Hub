/// <reference path="../vercel-runtime.d.ts" />
import { requireAdmin } from "../_lib/admin";
import { supabaseRequest } from "../_lib/donations";

type VercelRequest = { method?: string; headers?: Record<string, string | string[] | undefined>; body?: Record<string, unknown>; query?: Record<string, string | string[] | undefined> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };
type JsonRecord = Record<string, unknown>;

const fields = ["name", "event_type", "display_style", "title", "message", "badge", "cta_label", "cta_url", "start_at", "end_at", "enabled", "sound_enabled", "motion_enabled", "countdown_enabled", "auto_dismiss_seconds", "theme", "priority", "is_system_preset"];
function clean(body: JsonRecord) {
  return Object.fromEntries(fields.filter((field) => Object.prototype.hasOwnProperty.call(body, field)).map((field) => [field, body[field]]));
}
function idFrom(req: VercelRequest) { const value = req.query?.id; return Array.isArray(value) ? value[0] : value ? String(value) : ""; }
function validate(body: JsonRecord) {
  const events = ["christmas", "boxing-day", "new-year", "mshujaa", "public-holiday", "national-event", "custom"];
  const styles = ["popup", "banner", "cards", "fullscreen"];
  if (body.event_type !== undefined && !events.includes(String(body.event_type))) return "Unsupported event type";
  if (body.display_style !== undefined && !styles.includes(String(body.display_style))) return "Unsupported display style";
  if (body.start_at !== undefined && !Number.isFinite(Date.parse(String(body.start_at)))) return "Start time must be a valid ISO date";
  if (body.end_at !== undefined && !Number.isFinite(Date.parse(String(body.end_at)))) return "End time must be a valid ISO date";
  if (body.start_at !== undefined && body.end_at !== undefined && Date.parse(String(body.end_at)) <= Date.parse(String(body.start_at))) return "End time must be after start time";
  if (body.cta_url !== undefined && body.cta_url !== "" && !(/^(https?:\/\/|\/)/i.test(String(body.cta_url)))) return "CTA URL must be an https URL or an internal path";
  if (body.auto_dismiss_seconds !== undefined && (!Number.isInteger(body.auto_dismiss_seconds) || Number(body.auto_dismiss_seconds) < 0 || Number(body.auto_dismiss_seconds) > 900)) return "Display duration must be between 0 and 900 seconds";
  if (body.theme !== undefined && (typeof body.theme !== "object" || body.theme === null)) return "Theme must be an object";
  return "";
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!req.method || !["GET", "POST", "PATCH", "DELETE"].includes(req.method)) return res.status(405).json({ error: "Method not allowed" });
  if (!(await requireAdmin(req))) return res.status(403).json({ error: "Admin access required" });
  try {
    if (req.method === "GET") return res.status(200).json({ celebrations: await supabaseRequest<JsonRecord[]>("site_celebrations?select=*&order=start_at.asc,priority.asc") });
    const id = idFrom(req);
    if ((req.method === "PATCH" || req.method === "DELETE") && !id) return res.status(400).json({ error: "Celebration id is required" });
    if (req.method === "DELETE") {
      await supabaseRequest(`site_celebrations?id=eq.${encodeURIComponent(id)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      return res.status(200).json({ ok: true });
    }
    const body = clean(req.body ?? {});
    if (req.method === "POST") {
      if (!body.name || !body.title || !body.message || !body.start_at || !body.end_at) return res.status(400).json({ error: "Name, title, message, start time, and end time are required" });
      const validationError = validate(body);
      if (validationError) return res.status(400).json({ error: validationError });
      const rows = await supabaseRequest<JsonRecord[]>("site_celebrations", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(body) });
      return res.status(201).json({ celebration: rows[0] ?? null });
    }
    const validationError = validate(body);
    if (validationError) return res.status(400).json({ error: validationError });
    await supabaseRequest(`site_celebrations?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ...body, updated_at: new Date().toISOString() }) });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("[celebrations/admin]", error);
    return res.status(500).json({ error: error instanceof Error ? error.message : "Unable to manage celebrations" });
  }
}
