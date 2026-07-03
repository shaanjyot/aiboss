import { NextRequest, NextResponse } from "next/server";
import { transactionInputSchema } from "@aiboss/shared";
import { parseTransaction } from "@aiboss/mastra-agents";
import { getAiGateway } from "@/lib/ai/gateway";
import { requireUserWithBusiness } from "@/lib/auth/require-user";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = transactionInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { businessId, channel, content, language } = parsed.data;

    const auth = await requireUserWithBusiness(request, businessId);
    if ("error" in auth) {
      return auth.error;
    }

    const gateway = getAiGateway();

    const transaction = await parseTransaction(gateway, content, {
      tenantId: auth.access.tenant_id,
      businessId,
      language,
      channel,
    });

    return NextResponse.json({
      success: true,
      transaction,
      actions: transaction.requiresConfirmation
        ? ["confirm", "edit", "cancel"]
        : ["auto_apply"],
    });
  } catch (error) {
    console.error("Transaction API error:", error);
    return NextResponse.json({ error: "Failed to parse transaction" }, { status: 500 });
  }
}
