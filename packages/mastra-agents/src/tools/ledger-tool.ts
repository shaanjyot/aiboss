import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import {
  applyStructuredTransaction,
  getLedgerEntries,
  metricsToLabels,
} from "../ledger/metrics-store";
import { readAgentContext } from "./context";

const recordLedgerEntryInput = z.object({
  type: z.enum(["purchase", "sale", "expense", "payment", "inventory"]),
  description: z.string(),
  amount: z.number().nonnegative(),
  data: z.record(z.unknown()).optional(),
});

export const recordLedgerEntryTool = createTool({
  id: "record_ledger_entry",
  description:
    "Record a business transaction to the ledger and update Cash, Receivables, Payables, or Stock.",
  inputSchema: recordLedgerEntryInput,
  execute: async ({ context, runtimeContext }) => {
    const ctx = readAgentContext(runtimeContext);
    const input = context as z.infer<typeof recordLedgerEntryInput>;

    const applied = await applyStructuredTransaction({
      tenantId: ctx.tenantId,
      businessId: ctx.businessId,
      transaction: {
        type: input.type,
        confidence: 0.95,
        requiresConfirmation: false,
        data: {
          ...(input.data ?? {}),
          totalAmount: input.amount,
        },
      },
      description: input.description,
    });

    return {
      entry: applied.entry,
      metrics: metricsToLabels(applied.metrics),
    };
  },
});

const listLedgerEntriesInput = z.object({
  limit: z.number().int().positive().max(50).default(20),
});

export const listLedgerEntriesTool = createTool({
  id: "list_ledger_entries",
  description: "List recent ledger entries for the business.",
  inputSchema: listLedgerEntriesInput,
  execute: async ({ context, runtimeContext }) => {
    const ctx = readAgentContext(runtimeContext);
    const input = context as z.infer<typeof listLedgerEntriesInput>;
    const entries = await getLedgerEntries(ctx.tenantId, ctx.businessId);
    return { entries: entries.slice(0, input.limit) };
  },
});
