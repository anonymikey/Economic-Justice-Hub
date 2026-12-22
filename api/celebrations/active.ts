/// <reference path="../vercel-runtime.d.ts" />
import { supabaseRequest } from "../_lib/donations";

type VercelRequest = { method?: string };
type VercelResponse = { status: (code: number) => VercelResponse; setHeader: (name: string, value: string) => void; json: (body: unknown) => void };
type PublicCelebration = { id: string; name: string; event_type: string; display_style: string; title: string; message: string; badge: string; cta_label: string; cta_url: string; start_at: string; end_at: string; sound_enabled: boolean; motion_enabled: boolean; countdown_enabled: boolean; auto_dismiss_seconds: number; theme: Record<string, unknown>; priority: number };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method && req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Vary", "Accept");
  try {
    const rows = await supabaseRequest<PublicCelebration[]>("site_celebrations?select=id,name,event_type,display_style,title,message,badge,cta_label,cta_url,start_at,end_at,sound_enabled,motion_enabled,countdown_enabled,auto_dismiss_seconds,theme,priority&enabled=eq.true&order=priority.asc,start_at.asc&limit=50");
    const now = Date.now();
    const active = rows.find((row) => {
      const start = Date.parse(row.start_at);
      const end = Date.parse(row.end_at);
      return Number.isFinite(start) && Number.isFinite(end) && start <= now && now <= end;
    }) ?? null;
    return res.status(200).json({ celebration: active });
  } catch (error) {
    console.error("[celebrations/active]", error);
    return res.status(200).json({ celebration: null });
  }
}
