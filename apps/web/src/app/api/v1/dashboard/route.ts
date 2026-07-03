import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAiGateway } from "@/lib/ai/gateway";
import {
  getDashboardMetrics,
  metricsToLabels,
} from "@/lib/ledger/metrics-store";
import { requireUserWithBusiness } from "@/lib/auth/require-user";

const querySchema = z.object({
  businessId: z.string().uuid(),
  businessName: z.string().optional(),
  language: z.string().default("en"),
});

export async function GET(request: NextRequest) {
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = querySchema.safeParse(params);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const auth = await requireUserWithBusiness(request, parsed.data.businessId);
    if ("error" in auth) {
      return auth.error;
    }

    const { businessName, language } = parsed.data;
    const stored = await getDashboardMetrics(
      auth.access.tenant_id,
      parsed.data.businessId,
    );

    const hasRecordedData =
      stored.entries.length > 0 ||
      stored.metrics.cash !== 0 ||
      stored.metrics.receivables !== 0 ||
      stored.metrics.payables !== 0 ||
      stored.metrics.stock !== 0;

    if (hasRecordedData) {
      return NextResponse.json({
        metrics: metricsToLabels(stored.metrics),
        insight: {
          title: "Books snapshot",
          body: `${stored.entries.length} recent entries recorded. Keep talking to AI BOSS to update Cash, Receivables, Payables, and Stock.`,
        },
        source: "books" as const,
      });
    }

    const gateway = getAiGateway();
    const response = await gateway.generateTextWithFallback({
      messages: [
        {
          role: "system",
          content:
            "You are AI BOSS CFO assistant for Indian SMBs. Return JSON only with keys: metrics (array of {label, value} for Cash, Receivables, Payables, Stock using INR shorthand like ₹4.2L or — if unknown), insight ({title, body} with one actionable tip). If no real books data exists, use — for metrics and encourage first entry in insight. Keep insight under 2 sentences in body.",
        },
        {
          role: "user",
          content: `Business: ${businessName ?? "Unknown"}. Language preference: ${language}. Generate dashboard snapshot for mobile home screen.`,
        },
      ],
      responseFormat: "json",
    });

    let payload: {
      metrics?: Array<{ label: string; value: string }>;
      insight?: { title: string; body: string };
    };

    try {
      payload = JSON.parse(response.text) as typeof payload;
    } catch {
      payload = {
        metrics: metricsToLabels(stored.metrics),
        insight: {
          title: "Start with your first entry",
          body: response.text.slice(0, 200),
        },
      };
    }

    return NextResponse.json({
      metrics: payload.metrics ?? metricsToLabels(stored.metrics),
      insight: payload.insight ?? {
        title: "Welcome to AI BOSS",
        body: "Tell us about a purchase or sale to populate your dashboard.",
      },
      source: "api" as const,
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json(
      {
        metrics: metricsToLabels({
          cash: 0,
          receivables: 0,
          payables: 0,
          stock: 0,
        }),
        insight: {
          title: "Ready when you are",
          body: "Record a purchase, sale, or expense by voice or text.",
        },
        source: "empty" as const,
      },
      { status: 200 },
    );
  }
}
