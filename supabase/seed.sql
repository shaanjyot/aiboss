-- Dev seed: default admin + mobile users with passwords.
-- Runs after migrations on `supabase db reset`.
-- Remote/hosted projects: run `pnpm db:seed` instead (Admin API).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE
  admin_id uuid := 'a0000001-0000-4000-8000-000000000001';
  mobile_id uuid := 'a0000001-0000-4000-8000-000000000002';
  tenant_id uuid := 'b0000001-0000-4000-8000-000000000001';
  business_id uuid := 'b0000001-0000-4000-8000-000000000002';
  owner_role_id uuid := 'c0000001-0000-4000-8000-000000000001';
  manager_role_id uuid := 'c0000001-0000-4000-8000-000000000002';
  starter_plan_id uuid;
BEGIN
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmed_at,
    recovery_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token,
    is_sso_user
  ) VALUES
    (
      '00000000-0000-0000-0000-000000000000',
      admin_id,
      'authenticated',
      'authenticated',
      'admin@aiboss.dev',
      crypt('Admin123!', gen_salt('bf')),
      now(),
      now(),
      now(),
      now(),
      '{"provider":"email","providers":["email"],"platform_role":"admin"}'::jsonb,
      '{"first_name":"Admin","last_name":"User"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      '',
      false
    ),
    (
      '00000000-0000-0000-0000-000000000000',
      mobile_id,
      'authenticated',
      'authenticated',
      'mobile@aiboss.dev',
      crypt('Mobile123!', gen_salt('bf')),
      now(),
      now(),
      now(),
      now(),
      '{"provider":"email","providers":["email"],"platform_role":"mobile"}'::jsonb,
      '{"first_name":"Mobile","last_name":"User"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      '',
      false
    )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO auth.identities (
    id,
    user_id,
    provider_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES
    (
      admin_id,
      admin_id,
      admin_id::text,
      format('{"sub":"%s","email":"admin@aiboss.dev"}', admin_id)::jsonb,
      'email',
      now(),
      now(),
      now()
    ),
    (
      mobile_id,
      mobile_id,
      mobile_id::text,
      format('{"sub":"%s","email":"mobile@aiboss.dev"}', mobile_id)::jsonb,
      'email',
      now(),
      now(),
      now()
    )
  ON CONFLICT (provider_id, provider) DO NOTHING;

  INSERT INTO profiles (id, first_name, last_name, phone, onboarded)
  VALUES
    (admin_id, 'Admin', 'User', '9876543210', true),
    (mobile_id, 'Mobile', 'User', '9876543210', true)
  ON CONFLICT (id) DO UPDATE SET
    first_name = EXCLUDED.first_name,
    last_name = EXCLUDED.last_name,
    phone = EXCLUDED.phone,
    onboarded = EXCLUDED.onboarded,
    updated_at = now();

  INSERT INTO tenants (id, name, slug)
  VALUES (tenant_id, 'AI BOSS Demo', 'aiboss-demo')
  ON CONFLICT (slug) DO NOTHING;

  SELECT id INTO tenant_id FROM tenants WHERE slug = 'aiboss-demo';

  INSERT INTO businesses (
    id,
    tenant_id,
    name,
    phone,
    business_type,
    language,
    email
  ) VALUES (
    business_id,
    tenant_id,
    'Demo Hardware Store',
    '9876543210',
    'hardware',
    'en',
    'admin@aiboss.dev'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO roles (id, tenant_id, name, display_name)
  VALUES
    (owner_role_id, tenant_id, 'owner', 'Owner'),
    (manager_role_id, tenant_id, 'manager', 'Manager')
  ON CONFLICT (tenant_id, name) DO NOTHING;

  SELECT id INTO owner_role_id FROM roles r WHERE r.tenant_id = tenant_id AND r.name = 'owner';
  SELECT id INTO manager_role_id FROM roles r WHERE r.tenant_id = tenant_id AND r.name = 'manager';

  SELECT id INTO business_id FROM businesses b WHERE b.tenant_id = tenant_id AND b.name = 'Demo Hardware Store';

  INSERT INTO business_members (tenant_id, business_id, user_id, role_id)
  VALUES
    (tenant_id, business_id, admin_id, owner_role_id),
    (tenant_id, business_id, mobile_id, manager_role_id)
  ON CONFLICT (business_id, user_id) DO NOTHING;

  SELECT id INTO starter_plan_id FROM plans WHERE name = 'starter' LIMIT 1;

  IF starter_plan_id IS NOT NULL THEN
    INSERT INTO subscriptions (tenant_id, plan_id, status, current_period_end)
    SELECT
      tenant_id,
      starter_plan_id,
      'active',
      now() + interval '30 days'
    WHERE NOT EXISTS (
      SELECT 1 FROM subscriptions WHERE subscriptions.tenant_id = tenant_id
    );
  END IF;
END $$;
