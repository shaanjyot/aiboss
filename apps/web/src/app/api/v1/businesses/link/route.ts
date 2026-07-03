import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import {
  ensureUniqueTenantSlug,
  getUserBusinesses,
  requireUser,
} from "@/lib/auth/require-user";

const linkSchema = z.object({
  name: z.string().min(2).max(120),
  phone: z.string().min(10).max(15),
  gst: z.string().max(20).optional(),
  businessType: z
    .enum([
      "retail",
      "dealer",
      "distributor",
      "manufacturer",
      "construction_materials",
      "fmcg",
      "hardware",
      "service",
      "contractor",
      "other",
    ])
    .default("other"),
  language: z.string().default("en"),
});

export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if ("error" in auth) {
    return auth.error;
  }

  const parsed = linkSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const supabase = createServiceClient();
  const existing = await getUserBusinesses(auth.user.id);
  if (existing.length > 0) {
    const first = existing[0];
    const business = Array.isArray(first.businesses)
      ? first.businesses[0]
      : first.businesses;

    return NextResponse.json({
      businessId: first.business_id,
      tenantId: first.tenant_id,
      business: business
        ? {
            id: business.id,
            name: business.name,
            phone: business.phone,
            gstNumber: business.gst_number,
          }
        : null,
      linked: false,
    });
  }

  const { name, phone, gst, businessType, language } = parsed.data;
  const slug = await ensureUniqueTenantSlug(name);

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .insert({ name, slug })
    .select("id")
    .single();

  if (tenantError || !tenant) {
    console.error("Tenant create error:", tenantError);
    return NextResponse.json(
      { error: "Failed to create tenant" },
      { status: 500 },
    );
  }

  const { data: business, error: businessError } = await supabase
    .from("businesses")
    .insert({
      tenant_id: tenant.id,
      name,
      phone,
      gst_number: gst ?? null,
      business_type: businessType,
      language,
      email: auth.user.email ?? null,
    })
    .select("id, name, phone, gst_number")
    .single();

  if (businessError || !business) {
    console.error("Business create error:", businessError);
    return NextResponse.json(
      { error: "Failed to create business" },
      { status: 500 },
    );
  }

  const { data: role, error: roleError } = await supabase
    .from("roles")
    .insert({
      tenant_id: tenant.id,
      name: "owner",
      display_name: "Owner",
    })
    .select("id")
    .single();

  if (roleError || !role) {
    console.error("Role create error:", roleError);
    return NextResponse.json(
      { error: "Failed to create owner role" },
      { status: 500 },
    );
  }

  const { error: memberError } = await supabase.from("business_members").insert({
    tenant_id: tenant.id,
    business_id: business.id,
    user_id: auth.user.id,
    role_id: role.id,
  });

  if (memberError) {
    console.error("Membership create error:", memberError);
    return NextResponse.json(
      { error: "Failed to link business membership" },
      { status: 500 },
    );
  }

  await supabase.from("profiles").upsert({
    id: auth.user.id,
    phone,
    onboarded: true,
    updated_at: new Date().toISOString(),
  });

  return NextResponse.json({
    businessId: business.id,
    tenantId: tenant.id,
    business: {
      id: business.id,
      name: business.name,
      phone: business.phone,
      gstNumber: business.gst_number,
    },
    linked: true,
  });
}
