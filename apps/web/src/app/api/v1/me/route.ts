import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getUserBusinesses, requireUser } from "@/lib/auth/require-user";

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if ("error" in auth) {
    return auth.error;
  }

  const supabase = createServiceClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, last_name, phone, avatar_url, onboarded")
    .eq("id", auth.user.id)
    .maybeSingle();

  const memberships = await getUserBusinesses(auth.user.id);
  const businesses = memberships
    .map((row) => {
      const business = row.businesses as
        | {
            id: string;
            name: string;
            phone: string | null;
            gst_number: string | null;
            business_type: string;
            language: string;
          }
        | {
            id: string;
            name: string;
            phone: string | null;
            gst_number: string | null;
            business_type: string;
            language: string;
          }[]
        | null;

      const resolved = Array.isArray(business) ? business[0] : business;
      if (!resolved) return null;

      return {
        id: resolved.id,
        tenantId: row.tenant_id,
        name: resolved.name,
        phone: resolved.phone,
        gstNumber: resolved.gst_number,
        businessType: resolved.business_type,
        language: resolved.language,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return NextResponse.json({
    user: {
      id: auth.user.id,
      email: auth.user.email,
    },
    profile: profile ?? {
      first_name: null,
      last_name: null,
      phone: null,
      avatar_url: null,
      onboarded: false,
    },
    businesses,
  });
}
