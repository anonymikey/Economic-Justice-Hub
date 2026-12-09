/// <reference path="../vercel-runtime.d.ts" />
import { supabaseRequest } from "./donations";

const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export async function requireAdmin(req: { headers?: Record<string, string | string[] | undefined> }) {
  const authorization = req.headers?.authorization;
  const token = typeof authorization === "string" && authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token || !supabaseUrl || !serviceKey) return false;
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return false;
  const user = await response.json() as { id?: string };
  if (!user.id) return false;
  const rows = await supabaseRequest<Array<{ is_admin?: boolean }>>(`users?select=is_admin&id=eq.${encodeURIComponent(user.id)}&limit=1`);
  return rows[0]?.is_admin === true;
}
