import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import MaintenancePage from "@/components/MaintenancePage";

type MaintenanceForm = { enabled: boolean; message: string; startsAt: string; endsAt: string };
type SettingsResponse = { setting?: { enabled?: boolean; message?: string; starts_at?: string | null; ends_at?: string | null }; effective?: { enabled?: boolean; startsAt?: string | null; endsAt?: string | null }; error?: string };

const defaultMessage = "We are carrying out important improvements to make EJF better for you. We’ll be back shortly.";

function localInput(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

function isoValue(value: string) {
  return value ? new Date(value).toISOString() : null;
}

export default function MaintenanceSettings() {
  const { session } = useAuth();
  const [form, setForm] = useState<MaintenanceForm>({ enabled: false, message: defaultMessage, startsAt: "", endsAt: "" });
  const [effective, setEffective] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);

  const headers = useCallback(() => ({ Authorization: `Bearer ${session?.access_token ?? ""}`, "Content-Type": "application/json" }), [session?.access_token]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/maintenance/settings", { headers: headers(), cache: "no-store" });
      const result = await response.json() as SettingsResponse;
      if (!response.ok) throw new Error(result.error ?? "Unable to load maintenance settings");
      const setting = result.setting ?? {};
      setForm({ enabled: setting.enabled === true, message: setting.message || defaultMessage, startsAt: localInput(setting.starts_at), endsAt: localInput(setting.ends_at) });
      setEffective(result.effective?.enabled === true);
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Unable to load maintenance settings"); }
    finally { setLoading(false); }
  }, [headers]);

  useEffect(() => { void load(); }, [load]);

  const save = async (next?: Partial<MaintenanceForm>) => {
    const values = { ...form, ...next };
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/maintenance/settings", { method: "PATCH", headers: headers(), body: JSON.stringify({ enabled: values.enabled, message: values.message, startsAt: isoValue(values.startsAt), endsAt: isoValue(values.endsAt) }) });
      const result = await response.json() as SettingsResponse;
      if (!response.ok) throw new Error(result.error ?? "Unable to save maintenance settings");
      setForm(values); setEffective(result.effective?.enabled === true); setMessage(values.enabled ? "Maintenance settings saved. The public platform now shows the maintenance page according to the schedule." : "Maintenance mode has ended. The public platform is live again.");
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Unable to save maintenance settings"); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="rounded-2xl bg-white p-10 text-center text-sm text-gray-400">Loading maintenance controls…</div>;

  if (preview) return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-[#071326]/75 p-5 backdrop-blur-sm">
      <div className="relative w-full max-w-3xl">
        <button type="button" onClick={() => setPreview(false)} className="absolute right-4 top-4 z-[210] rounded-full border border-white/20 bg-black/30 px-4 py-2 text-xs font-bold text-white backdrop-blur-md transition-colors hover:bg-white/15">Close preview</button>
        <MaintenancePage preview message={form.message} startsAt={isoValue(form.startsAt)} endsAt={isoValue(form.endsAt)} />
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="rounded-3xl overflow-hidden text-white p-7 relative" style={{ background: "radial-gradient(circle at 15% 20%, #1b4771 0%, #0e2445 45%, #071326 100%)" }}>
        <div className="absolute -right-16 -top-20 w-64 h-64 rounded-full border border-[#e4b83d]/20 animate-[spin_18s_linear_infinite]" />
        <div className="absolute -right-4 -top-8 w-40 h-40 rounded-full border border-[#e4b83d]/15 animate-[spin_12s_linear_infinite_reverse]" />
        <div className="relative max-w-2xl">
          <p className="text-[#f4d477] text-xs font-bold tracking-[0.3em] uppercase mb-3">Platform control</p>
          <h2 className="text-2xl sm:text-3xl font-black mb-2">Maintenance mode</h2>
          <p className="text-white/65 text-sm leading-relaxed">Temporarily pause the public platform while you improve EJF. The admin console remains available so you can edit the announcement, schedule the window, or bring the platform back online.</p>
          <div className={`inline-flex items-center gap-2 mt-5 rounded-full px-3 py-1.5 text-xs font-bold ${effective ? "bg-amber-400/20 text-amber-200" : "bg-emerald-400/15 text-emerald-200"}`}><span className={`w-2 h-2 rounded-full ${effective ? "bg-amber-300 animate-pulse" : "bg-emerald-300"}`} />{effective ? "Public platform is in maintenance" : form.enabled ? "Scheduled maintenance is configured" : "Public platform is live"}</div>
        </div>
      </div>

      {message && <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}
      {error && <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-gray-100 pb-5">
          <div><h3 className="font-bold text-[#0e1f3d]">Control public access</h3><p className="text-sm text-gray-500 mt-1">When active, visitors see only the maintenance page.</p></div>
          <button type="button" onClick={() => setForm((current) => ({ ...current, enabled: !current.enabled }))} className={`relative w-14 h-8 rounded-full transition-colors ${form.enabled ? "bg-amber-500" : "bg-gray-300"}`} aria-label="Toggle maintenance mode"><span className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow transition-transform ${form.enabled ? "translate-x-7" : "translate-x-1"}`} /></button>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Announcement message</label>
          <textarea value={form.message} onChange={(event) => setForm((current) => ({ ...current, message: event.target.value }))} rows={4} maxLength={500} className="w-full border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-sm text-[#0e1f3d] resize-none focus:outline-none focus:ring-2 focus:ring-[#0e1f3d]/20 focus:bg-white" placeholder="Tell visitors what is happening…" />
          <p className="text-xs text-gray-400 mt-1.5 text-right">{form.message.length}/500</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Start date and time <span className="font-normal normal-case tracking-normal">(blank = immediately)</span></label><input type="datetime-local" value={form.startsAt} onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))} className="w-full border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-sm text-[#0e1f3d] focus:outline-none focus:ring-2 focus:ring-[#0e1f3d]/20 focus:bg-white" /></div>
          <div><label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">End date and time <span className="font-normal normal-case tracking-normal">(optional)</span></label><input type="datetime-local" value={form.endsAt} onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))} className="w-full border border-gray-200 bg-gray-50 rounded-xl px-4 py-3 text-sm text-[#0e1f3d] focus:outline-none focus:ring-2 focus:ring-[#0e1f3d]/20 focus:bg-white" /></div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button type="button" disabled={saving} onClick={() => setPreview(true)} className="border border-[#0e1f3d]/20 bg-white hover:bg-gray-50 disabled:opacity-50 text-[#0e1f3d] font-bold text-sm px-5 py-3 rounded-xl transition-colors">Preview maintenance page</button>
          <button type="button" disabled={saving} onClick={() => void save()} className="bg-[#0e1f3d] hover:bg-[#1a3a6e] disabled:opacity-50 text-white font-bold text-sm px-5 py-3 rounded-xl transition-colors">{saving ? "Saving…" : "Save maintenance settings"}</button>
          <button type="button" disabled={saving} onClick={() => { setForm((current) => ({ ...current, enabled: true, startsAt: "" })); void save({ enabled: true, startsAt: "" }); }} className="border border-amber-200 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 text-amber-800 font-bold text-sm px-5 py-3 rounded-xl transition-colors">Activate now</button>
          {form.enabled && <button type="button" disabled={saving} onClick={() => void save({ enabled: false })} className="border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 font-bold text-sm px-5 py-3 rounded-xl transition-colors">End maintenance now</button>}
        </div>
      </div>

      <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5 text-sm text-blue-900"><p className="font-bold mb-1">How it works</p><p className="leading-relaxed text-blue-800/80">The schedule uses your browser’s local timezone and is stored as UTC. For Kenya scheduling, set the admin device timezone to East Africa Time (UTC+3). The public page checks the schedule automatically every 30 seconds. Administrators can always use the admin console to end maintenance.</p></div>
    </div>
  );
}
