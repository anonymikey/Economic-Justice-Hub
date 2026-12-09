/// <reference path="../vercel-runtime.d.ts" />
import { supabaseRequest } from "./donations";

type JsonRecord = Record<string, unknown>;

export type MaintenanceSetting = {
  id?: boolean;
  enabled?: boolean;
  message?: string;
  starts_at?: string | null;
  ends_at?: string | null;
  updated_at?: string | null;
};

const defaultMessage = "We are carrying out important improvements to make EJF better for you. We’ll be back shortly.";

export async function getMaintenanceSetting(): Promise<MaintenanceSetting> {
  const rows = await supabaseRequest<MaintenanceSetting[]>("platform_maintenance_settings?select=*&id=eq.true&limit=1");
  return rows[0] ?? { id: true, enabled: false, message: defaultMessage, starts_at: null, ends_at: null };
}

export function getEffectiveMaintenance(setting: MaintenanceSetting, now = new Date()) {
  const startsAt = setting.starts_at ? new Date(setting.starts_at).getTime() : null;
  const endsAt = setting.ends_at ? new Date(setting.ends_at).getTime() : null;
  const nowMs = now.getTime();
  const started = startsAt === null || (Number.isFinite(startsAt) && nowMs >= startsAt);
  const notEnded = endsAt === null || (Number.isFinite(endsAt) && nowMs < endsAt);
  return {
    enabled: setting.enabled === true && started && notEnded,
    message: String(setting.message || defaultMessage),
    startsAt: setting.starts_at ?? null,
    endsAt: setting.ends_at ?? null,
    updatedAt: setting.updated_at ?? null,
  };
}

export function defaultMaintenanceMessage() {
  return defaultMessage;
}

export function maintenancePayload(body: JsonRecord) {
  const enabled = typeof body.enabled === "boolean" ? body.enabled : undefined;
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : undefined;
  const startsAt = body.startsAt === null || body.startsAt === "" ? null : typeof body.startsAt === "string" ? new Date(body.startsAt).toISOString() : undefined;
  const endsAt = body.endsAt === null || body.endsAt === "" ? null : typeof body.endsAt === "string" ? new Date(body.endsAt).toISOString() : undefined;
  if (body.startsAt !== undefined && startsAt === undefined) throw new Error("Start time must be a valid date");
  if (body.endsAt !== undefined && endsAt === undefined) throw new Error("End time must be a valid date");
  if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) throw new Error("End time must be after the start time");
  if (message !== undefined && !message) throw new Error("Maintenance message cannot be empty");
  return { ...(enabled !== undefined ? { enabled } : {}), ...(message !== undefined ? { message } : {}), ...(startsAt !== undefined ? { starts_at: startsAt } : {}), ...(endsAt !== undefined ? { ends_at: endsAt } : {}), updated_at: new Date().toISOString() };
}
