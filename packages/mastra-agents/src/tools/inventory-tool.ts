import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import {
  applyStructuredTransaction,
  getDashboardMetrics,
  metricsToLabels,
} from "../ledger/metrics-store";
import { readAgentContext } from "./context";

const updateInventoryInput = z.object({
  itemName: z.string(),
  quantity: z.number().positive(),
  unitPrice: z.number().nonnegative(),
  vendorName: z.string().optional(),
});

export const updateInventoryTool = createTool({
  id: "update_inventory",
  description:
    "Add or adjust inventory stock from a purchase or stock-in entry.",
  inputSchema: updateInventoryInput,
  execute: async ({ context, runtimeContext }) => {
    const ctx = readAgentContext(runtimeContext);
    const input = context as z.infer<typeof updateInventoryInput>;
    const amount = input.quantity * input.unitPrice;
    const description = `Inventory: ${input.quantity} ${input.itemName}${
      input.vendorName ? ` from ${input.vendorName}` : ""
    }`;

    const applied = await applyStructuredTransaction({
      tenantId: ctx.tenantId,
      businessId: ctx.businessId,
      transaction: {
        type: "inventory",
        confidence: 0.95,
        requiresConfirmation: false,
        data: {
          items: [
            {
              description: input.itemName,
              quantity: input.quantity,
              unit: "piece",
              unitPrice: input.unitPrice,
            },
          ],
          totalAmount: amount,
          vendorName: input.vendorName,
        },
      },
      description,
    });

    const dashboard = await getDashboardMetrics(ctx.tenantId, ctx.businessId);
    return {
      entry: applied.entry,
      stockValue: dashboard.metrics.stock,
      metrics: metricsToLabels(applied.metrics),
    };
  },
});

export const getInventorySnapshotTool = createTool({
  id: "get_inventory_snapshot",
  description: "Get current stock value and dashboard metrics.",
  inputSchema: z.object({}),
  execute: async ({ runtimeContext }) => {
    const ctx = readAgentContext(runtimeContext);
    const dashboard = await getDashboardMetrics(ctx.tenantId, ctx.businessId);
    return {
      metrics: metricsToLabels(dashboard.metrics),
      recentInventoryEntries: dashboard.entries
        .filter((entry) => entry.type === "inventory" || entry.type === "purchase")
        .slice(-10),
    };
  },
});
