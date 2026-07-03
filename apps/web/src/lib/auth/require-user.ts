import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/server";

export function extractBearerToken(request: NextRequest): string | null {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) {
    return null;
  }
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

type RequireUserSuccess = { user: User };
type RequireUserFailure = { error: NextResponse };

export async function requireUser(
  request: NextRequest,
): Promise<RequireUserSuccess | RequireUserFailure> {
  const token = extractBearerToken(request);
  if (!token) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { user: data.user };
}

export interface BusinessAccess {
  id: string;
  tenant_id: string;
  business_id: string;
  role_id: string;
}

export async function requireBusinessAccess(
  userId: string,
  businessId: string,
): Promise<BusinessAccess | null> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("business_members")
    .select("id, tenant_id, business_id, role_id")
    .eq("user_id", userId)
    .eq("business_id", businessId)
    .eq("is_active", true)
    .maybeSingle();

  return data;
}

type RequireBusinessSuccess = {
  user: User;
  access: BusinessAccess;
};
type RequireBusinessFailure = { error: NextResponse };

export async function requireUserWithBusiness(
  request: NextRequest,
  businessId: string,
): Promise<RequireBusinessSuccess | RequireBusinessFailure> {
  const auth = await requireUser(request);
  if ("error" in auth) {
    return auth;
  }

  const access = await requireBusinessAccess(auth.user.id, businessId);
  if (!access) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { user: auth.user, access };
}

export async function getUserBusinesses(userId: string) {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("business_members")
    .select(
      `
      business_id,
      tenant_id,
      businesses (
        id,
        name,
        phone,
        gst_number,
        business_type,
        language
      )
    `,
    )
    .eq("user_id", userId)
    .eq("is_active", true);

  return data ?? [];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "business";
}

export async function ensureUniqueTenantSlug(base: string): Promise<string> {
  const supabase = createServiceClient();
  let slug = slugify(base);
  let attempt = 0;

  while (attempt < 5) {
    const candidate = attempt === 0 ? slug : `${slug}-${attempt}`;
    const { data } = await supabase
      .from("tenants")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();

    if (!data) {
      return candidate;
    }
    attempt += 1;
  }

  return `${slug}-${crypto.randomUUID().slice(0, 8)}`;
}
