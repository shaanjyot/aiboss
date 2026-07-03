import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/require-user";

const profileSchema = z.object({
  firstName: z.string().min(1).max(80).optional(),
  lastName: z.string().min(1).max(80).optional(),
  phone: z.string().min(10).max(15).optional(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireUser(request);
  if ("error" in auth) {
    return auth.error;
  }

  const parsed = profileSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updates: Record<string, string> = {};
  if (parsed.data.firstName !== undefined) {
    updates.first_name = parsed.data.firstName;
  }
  if (parsed.data.lastName !== undefined) {
    updates.last_name = parsed.data.lastName;
  }
  if (parsed.data.phone !== undefined) {
    updates.phone = parsed.data.phone;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("profiles")
    .upsert({
      id: auth.user.id,
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .select("first_name, last_name, phone, avatar_url, onboarded")
    .single();

  if (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }

  return NextResponse.json({ profile: data });
}
