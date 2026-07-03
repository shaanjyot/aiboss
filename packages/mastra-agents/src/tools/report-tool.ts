import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import {
  buildSalesReport,
  getDashboardMetrics,
  getLedgerEntries,
  metricsToLabels,
} from "../ledger/metrics-store";
import { readAgentContext } from "./context";

export const generateBusinessReportTool = createTool({
  id: "generate_business_report",
  description:
    "Generate a concise sales and purchases report from recorded ledger entries.",
  inputSchema: z.object({
    period: z.enum(["recent", "month"]).default("recent"),
  }),
  execute: async ({ runtimeContext }) => {
    const ctx = readAgentContext(runtimeContext);
    const [entries, dashboard] = await Promise.all([
      getLedgerEntries(ctx.tenantId, ctx.businessId),
      getDashboardMetrics(ctx.tenantId, ctx.businessId),
    ]);

    const report = buildSalesReport(entries);
    return {
      ...report,
      metrics: metricsToLabels(dashboard.metrics),
    };
  },
});
