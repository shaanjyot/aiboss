#!/usr/bin/env node
/**
 * Seeds default dev auth users plus a demo tenant/business.
 * Safe to re-run — skips existing users and membership rows.
 *
 * Usage (from repo root):
 *   node scripts/seed-dev-users.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

export const DEV_USERS = {
  admin: {
    email: "admin@aiboss.dev",
    password: "Admin123!",
    firstName: "Admin",
    lastName: "User",
    appMetadata: { platform_role: "admin" },
    roleName: "owner",
    roleDisplayName: "Owner",
  },
  mobile: {
    email: "mobile@aiboss.dev",
    password: "Mobile123!",
    firstName: "Mobile",
    lastName: "User",
    appMetadata: { platform_role: "mobile" },
    roleName: "manager",
    roleDisplayName: "Manager",
  },
};

const DEMO_TENANT = {
  name: "AI BOSS Demo",
  slug: "aiboss-demo",
};

const DEMO_BUSINESS = {
  name: "Demo Hardware Store",
  phone: "9876543210",
  businessType: "hardware",
  language: "en",
};

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;

  const content = fs.readFileSync(filePath, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function getSupabaseConfig() {
  loadEnvFile(path.join(repoRoot, ".env"));
  loadEnvFile(path.join(repoRoot, "apps/web/.env"));
  loadEnvFile(path.join(repoRoot, "apps/web/.env.local"));

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env / apps/web/.env",
    );
  }

  return { url, serviceRoleKey };
}

async function findUserByEmail(adminClient, email) {
  const { data, error } = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (error) {
    throw error;
  }

  return data.users.find((user) => user.email?.toLowerCase() === email.toLowerCase()) ?? null;
}

async function ensureAuthUser(adminClient, spec) {
  const existing = await findUserByEmail(adminClient, spec.email);
  if (existing) {
    console.log(`✓ Auth user exists: ${spec.email} (${existing.id})`);
    return existing;
  }

  const { data, error } = await adminClient.auth.admin.createUser({
    email: spec.email,
    password: spec.password,
    email_confirm: true,
    app_metadata: {
      provider: "email",
      providers: ["email"],
      ...spec.appMetadata,
    },
    user_metadata: {
      first_name: spec.firstName,
      last_name: spec.lastName,
    },
  });

  if (error || !data.user) {
    throw error ?? new Error(`Failed to create user ${spec.email}`);
  }

  console.log(`✓ Created auth user: ${spec.email} (${data.user.id})`);
  return data.user;
}

async function ensureDemoTenant(supabase) {
  const { data: existingTenant, error: tenantLookupError } = await supabase
    .from("tenants")
    .select("id, name, slug")
    .eq("slug", DEMO_TENANT.slug)
    .maybeSingle();

  if (tenantLookupError) {
    throw tenantLookupError;
  }

  if (existingTenant) {
    console.log(`✓ Demo tenant exists: ${existingTenant.slug}`);
    return existingTenant;
  }

  const { data: tenant, error } = await supabase
    .from("tenants")
    .insert(DEMO_TENANT)
    .select("id, name, slug")
    .single();

  if (error || !tenant) {
    throw error ?? new Error("Failed to create demo tenant");
  }

  console.log(`✓ Created demo tenant: ${tenant.slug}`);
  return tenant;
}

async function ensureDemoBusiness(supabase, tenantId) {
  const { data: existingBusiness, error: businessLookupError } = await supabase
    .from("businesses")
    .select("id, name, tenant_id")
    .eq("tenant_id", tenantId)
    .eq("name", DEMO_BUSINESS.name)
    .maybeSingle();

  if (businessLookupError) {
    throw businessLookupError;
  }

  if (existingBusiness) {
    console.log(`✓ Demo business exists: ${existingBusiness.name}`);
    return existingBusiness;
  }

  const { data: business, error } = await supabase
    .from("businesses")
    .insert({
      tenant_id: tenantId,
      name: DEMO_BUSINESS.name,
      phone: DEMO_BUSINESS.phone,
      business_type: DEMO_BUSINESS.businessType,
      language: DEMO_BUSINESS.language,
    })
    .select("id, name, tenant_id")
    .single();

  if (error || !business) {
    throw error ?? new Error("Failed to create demo business");
  }

  console.log(`✓ Created demo business: ${business.name}`);
  return business;
}

async function ensureRole(supabase, tenantId, roleName, displayName) {
  const { data: existingRole, error: roleLookupError } = await supabase
    .from("roles")
    .select("id, name, display_name")
    .eq("tenant_id", tenantId)
    .eq("name", roleName)
    .maybeSingle();

  if (roleLookupError) {
    throw roleLookupError;
  }

  if (existingRole) {
    return existingRole;
  }

  const { data: role, error } = await supabase
    .from("roles")
    .insert({
      tenant_id: tenantId,
      name: roleName,
      display_name: displayName,
    })
    .select("id, name, display_name")
    .single();

  if (error || !role) {
    throw error ?? new Error(`Failed to create role ${roleName}`);
  }

  console.log(`✓ Created role: ${displayName}`);
  return role;
}

async function ensureMembership(supabase, { tenantId, businessId, userId, roleId }) {
  const { data: existingMember, error: memberLookupError } = await supabase
    .from("business_members")
    .select("id")
    .eq("business_id", businessId)
    .eq("user_id", userId)
    .maybeSingle();

  if (memberLookupError) {
    throw memberLookupError;
  }

  if (existingMember) {
    return existingMember;
  }

  const { error } = await supabase.from("business_members").insert({
    tenant_id: tenantId,
    business_id: businessId,
    user_id: userId,
    role_id: roleId,
  });

  if (error) {
    throw error;
  }

  console.log(`✓ Linked user ${userId} to demo business`);
}

async function ensureProfile(supabase, user, spec) {
  const { error } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      first_name: spec.firstName,
      last_name: spec.lastName,
      phone: DEMO_BUSINESS.phone,
      onboarded: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  if (error) {
    throw error;
  }
}

async function ensureStarterSubscription(supabase, tenantId) {
  const { data: existingSubscription, error: subscriptionLookupError } = await supabase
    .from("subscriptions")
    .select("id")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (subscriptionLookupError) {
    throw subscriptionLookupError;
  }

  if (existingSubscription) {
    return;
  }

  const { data: plan, error: planError } = await supabase
    .from("plans")
    .select("id")
    .eq("name", "starter")
    .single();

  if (planError || !plan) {
    throw planError ?? new Error("Starter plan not found — run migrations first");
  }

  const periodEnd = new Date();
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  const { error } = await supabase.from("subscriptions").insert({
    tenant_id: tenantId,
    plan_id: plan.id,
    status: "active",
    current_period_end: periodEnd.toISOString(),
  });

  if (error) {
    throw error;
  }

  console.log("✓ Created starter subscription for demo tenant");
}

async function verifyPasswordLogin(url, anonKey, email, password) {
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Login verification failed for ${email}: ${response.status} ${body}`);
  }

  console.log(`✓ Verified password login: ${email}`);
}

async function main() {
  const { url, serviceRoleKey } = getSupabaseConfig();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const supabase = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`Seeding dev users on ${url}`);

  const adminUser = await ensureAuthUser(supabase, DEV_USERS.admin);
  const mobileUser = await ensureAuthUser(supabase, DEV_USERS.mobile);

  const tenant = await ensureDemoTenant(supabase);
  const business = await ensureDemoBusiness(supabase, tenant.id);

  const ownerRole = await ensureRole(
    supabase,
    tenant.id,
    DEV_USERS.admin.roleName,
    DEV_USERS.admin.roleDisplayName,
  );
  const managerRole = await ensureRole(
    supabase,
    tenant.id,
    DEV_USERS.mobile.roleName,
    DEV_USERS.mobile.roleDisplayName,
  );

  await ensureMembership(supabase, {
    tenantId: tenant.id,
    businessId: business.id,
    userId: adminUser.id,
    roleId: ownerRole.id,
  });
  await ensureMembership(supabase, {
    tenantId: tenant.id,
    businessId: business.id,
    userId: mobileUser.id,
    roleId: managerRole.id,
  });

  await ensureProfile(supabase, adminUser, DEV_USERS.admin);
  await ensureProfile(supabase, mobileUser, DEV_USERS.mobile);
  await ensureStarterSubscription(supabase, tenant.id);

  if (anonKey) {
    await verifyPasswordLogin(url, anonKey, DEV_USERS.admin.email, DEV_USERS.admin.password);
    await verifyPasswordLogin(url, anonKey, DEV_USERS.mobile.email, DEV_USERS.mobile.password);
  } else {
    console.log("Skipped login verification — NEXT_PUBLIC_SUPABASE_ANON_KEY not set");
  }

  console.log("\nDefault dev credentials:");
  console.log(`  Admin (web):  ${DEV_USERS.admin.email} / ${DEV_USERS.admin.password}`);
  console.log(`  Mobile (app): ${DEV_USERS.mobile.email} / ${DEV_USERS.mobile.password}`);
}

main().catch((error) => {
  console.error("Seed failed:", error.message ?? error);
  process.exit(1);
});
