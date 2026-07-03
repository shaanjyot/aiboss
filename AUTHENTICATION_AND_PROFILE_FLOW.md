# AI BOSS — Authentication & Profile Flow

Design for Supabase Authentication, session management, profile module, and user-based data isolation.

**Principles:** Service role server-only · RLS for row access · JWT on API · Secure storage on mobile

---

## 1. Architecture overview

```mermaid
sequenceDiagram
  participant App as Mobile App
  participant Secure as Expo SecureStore
  participant SB as Supabase Auth
  participant API as Next.js API
  participant DB as Postgres + RLS

  App->>SB: signInWithPassword / signUp
  SB-->>App: access_token + refresh_token
  App->>Secure: persist session
  App->>API: Authorization Bearer access_token
  API->>SB: getUser(jwt)
  API->>DB: query as user or service role + membership check
  DB-->>API: rows allowed by RLS
  API-->>App: JSON response
```

**Rule:** Mobile never receives `SUPABASE_SERVICE_ROLE_KEY`. Privileged writes (agent tools, bulk imports) run on the server after JWT validation.

---

## 2. Identity model

### Supabase Auth

- `auth.users` — canonical user id (`auth.uid()`)
- Email + password (required for v1)
- Optional: magic link, OAuth (future)

### Application profile

Extend schema (migration needed if not present):

```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name TEXT,
  last_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Business linkage

Existing tables (`supabase/migrations/20250614000001_initial_schema.sql`):

- `businesses` — `tenant_id`, business metadata
- `business_members` — `user_id` → `auth.users`, `business_id`, `role_id`

Every inventory/transaction row includes:

- `tenant_id`
- `business_id`
- Optional `created_by` → `auth.users(id)`

### Authorization chain

```
JWT → auth.uid() → business_members → business_id + role → RLS policies
```

Do **not** trust client-supplied `businessId` without membership check.

---

## 3. Login methods

| Method | Mobile | Web admin (future) |
|--------|--------|-------------------|
| Email + password | ✅ | ✅ |
| Password reset | ✅ `resetPasswordForEmail` | ✅ |
| Session refresh | ✅ auto via supabase-js | ✅ SSR cookies |
| Remember me | ✅ persist session in SecureStore | ✅ cookie |
| Logout | ✅ `signOut` + clear storage | ✅ |
| Logout everywhere | Optional `signOut({ scope: 'global' })` | Optional |

---

## 4. Mobile implementation

### 4.1 Dependencies

```bash
pnpm --filter mobile add @supabase/supabase-js expo-secure-store react-native-url-polyfill
```

### 4.2 Supabase client

File: `apps/mobile/lib/supabase.ts`

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- Auth storage: `expo-secure-store`
- `autoRefreshToken: true`
- `persistSession: true`

### 4.3 Auth context

File: `apps/mobile/contexts/AuthContext.tsx`

State:

- `session`, `user`, `loading`
- `signIn(email, password)`, `signUp`, `signOut`, `resetPassword`

On auth state change (`onAuthStateChange`):

- Update context
- Navigate: unauthenticated → `(auth)/login`, authenticated → `(tabs)`

### 4.4 Navigation structure

```
app/
  (auth)/
    login.tsx
    signup.tsx
    forgot-password.tsx
  (tabs)/          # protected
  (onboarding)/    # post-signup business setup
```

Root `app/_layout.tsx`:

- While `loading`, splash
- If no session → auth group
- If session && !onboarded → onboarding
- Else → tabs

### 4.5 API client integration

File: `apps/mobile/lib/api/client.ts`

```typescript
async function authHeaders(): Promise<HeadersInit> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Merge into fetch calls
headers: { "Content-Type": "application/json", ...(await authHeaders()) }
```

### 4.6 Migrate local AsyncStorage business

On first login after legacy onboard:

1. Read `StoredBusiness` from AsyncStorage
2. If user has no `business_members` row:
   - Server API `POST /api/v1/businesses/link` creates tenant/business/membership
   - Or client creates via RPC with RLS-safe function
3. Clear duplicate local-only ids; use Supabase `businesses.id`

---

## 5. Backend implementation

### 5.1 Validate JWT on API routes

File: `apps/web/src/lib/auth/require-user.ts`

```typescript
export async function requireUser(request: NextRequest) {
  const token = extractBearer(request);
  if (!token) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const supabase = createServiceClient(); // or anon + auth header
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  return { user };
}
```

Apply to: `/chat`, `/voice/session`, `/dashboard`, `/transactions/*`, agent routes.

### 5.2 Resolve business access

```typescript
export async function requireBusinessAccess(userId: string, businessId: string) {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("business_members")
    .select("id, role_id, tenant_id")
    .eq("user_id", userId)
    .eq("business_id", businessId)
    .single();

  if (!data) return null;
  return data;
}
```

### 5.3 Service role usage

Use `createServiceClient()` only when:

- Mastra agent persists transaction after tool call
- Admin/report aggregation bypassing user JWT (still filter by `business_id` from validated context)
- Webhooks (WhatsApp)

Never expose service client to mobile.

### 5.4 SSR (web admin)

Existing: `apps/web/src/lib/supabase/server.ts` with cookie-based `createClient()` for future admin UI.

---

## 6. Session management

### Auto login

- Session in SecureStore → `getSession()` on app launch
- If valid, skip login screen

### Token refresh

- supabase-js refreshes automatically before expiry
- Handle `TOKEN_REFRESHED` in `onAuthStateChange`
- On `SIGNED_OUT`, clear API caches

### Session expiry

- If refresh fails → redirect to login with message "Session expired"
- Optional: sensitive actions re-prompt password

### Remember me

Default on for mobile (persist session). Checkbox on login can set `persistSession: false` for shared devices.

### Logout everywhere

`supabase.auth.signOut({ scope: 'global' })` — document in settings with confirmation.

---

## 7. Profile module

### Screen: Profile (`app/(tabs)/profile.tsx` or stack)

| Field | Source |
|-------|--------|
| First Name | `profiles.first_name` |
| Last Name | `profiles.last_name` |
| Business Name | `businesses.name` |
| Phone | `profiles.phone` or `businesses.phone` |
| Email | `auth.users.email` (read-only) |
| GST Number | `businesses.gst_number` |
| Business Type | `businesses.business_type` |
| Address | `businesses.address` |
| City / State / Country | `businesses.settings` JSON or columns |
| Profile Photo | Storage bucket `avatars` → `profiles.avatar_url` |

### Actions

- **Update profile** — `supabase.from('profiles').update(...)` + business update where owner
- **Change password** — `supabase.auth.updateUser({ password })`
- **Logout** — auth context `signOut()`
- **Delete account** (optional) — Edge function: delete user, anonymize data per policy

### Photo upload

1. Pick image (expo-image-picker)
2. Upload to `supabase.storage.from('avatars').upload(`${userId}/avatar.jpg`)`
3. Update `profiles.avatar_url` with public URL
4. RLS: user can only write own path

---

## 8. RLS policies (checklist)

Enable RLS on all public tables. Example patterns:

```sql
-- profiles: user reads/writes own row
CREATE POLICY profiles_select ON profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY profiles_update ON profiles FOR UPDATE
  USING (id = auth.uid());

-- inventory_items: members of business
CREATE POLICY inventory_select ON inventory_items FOR SELECT
  USING (
    business_id IN (
      SELECT business_id FROM business_members WHERE user_id = auth.uid()
    )
  );
```

**Security checklist:**

- [ ] No policies on `user_metadata`
- [ ] UPDATE policies paired with SELECT policies
- [ ] Views use `security_invoker = true` (Postgres 15+)
- [ ] Storage policies for avatars (insert + select + update for upsert)

Run `supabase db advisors` or MCP `get_advisors` after migration.

---

## 9. Password reset flow

```mermaid
sequenceDiagram
  participant User
  participant App
  participant SB as Supabase Auth
  participant Email

  User->>App: Tap Forgot password
  App->>SB: resetPasswordForEmail(email, redirectTo)
  SB->>Email: Reset link
  User->>App: Deep link opens app / web
  App->>SB: updateUser({ password })
```

Mobile deep link: configure `scheme` in `app.json` and Supabase redirect URLs.

---

## 10. Onboarding after auth

1. Sign up / login
2. If no `business_members` → `(onboarding)/business-setup`
3. Create business (server assigns `tenant_id`, links user as `owner`)
4. Language, business type (existing screens)
5. Set `onboarded` flag in profile or `business_settings`
6. Navigate to Home

Replace client-generated UUID in AsyncStorage with server-issued `businesses.id`.

---

## 11. Settings integration

Settings → Profile shortcut, Logout, theme (separate doc).

Voice session must include:

```json
{
  "userId": "<auth.uid()>",
  "businessId": "<validated>",
  "accessToken": "<jwt for agent callbacks>"
}
```

Agent callbacks to Next.js API reuse same JWT or short-lived service token.

---

## 12. Testing reference

See [VOICE_AI_TEST_PLAN.md](VOICE_AI_TEST_PLAN.md) section 5 (Authentication) and section 6 (Profile).

---

## 13. Implementation order

1. Supabase client + auth screens on mobile
2. `requireUser` middleware on web API
3. `business_members` check on all `businessId` params
4. Profile table migration + RLS
5. Profile UI + avatar storage
6. Migrate AsyncStorage business to Supabase on login
7. Wire JWT into voice session + agent tools

---

## Related documents

- [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md)
- [VOICE_AI_IMPLEMENTATION_GUIDE.md](VOICE_AI_IMPLEMENTATION_GUIDE.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
