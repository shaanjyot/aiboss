import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  deleteLedgerEntry,
  getLedgerEntries,
  metricsToLabels,
  updateLedgerEntry,
} from "@/lib/ledger/metrics-store";
import { requireUserWithBusiness } from "@/lib/auth/require-user";

const querySchema = z.object({
  businessId: z.string().uuid(),
});

const updateSchema = z.object({
  businessId: z.string().uuid(),
  entryId: z.string().uuid(),
  description: z.string().min(1).max(500).optional(),
  amount: z.number().positive().optional(),
  type: z.enum(["purchase", "sale", "expense", "payment", "inventory"]).optional(),
});

const deleteSchema = z.object({
  businessId: z.string().uuid(),
  entryId: z.string().uuid(),
});

export async function GET(request: NextRequest) {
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

  const entries = await getLedgerEntries(
    auth.access.tenant_id,
    parsed.data.businessId,
  );

  return NextResponse.json({ entries });
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);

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

    const result = await updateLedgerEntry({
      tenantId: auth.access.tenant_id,
      businessId: parsed.data.businessId,
      entryId: parsed.data.entryId,
      description: parsed.data.description,
      amount: parsed.data.amount,
      type: parsed.data.type,
    });

    if (!result) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    return NextResponse.json({
      entry: result.entry,
      metrics: metricsToLabels(result.metrics),
    });
  } catch (error) {
    console.error("Ledger PATCH error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = deleteSchema.safeParse(body);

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

    const result = await deleteLedgerEntry({
      tenantId: auth.access.tenant_id,
      businessId: parsed.data.businessId,
      entryId: parsed.data.entryId,
    });

    if (!result) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    return NextResponse.json({
      deleted: true,
      metrics: metricsToLabels(result.metrics),
    });
  } catch (error) {
    console.error("Ledger DELETE error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
