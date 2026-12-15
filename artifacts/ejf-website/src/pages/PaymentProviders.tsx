import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";

type ProviderName = "paystack" | "courtney";
type ProviderRow = { provider: string; enabled: boolean; scope: string; last_health_status?: string; last_health_check_at?: string | null; last_error?: string };
type HealthResults = { paystack?: string; courtney?: string };
type ConfigInfo = { configured: boolean; requiredEnv: string[]; optionalEnv?: string[] };
type SettingsResponse = { providers?: ProviderRow[]; routing?: { auto_failover?: boolean }; configuration?: Partial<Record<ProviderName, ConfigInfo>> };
type TestResponse = { error?: string; authorizationUrl?: string; checkoutRequestId?: string; reference?: string; status?: string; message?: string; receipt?: string | null; diagnostics?: { configured?: boolean; requiredEnv?: string[]; steps?: string[]; providerMessage?: string } };
type TransactionRow = { id: string; provider: ProviderName; status: string; donorName: string; donorEmail: string; donorPhone: string; amountKes: number; reference: string; providerTransactionId: string; receipt: string; reason: string; createdAt: string | null; updatedAt: string | null; source: string };
type HistoryResponse = { transactions?: TransactionRow[]; errors?: Array<{ provider: string; error: string; requiredEnv?: string[] }>; error?: string };

const apiBase = () => "";
const providerTitle = (provider: string) => provider === "courtney" ? "CourtneyTech" : "Paystack";

export default function PaymentProviders() {
  const { session } = useAuth();
  const [providers, setProviders] = useState<ProviderRow[]>([]);
  const [configuration, setConfiguration] = useState<Partial<Record<ProviderName, ConfigInfo>>>({});
  const [autoFailover, setAutoFailover] = useState(true);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState("");
  const [healthResults, setHealthResults] = useState<HealthResults | null>(null);
  const [healthCheckedAt, setHealthCheckedAt] = useState<number | null>(null);
  const [testAmount, setTestAmount] = useState("50");
  const [testEmail, setTestEmail] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const [testing, setTesting] = useState<ProviderName | null>(null);
  const [testOutput, setTestOutput] = useState<Partial<Record<ProviderName, string>>>({});
  const [testLinks, setTestLinks] = useState<Partial<Record<ProviderName, string>>>({});
  const [testReferences, setTestReferences] = useState<Partial<Record<ProviderName, string>>>({});
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [historyErrors, setHistoryErrors] = useState<HistoryResponse["errors"]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyProvider, setHistoryProvider] = useState("all");
  const [historyStatus, setHistoryStatus] = useState("all");
  const [historyLoadedAt, setHistoryLoadedAt] = useState<number | null>(null);

  const headers = useCallback(() => ({ Authorization: `Bearer ${session?.access_token ?? ""}`, "Content-Type": "application/json" }), [session?.access_token]);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${apiBase()}/api/donations/admin-settings`, { headers: headers() });
      const result = await response.json() as SettingsResponse & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Unable to load payment settings");
      setProviders(result.providers ?? []);
      setConfiguration(result.configuration ?? {});
      setAutoFailover(result.routing?.auto_failover !== false);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load payment settings"); }
    finally { setLoading(false); }
  }, [headers]);

  useEffect(() => { void load(); }, [load]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const response = await fetch(`${apiBase()}/api/donations/admin-history?limit=100`, { headers: headers() });
      const result = await response.json() as HistoryResponse;
      if (!response.ok) throw new Error(result.error ?? "Unable to load payment history");
      setTransactions(result.transactions ?? []); setHistoryErrors(result.errors ?? []); setHistoryLoadedAt(Date.now());
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load payment history"); }
    finally { setHistoryLoading(false); }
  }, [headers]);

  useEffect(() => { void loadHistory(); }, [loadHistory]);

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
      const result = await response.json() as { error?: string; paystack?: { status?: string; error?: string }; courtney?: { status?: string; error?: string } };
      if (!response.ok) throw new Error(result.error ?? "Health check failed");
      setHealthResults({ paystack: result.paystack?.status ?? "unknown", courtney: result.courtney?.status ?? "unknown" });
      setHealthCheckedAt(Date.now());
      setMessage(`Checked: Paystack ${result.paystack?.status ?? "unknown"}; CourtneyTech ${result.courtney?.status ?? "unknown"}. ${[result.paystack?.error, result.courtney?.error].filter(Boolean).join(" | ")}`);
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Health check failed"); }
    finally { setChecking(false); }
  };

  useEffect(() => {
    const interval = window.setInterval(() => { void checkHealth(); }, 60_000);
    return () => window.clearInterval(interval);
  }, [session?.access_token]);

  const startTest = async (provider: ProviderName) => {
    setTesting(provider); setMessage(""); setTestOutput((current) => ({ ...current, [provider]: "Starting provider test…" })); setTestLinks((current) => ({ ...current, [provider]: "" })); setTestReferences((current) => ({ ...current, [provider]: "" }));
    try {
      const response = await fetch(`${apiBase()}/api/donations/admin-test`, { method: "POST", headers: headers(), body: JSON.stringify({ provider, action: "initiate", amountKes: Number(testAmount), email: testEmail, phone: testPhone }) });
      const result = await response.json() as TestResponse;
      if (!response.ok) throw new Error([result.error, ...(result.diagnostics?.steps ?? [])].filter(Boolean).join(" "));
      if (result.authorizationUrl) {
        setTestLinks((current) => ({ ...current, [provider]: result.authorizationUrl }));
        setTestReferences((current) => ({ ...current, [provider]: result.reference }));
        setTestOutput((current) => ({ ...current, [provider]: "Checkout initialized. Open the test checkout link to complete the provider flow." }));
      } else if (result.checkoutRequestId) {
        setTestOutput((current) => ({ ...current, [provider]: "STK request accepted. Approve the prompt on the test phone; checking status…" }));
        let status = "pending";
        for (let attempt = 0; attempt < 12 && status === "pending"; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 5000 : 5000));
          const statusResponse = await fetch(`${apiBase()}/api/donations/admin-test`, { method: "POST", headers: headers(), body: JSON.stringify({ provider, action: "status", checkoutRequestId: result.checkoutRequestId, reference: result.reference }) });
          const statusResult = await statusResponse.json() as TestResponse;
          if (!statusResponse.ok) throw new Error([statusResult.error, ...(statusResult.diagnostics?.steps ?? [])].filter(Boolean).join(" "));
          status = statusResult.status ?? "pending";
          if (status === "completed") setTestOutput((current) => ({ ...current, [provider]: `STK completed${statusResult.receipt ? ` — receipt ${statusResult.receipt}` : ""}.` }));
          else if (status === "failed" || status === "cancelled") setTestOutput((current) => ({ ...current, [provider]: `STK test ${status}: ${statusResult.message ?? "The provider rejected or cancelled the request."}` }));
        }
        if (status === "pending") setTestOutput((current) => ({ ...current, [provider]: "STK is still pending after 60 seconds. Check the phone and CourtneyTech dashboard before retrying." }));
      }
    } catch (error) { setTestOutput((current) => ({ ...current, [provider]: error instanceof Error ? error.message : "Provider test failed" })); }
    finally { setTesting(null); }
  };

  const checkPaystackTest = async () => {
    const reference = testReferences.paystack;
    if (!reference) return;
    setTesting("paystack");
    try {
      const response = await fetch(`${apiBase()}/api/donations/admin-test`, { method: "POST", headers: headers(), body: JSON.stringify({ provider: "paystack", action: "status", reference }) });
      const result = await response.json() as TestResponse;
      if (!response.ok) throw new Error([result.error, ...(result.diagnostics?.steps ?? [])].filter(Boolean).join(" "));
      setTestOutput((current) => ({ ...current, paystack: `Global checkout status: ${result.status ?? "pending"}${result.message ? ` — ${result.message}` : ""}` }));
    } catch (error) { setTestOutput((current) => ({ ...current, paystack: error instanceof Error ? error.message : "Unable to check the global checkout test" })); }
    finally { setTesting(null); }
  };

  const healthTestIsFresh = healthCheckedAt !== null && Date.now() - healthCheckedAt < 10 * 60 * 1000;
  const bothProvidersTested = Boolean(healthTestIsFresh && healthResults?.paystack && healthResults?.courtney);
  const statusStyle = (status?: string) => status === "healthy" ? "bg-emerald-100 text-emerald-700" : status === "down" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-bold text-[#0e1f3d]">Payment providers</h2><p className="text-sm text-gray-500 mt-1">Admin-only controls for global checkout and Kenya M-Pesa STK. Provider credentials never appear here.</p></div>
        <button onClick={checkHealth} disabled={checking} className="bg-[#0e1f3d] text-white rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{checking ? "Checking…" : "Check provider health"}</button>
      </div>
      {message && <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">{message}</div>}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"><p className="font-bold">Real provider test warning</p><p className="mt-1">These controls contact the live gateways. A global test opens a real checkout, and an M-Pesa test sends a real STK prompt. Use a small amount and an administrator-controlled test account.</p><div className="mt-4 grid gap-3 md:grid-cols-3"><label>Test amount (KES)<input type="number" min="1" value={testAmount} onChange={(event) => setTestAmount(event.target.value)} className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-3 py-2" /></label><label>Test email for global checkout<input type="email" placeholder="admin@example.com" value={testEmail} onChange={(event) => setTestEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-3 py-2" /></label><label>Kenyan test phone for M-Pesa<input type="tel" placeholder="0712345678" value={testPhone} onChange={(event) => setTestPhone(event.target.value)} className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-3 py-2" /></label></div></div>
      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm flex items-center justify-between gap-4"><div><p className="font-semibold text-[#0e1f3d]">Automatic failover</p><p className="text-sm text-gray-500 mt-1">If global checkout is unavailable, Kenya-based donors may use M-Pesa STK automatically.</p></div><button onClick={async () => { try { await update({ autoFailover: !autoFailover }); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save setting"); } }} className={`relative w-12 h-7 rounded-full transition-colors ${autoFailover ? "bg-emerald-500" : "bg-gray-300"}`} aria-label="Toggle automatic failover"><span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${autoFailover ? "translate-x-6" : "translate-x-1"}`} /></button></div>
      {loading ? <div className="rounded-2xl bg-white p-8 text-center text-sm text-gray-400">Loading provider settings…</div> : <div className="grid gap-4 md:grid-cols-2">{providers.map((provider) => {
        const name = provider.provider as ProviderName;
        const config = configuration[name];
        return <div key={provider.provider} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-[#0e1f3d]">{providerTitle(provider.provider)}</h3><p className="text-xs text-gray-400 mt-1">{provider.scope === "kenya_stk" ? "Kenya · M-Pesa STK only" : "Global checkout"}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(provider.last_health_status)}`}>{provider.last_health_status ?? "unknown"}</span></div>
          <div className={`mt-4 rounded-xl border px-3 py-3 text-xs ${config?.configured ? "border-emerald-100 bg-emerald-50 text-emerald-800" : "border-red-100 bg-red-50 text-red-800"}`}><p className="font-bold">Vercel configuration: {config?.configured ? "detected" : "missing"}</p><p className="mt-1">Required Production variables: <code>{config?.requiredEnv?.join(", ") ?? "Loading…"}</code></p>{config?.optionalEnv && <p className="mt-1">Optional callback/base URL variables: <code>{config.optionalEnv.join(", ")}</code></p>}</div>
          <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm"><p className="font-bold text-[#0e1f3d]">Test this provider</p><p className="mt-1 text-xs text-gray-500">Use the test details above, then initiate and follow the live checkout or STK result.</p><button onClick={() => void startTest(name)} disabled={testing !== null} className="mt-3 rounded-lg bg-[#d4a017] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{testing === name ? "Testing…" : `Initiate ${providerTitle(provider.provider)} test`}</button>{testOutput[name] && <p role="status" className="mt-3 text-xs leading-relaxed text-gray-700">{testOutput[name]}</p>}{testLinks[name] && <><a href={testLinks[name]} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-bold text-blue-700 underline">Open test checkout</a><button onClick={() => void checkPaystackTest()} disabled={testing !== null} className="ml-3 mt-2 text-xs font-bold text-blue-700 underline disabled:opacity-50">Check checkout result</button></>}</div>
          <div className="mt-5 flex items-center justify-between"><span className="text-sm text-gray-600">Accept new payments</span><button onClick={async () => { if (!bothProvidersTested) { setMessage("Run a fresh health check for both providers before changing provider settings."); return; } if (!provider.enabled && healthResults?.[name] !== "healthy") { setMessage(`${providerTitle(provider.provider)} must pass its health check before it can be enabled.`); return; } try { await update({ provider: provider.provider, enabled: !provider.enabled }); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save setting"); } }} disabled={!bothProvidersTested} className={`relative w-12 h-7 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${provider.enabled ? "bg-emerald-500" : "bg-gray-300"}`} aria-label={`Toggle ${provider.provider}`} title={bothProvidersTested ? "Change provider setting" : "Run a health check for both providers first"}><span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${provider.enabled ? "translate-x-6" : "translate-x-1"}`} /></button></div>
          {provider.last_health_check_at && <p className="text-xs text-gray-400 mt-4">Last checked {new Date(provider.last_health_check_at).toLocaleString()}</p>}{provider.last_error && <p className="text-xs text-red-600 mt-2 break-words">{provider.last_error}</p>}{!bothProvidersTested && <p className="text-xs text-amber-700 mt-3">Run “Check provider health” before changing this setting.</p>}</div>;
      })}</div>}
      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-lg font-bold text-[#0e1f3d]">Transaction history and logs</h2><p className="mt-1 text-sm text-gray-500">Admin-only view combining stored EJF payment attempts with the latest provider records. Failed and cancelled attempts remain visible with their reason.</p></div>
          <button onClick={() => void loadHistory()} disabled={historyLoading} className="rounded-xl bg-[#0e1f3d] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{historyLoading ? "Refreshing…" : "Refresh history"}</button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-gray-600">Provider<select value={historyProvider} onChange={(event) => setHistoryProvider(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"><option value="all">All providers</option><option value="paystack">Paystack</option><option value="courtney">CourtneyTech</option></select></label>
          <label className="text-xs font-semibold text-gray-600">Status<select value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"><option value="all">All statuses</option><option value="completed">Completed</option><option value="pending">Pending</option><option value="failed">Failed</option><option value="cancelled">Cancelled</option></select></label>
          <div className="flex items-end text-xs text-gray-400">{historyLoadedAt ? `Last refreshed ${new Date(historyLoadedAt).toLocaleString()}` : "History not loaded yet"}</div>
        </div>
        {historyErrors?.map((item) => <div key={item.provider} className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"><span className="font-bold">{providerTitle(item.provider)} API:</span> {item.error}{item.requiredEnv?.length ? <span> Required Vercel variables: <code>{item.requiredEnv.join(", ")}</code>.</span> : null}</div>)}
        {(() => {
          const visible = transactions.filter((row) => (historyProvider === "all" || row.provider === historyProvider) && (historyStatus === "all" || row.status === historyStatus));
          const badge = (value: string) => value === "completed" ? "bg-emerald-100 text-emerald-700" : value === "failed" || value === "cancelled" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700";
          return visible.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[980px] text-left text-xs"><thead><tr className="border-b border-gray-100 text-gray-500"><th className="px-3 py-3 font-semibold">Donor</th><th className="px-3 py-3 font-semibold">Phone</th><th className="px-3 py-3 font-semibold">Amount</th><th className="px-3 py-3 font-semibold">Provider / status</th><th className="px-3 py-3 font-semibold">Reference</th><th className="px-3 py-3 font-semibold">Date</th><th className="px-3 py-3 font-semibold">Receipt / reason</th></tr></thead><tbody>{visible.map((row) => <tr key={`${row.provider}-${row.id}`} className="border-b border-gray-50 align-top"><td className="px-3 py-3"><div className="font-semibold text-[#0e1f3d]">{row.donorName}</div>{row.donorEmail && <div className="mt-1 text-gray-400">{row.donorEmail}</div>}</td><td className="px-3 py-3 whitespace-nowrap">{row.donorPhone}</td><td className="px-3 py-3 whitespace-nowrap font-semibold">KES {row.amountKes.toLocaleString()}</td><td className="px-3 py-3"><div>{providerTitle(row.provider)}</div><span className={`mt-1 inline-block rounded-full px-2 py-1 font-semibold ${badge(row.status)}`}>{row.status}</span></td><td className="max-w-[180px] break-all px-3 py-3 text-gray-600">{row.reference || row.providerTransactionId || "—"}<div className="mt-1 text-gray-400">{row.source}</div></td><td className="px-3 py-3 whitespace-nowrap text-gray-600">{row.createdAt ? new Date(row.createdAt).toLocaleString() : "—"}</td><td className="max-w-[260px] px-3 py-3">{row.receipt && <div className="font-semibold text-emerald-700">Receipt: {row.receipt}</div>}{row.reason ? <div className={row.status === "completed" ? "mt-1 text-gray-500" : "mt-1 font-medium text-red-700"}>{row.reason}</div> : !row.receipt && <span className="text-gray-400">No provider reason recorded</span>}</td></tr>)}</tbody></table></div> : <div className="mt-5 rounded-xl bg-gray-50 px-4 py-8 text-center text-sm text-gray-500">No transactions match these filters.</div>;
        })()}
      </section>
    </div>
  );
}
