import type { StructuredTransaction } from "./types";

const TRANSACTION_TYPES = new Set([
  "purchase",
  "sale",
  "expense",
  "payment",
  "inventory",
]);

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

export function isActionableTransaction(
  transaction: StructuredTransaction | undefined,
): transaction is StructuredTransaction {
  if (!transaction) return false;
  if (!TRANSACTION_TYPES.has(transaction.type)) return false;
  return transaction.confidence >= 0.5;
}
