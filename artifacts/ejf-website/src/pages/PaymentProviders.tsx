import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";

type ProviderRow = { provider: string; enabled: boolean; scope: string; last_health_status?: string; last_health_check_at?: string | null; last_error?: string };
type HealthResults = { paystack?: string; courtney?: string };

type SettingsResponse = { providers?: ProviderRow[]; routing?: { auto_failover?: boolean } };

const apiBase = () => "";

export default function PaymentProviders() {
  const { session } = useAuth();
  const [providers, setProviders] = useState<ProviderRow[]>([]);
  const [autoFailover, setAutoFailover] = useState(true);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState("");
  const [healthResults, setHealthResults] = useState<HealthResults | null>(null);
  const [healthCheckedAt, setHealthCheckedAt] = useState<number | null>(null);

  const headers = useCallback(() => ({ Authorization: `Bearer ${session?.access_token ?? ""}`, "Content-Type": "application/json" }), [session?.access_token]);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${apiBase()}/api/donations/admin-settings`, { headers: headers() });
      const result = await response.json() as SettingsResponse;
      if (!response.ok) throw new Error((result as { error?: string }).error ?? "Unable to load payment settings");
      setProviders(result.providers ?? []);
      setAutoFailover(result.routing?.auto_failover !== false);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load payment settings"); }
    finally { setLoading(false); }
  }, [headers]);

  useEffect(() => { void load(); }, [load]);

  const update = async (payload: Record<string, unknown>) => {
    setMessage("");
    const response = await fetch(`${apiBase()}/api/donations/admin-settings`, { method: "PATCH", headers: headers(), body: JSON.stringify(payload) });
    const result = await response.json() as { error?: string };
    if (!response.ok) throw new Error(result.error ?? "Unable to save payment settings");
    await load();
  };

  const checkHealth = async () => {
    setChecking(true); setMessage("");
    try {
      const response = await fetch(`${apiBase()}/api/donations/admin-health`, { headers: headers() });
      const result = await response.json() as { error?: string; paystack?: { status?: string }; courtney?: { status?: string } };
      if (!response.ok) throw new Error(result.error ?? "Health check failed");
      setHealthResults({ paystack: result.paystack?.status ?? "unknown", courtney: result.courtney?.status ?? "unknown" });
      setHealthCheckedAt(Date.now());
      setMessage(`Checked: Paystack ${result.paystack?.status ?? "unknown"}; CourtneyTech ${result.courtney?.status ?? "unknown"}.`);
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Health check failed"); }
    finally { setChecking(false); }
  };

  useEffect(() => {
    const interval = window.setInterval(() => { void checkHealth(); }, 60_000);
    return () => window.clearInterval(interval);
  }, [session?.access_token]);

  const healthTestIsFresh = healthCheckedAt !== null && Date.now() - healthCheckedAt < 10 * 60 * 1000;
  const bothProvidersTested = Boolean(healthTestIsFresh && healthResults?.paystack && healthResults?.courtney);

  const statusStyle = (status?: string) => status === "healthy" ? "bg-emerald-100 text-emerald-700" : status === "down" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0e1f3d]">Payment providers</h2>
          <p className="text-sm text-gray-500 mt-1">Paystack handles global checkout. CourtneyTech is the Kenya-only STK fallback.</p>
        </div>
        <button onClick={checkHealth} disabled={checking} className="bg-[#0e1f3d] text-white rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{checking ? "Checking…" : "Check provider health"}</button>
      </div>
      {message && <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">{message}</div>}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm flex items-center justify-between gap-4">
        <div><p className="font-semibold text-[#0e1f3d]">Automatic failover</p><p className="text-sm text-gray-500 mt-1">If Paystack is unavailable, Kenya-based donors may use CourtneyTech STK automatically.</p></div>
        <button onClick={async () => { try { await update({ autoFailover: !autoFailover }); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save setting"); } }} className={`relative w-12 h-7 rounded-full transition-colors ${autoFailover ? "bg-emerald-500" : "bg-gray-300"}`} aria-label="Toggle automatic failover"><span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${autoFailover ? "translate-x-6" : "translate-x-1"}`} /></button>
      </div>
      {loading ? <div className="rounded-2xl bg-white p-8 text-center text-sm text-gray-400">Loading provider settings…</div> : <div className="grid gap-4 md:grid-cols-2">
        {providers.map((provider) => (
          <div key={provider.provider} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-[#0e1f3d] capitalize">{provider.provider === "courtney" ? "CourtneyTech" : "Paystack"}</h3><p className="text-xs text-gray-400 mt-1">{provider.scope === "kenya_stk" ? "Kenya · M-Pesa STK only" : "Global checkout"}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(provider.last_health_status)}`}>{provider.last_health_status ?? "unknown"}</span></div>
            <div className="mt-5 flex items-center justify-between"><span className="text-sm text-gray-600">Accept new payments</span><button onClick={async () => {
              if (!bothProvidersTested) { setMessage("Run a fresh health check for both providers before changing provider settings."); return; }
              if (!provider.enabled && healthResults?.[provider.provider as "paystack" | "courtney"] !== "healthy") { setMessage(`${provider.provider === "courtney" ? "CourtneyTech" : "Paystack"} must pass its health check before it can be enabled.`); return; }
              try { await update({ provider: provider.provider, enabled: !provider.enabled }); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save setting"); }
            }} disabled={!bothProvidersTested} className={`relative w-12 h-7 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${provider.enabled ? "bg-emerald-500" : "bg-gray-300"}`} aria-label={`Toggle ${provider.provider}`} title={bothProvidersTested ? "Change provider setting" : "Run a health check for both providers first"}><span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${provider.enabled ? "translate-x-6" : "translate-x-1"}`} /></button></div>
            {provider.last_health_check_at && <p className="text-xs text-gray-400 mt-4">Last checked {new Date(provider.last_health_check_at).toLocaleString()}</p>}
            {provider.last_error && <p className="text-xs text-red-600 mt-2 break-words">{provider.last_error}</p>}
            {!bothProvidersTested && <p className="text-xs text-amber-700 mt-3">Run “Check provider health” before changing this setting.</p>}
          </div>
        ))}
      </div>}
    </div>
  );
}
