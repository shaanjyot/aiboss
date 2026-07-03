import type { StructuredTransaction } from "@aiboss/shared";
import { createServiceClient } from "../supabase/client";

const DASHBOARD_KEY = "aiboss_dashboard";

export interface DashboardMetricsData {
  cash: number;
  receivables: number;
  payables: number;
  stock: number;
}

export interface LedgerEntry {
  id: string;
  date: string;
  description: string;
  type: string;
  amount: number;
  account: string;
  metadata?: Record<string, unknown>;
}

export interface StoredDashboard {
  metrics: DashboardMetricsData;
  entries: LedgerEntry[];
}

const EMPTY: StoredDashboard = {
  metrics: { cash: 0, receivables: 0, payables: 0, stock: 0 },
  entries: [],
};

function formatInr(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${Math.round(amount)}`;
}

export function metricsToLabels(data: DashboardMetricsData) {
  return [
    { label: "Cash", value: formatInr(data.cash) },
    { label: "Receivables", value: formatInr(data.receivables) },
    { label: "Payables", value: formatInr(data.payables) },
    { label: "Stock", value: formatInr(data.stock) },
  ];
}

export function extractAmount(data: Record<string, unknown>): number {
  const direct =
    (typeof data.totalAmount === "number" && data.totalAmount) ||
    (typeof data.amount === "number" && data.amount) ||
    (typeof data.total === "number" && data.total);

  if (direct) return direct;

  const items = data.items;
  if (Array.isArray(items)) {
    return items.reduce((sum, item) => {
      if (!item || typeof item !== "object") return sum;
      const row = item as Record<string, unknown>;
      const qty = typeof row.quantity === "number" ? row.quantity : 0;
      const price = typeof row.unitPrice === "number" ? row.unitPrice : 0;
      return sum + qty * price;
    }, 0);
  }

  return 0;
}

function accountForType(type: string): string {
  if (type === "purchase" || type === "inventory") return "Payables / Stock";
  if (type === "sale") return "Receivables";
  return "Cash";
}

function applyEntryDelta(
  metrics: DashboardMetricsData,
  entry: Pick<LedgerEntry, "type" | "amount" | "metadata">,
  sign: 1 | -1,
): void {
  const amount = entry.amount * sign;
  const type = entry.type;

  if (type === "purchase" || type === "inventory") {
    metrics.payables += amount;
    metrics.stock += amount;
    return;
  }

  if (type === "sale") {
    metrics.receivables += amount;
    metrics.stock = Math.max(0, metrics.stock - amount * 0.7);
    return;
  }

  if (type === "expense") {
    metrics.cash = Math.max(0, metrics.cash - amount);
    return;
  }

  if (type === "payment") {
    const direction = entry.metadata?.direction;
    if (direction === "receivable") {
      metrics.receivables = Math.max(0, metrics.receivables - amount);
      metrics.cash += amount;
    } else {
      metrics.payables = Math.max(0, metrics.payables - amount);
      metrics.cash = Math.max(0, metrics.cash - amount);
    }
  }
}

async function readStored(
  tenantId: string,
  businessId: string,
): Promise<StoredDashboard> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("business_settings")
    .select("value")
    .eq("tenant_id", tenantId)
    .eq("business_id", businessId)
    .eq("key", DASHBOARD_KEY)
    .maybeSingle();

  if (!data?.value || typeof data.value !== "object") {
    return { ...EMPTY, metrics: { ...EMPTY.metrics }, entries: [] };
  }

  const payload = data.value as Partial<StoredDashboard>;
  return {
    metrics: { ...EMPTY.metrics, ...payload.metrics },
    entries: Array.isArray(payload.entries) ? payload.entries : [],
  };
}

async function writeStored(
  tenantId: string,
  businessId: string,
  snapshot: StoredDashboard,
): Promise<void> {
  const supabase = createServiceClient();
  await supabase.from("business_settings").upsert(
    {
      tenant_id: tenantId,
      business_id: businessId,
      key: DASHBOARD_KEY,
      value: snapshot,
    },
    { onConflict: "business_id,key" },
  );
}

export async function getDashboardMetrics(
  tenantId: string,
  businessId: string,
): Promise<StoredDashboard> {
  return readStored(tenantId, businessId);
}

export async function getLedgerEntries(
  tenantId: string,
  businessId: string,
): Promise<LedgerEntry[]> {
  const stored = await readStored(tenantId, businessId);
  return stored.entries.slice().reverse();
}

export async function applyStructuredTransaction(params: {
  tenantId: string;
  businessId: string;
  transaction: StructuredTransaction;
  description: string;
}): Promise<{ metrics: DashboardMetricsData; entry: LedgerEntry }> {
  const stored = await readStored(params.tenantId, params.businessId);
  const amount = extractAmount(params.transaction.data);
  const type = params.transaction.type;
  const metadata =
    type === "payment" && params.transaction.data.direction
      ? { direction: params.transaction.data.direction }
      : undefined;

  const entry: LedgerEntry = {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    description: params.description,
    type,
    amount,
    account: accountForType(type),
    metadata,
  };

  applyEntryDelta(stored.metrics, entry, 1);
  stored.entries.push(entry);
  if (stored.entries.length > 100) {
    stored.entries = stored.entries.slice(-100);
  }

  await writeStored(params.tenantId, params.businessId, stored);
  return { metrics: stored.metrics, entry };
}

export async function updateLedgerEntry(params: {
  tenantId: string;
  businessId: string;
  entryId: string;
  description?: string;
  amount?: number;
  type?: string;
}): Promise<{ metrics: DashboardMetricsData; entry: LedgerEntry } | null> {
  const stored = await readStored(params.tenantId, params.businessId);
  const index = stored.entries.findIndex((entry) => entry.id === params.entryId);
  if (index === -1) return null;

  const existing = stored.entries[index];
  applyEntryDelta(stored.metrics, existing, -1);

  const updated: LedgerEntry = {
    ...existing,
    description: params.description?.trim() || existing.description,
    amount: typeof params.amount === "number" && params.amount > 0 ? params.amount : existing.amount,
    type: params.type?.trim() || existing.type,
    account: accountForType(params.type?.trim() || existing.type),
  };

  applyEntryDelta(stored.metrics, updated, 1);
  stored.entries[index] = updated;
  await writeStored(params.tenantId, params.businessId, stored);
  return { metrics: stored.metrics, entry: updated };
}

export async function deleteLedgerEntry(params: {
  tenantId: string;
  businessId: string;
  entryId: string;
}): Promise<{ metrics: DashboardMetricsData } | null> {
  const stored = await readStored(params.tenantId, params.businessId);
  const index = stored.entries.findIndex((entry) => entry.id === params.entryId);
  if (index === -1) return null;

  const existing = stored.entries[index];
  applyEntryDelta(stored.metrics, existing, -1);
  stored.entries.splice(index, 1);
  await writeStored(params.tenantId, params.businessId, stored);
  return { metrics: stored.metrics };
}

export function buildSalesReport(entries: LedgerEntry[]): {
  totalSales: number;
  totalPurchases: number;
  entryCount: number;
  summary: string;
} {
  const sales = entries.filter((entry) => entry.type === "sale");
  const purchases = entries.filter(
    (entry) => entry.type === "purchase" || entry.type === "inventory",
  );
  const totalSales = sales.reduce((sum, entry) => sum + entry.amount, 0);
  const totalPurchases = purchases.reduce((sum, entry) => sum + entry.amount, 0);

  return {
    totalSales,
    totalPurchases,
    entryCount: entries.length,
    summary: `Sales ${formatInr(totalSales)}, purchases ${formatInr(totalPurchases)} across ${entries.length} entries.`,
  };
}
