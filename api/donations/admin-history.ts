/// <reference path="../vercel-runtime.d.ts" />
import { requireAdmin } from "../_lib/admin";
import { courtneyConfigured, courtneyRequest, supabaseRequest } from "../_lib/donations";
import { paystackConfigured, paystackRequest } from "../_lib/paystack";

type VercelRequest = { method?: string; headers?: Record<string, string | string[] | undefined>; query?: Record<string, string | string[] | undefined> };
type VercelResponse = { status: (code: number) => VercelResponse; json: (body: unknown) => void };
type JsonRecord = Record<string, unknown>;
type HistoryRow = { id: string; provider: string; status: string; donorName: string; donorEmail: string; donorPhone: string; amountKes: number; reference: string; providerTransactionId: string; receipt: string; reason: string; createdAt: string | null; updatedAt: string | null; source: string };

function text(value: unknown) { return value == null ? "" : String(value); }
function status(value: unknown, provider: string) {
  const raw = text(value).toLowerCase();
  if (provider === "paystack") return raw === "success" ? "completed" : raw === "abandoned" ? "cancelled" : raw || "pending";
  return raw || "pending";
}
function errorReason(row: JsonRecord, provider: string) {
  if (provider === "courtney") return text(row.resultDesc ?? row.message ?? (row.resultCode ? `Provider result code ${row.resultCode}` : ""));
  const logErrors = row.log && typeof row.log === "object" ? (row.log as JsonRecord).errors : "";
  return text(row.gateway_response ?? row.message ?? logErrors);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  if (!(await requireAdmin(req))) return res.status(403).json({ error: "Admin access required" });
  const requestedProvider = text(req.query?.provider ?? "all");
  const limit = Math.min(Math.max(Number(text(req.query?.limit ?? "50")) || 50, 1), 100);
  try {
    const localRows = await supabaseRequest<JsonRecord[]>(`donations?select=*&order=created_at.desc&limit=${limit}`);
    const local = localRows ?? [];
    const byReference = new Map<string, JsonRecord>();
    for (const row of local) {
      const provider = text(row.provider || (row.payment_method === "mpesa" ? "courtney" : "paystack"));
      for (const key of [row.reference, row.paystack_reference, row.checkout_request_id, row.provider_transaction_id].map(text).filter(Boolean)) byReference.set(`${provider}:${key}`, row);
    }
    const transactions: HistoryRow[] = [];
    const errors: Array<{ provider: string; error: string; requiredEnv: string[] }> = [];
    const addLocal = (row: JsonRecord, provider: string) => ({
      id: text(row.id || row.reference), provider, status: status(row.status, provider), donorName: text(row.donor_name), donorEmail: text(row.donor_email), donorPhone: text(row.donor_phone), amountKes: Number(row.amount_kes) || 0, reference: text(row.reference), providerTransactionId: text(row.provider_transaction_id || row.checkout_request_id || row.paystack_reference), receipt: text(row.mpesa_receipt), reason: text(row.provider_message || row.message), createdAt: row.created_at ? text(row.created_at) : null, updatedAt: row.updated_at ? text(row.updated_at) : null, source: "EJF donation records",
    });
    for (const row of local) {
      const provider = text(row.provider || (row.payment_method === "mpesa" ? "courtney" : "paystack"));
      if (requestedProvider === "all" || requestedProvider === provider) transactions.push(addLocal(row, provider));
    }

    if ((requestedProvider === "all" || requestedProvider === "paystack") && paystackConfigured()) {
      try {
        const result = await paystackRequest<{ data?: JsonRecord[] }>(`/transaction?perPage=${limit}&page=1`, { method: "GET" });
        for (const row of result.data ?? []) {
          const reference = text(row.reference);
          const localRow = byReference.get(`paystack:${reference}`);
          transactions.push({ id: `paystack-${text(row.id || reference)}`, provider: "paystack", status: status(row.status, "paystack"), donorName: localRow ? text(localRow.donor_name) : [text((row.customer as JsonRecord | undefined)?.first_name), text((row.customer as JsonRecord | undefined)?.last_name)].filter(Boolean).join(" "), donorEmail: localRow ? text(localRow.donor_email) : text((row.customer as JsonRecord | undefined)?.email), donorPhone: localRow ? text(localRow.donor_phone) : text((row.customer as JsonRecord | undefined)?.phone || (row.customer as JsonRecord | undefined)?.international_format_phone), amountKes: (Number(row.amount) || 0) / 100, reference, providerTransactionId: text(row.id), receipt: text(row.receipt_number), reason: errorReason(row, "paystack"), createdAt: row.created_at ? text(row.created_at) : null, updatedAt: row.paid_at ? text(row.paid_at) : row.created_at ? text(row.created_at) : null, source: "Paystack API" });
        }
      } catch (error) { errors.push({ provider: "paystack", error: error instanceof Error ? error.message : "Unable to load Paystack transactions", requiredEnv: ["PAYSTACK_SECRET_KEY"] }); }
    } else if (requestedProvider === "all" || requestedProvider === "paystack") errors.push({ provider: "paystack", error: "Paystack is not configured", requiredEnv: ["PAYSTACK_SECRET_KEY"] });

    if ((requestedProvider === "all" || requestedProvider === "courtney") && courtneyConfigured()) {
      try {
        const result = await courtneyRequest<{ transactions?: JsonRecord[]; data?: JsonRecord[] } | JsonRecord[]>(`/v2/transactions?limit=${limit}&offset=0`, { method: "GET" });
        const providerRows = Array.isArray(result) ? result : result.transactions ?? result.data ?? [];
        for (const row of providerRows) {
          const reference = text(row.accountReference);
          const localRow = byReference.get(`courtney:${reference}`) ?? byReference.get(`courtney:${row.checkoutRequestId}`);
          transactions.push({ id: `courtney-${text(row.id || row.checkoutRequestId || reference)}`, provider: "courtney", status: status(row.status, "courtney"), donorName: localRow ? text(localRow.donor_name) : "", donorEmail: localRow ? text(localRow.donor_email) : "", donorPhone: localRow ? text(localRow.donor_phone) || text(row.phone) : text(row.phone), amountKes: Number(row.amountKes) || 0, reference, providerTransactionId: text(row.transactionId || row.checkoutRequestId), receipt: text(row.mpesaReceipt), reason: errorReason(row, "courtney"), createdAt: row.createdAt ? text(row.createdAt) : null, updatedAt: row.updatedAt ? text(row.updatedAt) : null, source: "CourtneyTech API" });
        }
      } catch (error) { errors.push({ provider: "courtney", error: error instanceof Error ? error.message : "Unable to load CourtneyTech transactions", requiredEnv: ["COURTNEY_API_KEY", "COURTNEY_API_SECRET", "COURTNEY_ACCOUNT_ID"] }); }
    } else if (requestedProvider === "all" || requestedProvider === "courtney") errors.push({ provider: "courtney", error: "CourtneyTech is not configured", requiredEnv: ["COURTNEY_API_KEY", "COURTNEY_API_SECRET", "COURTNEY_ACCOUNT_ID"] });

    const unique = new Map<string, HistoryRow>();
    for (const row of transactions) unique.set(`${row.provider}:${row.reference || row.id}`, { ...row, donorName: row.donorName || "(name not available)", donorPhone: row.donorPhone || "(phone not available)" });
    return res.status(200).json({ ok: true, fetchedAt: new Date().toISOString(), transactions: [...unique.values()].sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))), errors });
  } catch (error) {
    console.error("[donations/admin-history]", error);
    return res.status(500).json({ error: error instanceof Error ? error.message : "Unable to load payment history" });
  }
}
