# AI BOSS — Voice AI Implementation Guide

Step-by-step technical guide for engineers implementing the realtime voice refactor. Complements [VOICE_AI_REFACTOR_PLAN.md](VOICE_AI_REFACTOR_PLAN.md).

---

## 1. Repository map (voice-relevant)

| Path | Role |
|------|------|
| `apps/mobile/hooks/useVoiceInput.ts` | Push-to-talk recording (to replace for realtime) |
| `apps/mobile/hooks/useVoiceSpeak.ts` | REST TTS playback (buffered MP3) |
| `apps/mobile/hooks/useAibossChat.ts` | Chat + optional speak |
| `apps/mobile/lib/api/client.ts` | Mobile HTTP client |
| `apps/web/src/app/api/v1/voice/session/route.ts` | Daily + Pipecat session creation |
| `apps/web/src/app/api/v1/voice/transcribe/route.ts` | REST STT |
| `apps/web/src/app/api/v1/voice/speak/route.ts` | REST TTS stream proxy |
| `apps/web/src/lib/voice/pipekat.ts` | Pipecat Cloud start API |
| `packages/ai-gateway/src/providers/sarvam.ts` | Sarvam REST STT/TTS |
| `packages/mastra-agents/` | Agent definitions |
| `supabase/migrations/` | Schema + RLS |

---

## 2. Phase 0 — Quick fixes (implement first)

### 2.1 Unblock home mic

**Problem:** `busy` includes dashboard refresh.

```typescript
// apps/mobile/app/(tabs)/index.tsx
const busy = voice.isProcessing || isSending; // remove isRefreshing
```

### 2.2 Stabilize focus effect

```typescript
const { refreshPermission } = useVoiceInput();
// ...
useFocusEffect(
  useCallback(() => {
    void refreshPermission();
    void loadScreenData();
  }, [loadScreenData, refreshPermission]),
);
```

### 2.3 Dashboard stale-while-revalidate

```typescript
const DASHBOARD_TTL_MS = 5 * 60 * 1000;

async function loadScreenData() {
  const cached = await getDashboardSnapshot();
  if (cached) setDashboard(cached);

  const stale =
    !cached?.updatedAt ||
    Date.now() - new Date(cached.updatedAt).getTime() > DASHBOARD_TTL_MS;

  if (!stale) return;

  setIsRefreshing(true);
  try {
    // fetch remote, save snapshot
  } finally {
    setIsRefreshing(false);
  }
}
```

Do **not** tie `isRefreshing` to mic `disabled`.

### 2.4 Surface TTS errors

```typescript
// useVoiceSpeak.ts — accept onError callback or throw to caller
catch (error) {
  const message = error instanceof Error ? error.message : "Speech playback failed";
  throw new Error(message);
}
```

Callers show `Alert` or inline status.

---

## 3. Phase 1 — Realtime voice

### 3.1 Environment

Complete [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md). Minimum for realtime:

```bash
DAILY_API_KEY=
PIPEKAT_API_KEY=
PIPEKAT_AGENT_NAME=aiboss-voice-agent
SARVAM_API_KEY=
OPENROUTER_API_KEY=
```

Mobile:

```bash
EXPO_PUBLIC_API_URL=http://<LAN-IP>:3000/api/v1
EXPO_PUBLIC_DAILY_DOMAIN=your-subdomain.daily.co
```

### 3.2 Pipecat Cloud agent

1. Create agent in [Pipecat Cloud](https://docs.pipecat.ai/) dashboard.
2. Pipeline processors (conceptual order):

   ```
   DailyTransportInput
   → SarvamSTTService (streaming, saaras:v3)
   → UserContextAggregator
   → OpenAILLMService (or custom HTTP to your Mastra bridge)
   → Function calling → Mastra tools API
   → SarvamTTSService (bulbul:v3)
   → DailyTransportOutput
   ```

3. Enable **interruptions** / VAD for barge-in.
4. System prompt includes filler behavior:

   > When calling tools or waiting &gt; 500ms, speak a brief filler: "One moment…", "Let me check that…", etc.

5. Pass session metadata from start body:

   ```json
   {
     "language": "hi",
     "businessId": "uuid",
     "userId": "uuid",
     "accessToken": "jwt"
   }
   ```

### 3.3 Harden session route

Add auth middleware before room creation:

```typescript
// apps/web/src/lib/auth/validate-request.ts
import { createClient } from "@/lib/supabase/server";

export async function requireUser(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace(/^Bearer\s+/i, "");
  if (!token) return null;

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  return user;
}
```

Update `POST /voice/session`:

- Return 401 if no user
- Resolve `businessId` from `business_members` (not client-only trust)
- Include `userId` in Pipecat start body

### 3.4 Mobile: add session client

```typescript
// apps/mobile/lib/api/client.ts
export interface VoiceSessionResponse {
  sessionId: string;
  roomUrl: string;
  token?: string;
  pipeline: Record<string, unknown>;
}

export async function createVoiceSession(params: {
  businessId: string;
  language: string;
  accessToken: string;
}): Promise<VoiceSessionResponse> {
  const response = await fetch(`${API_BASE}/voice/session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.accessToken}`,
    },
    body: JSON.stringify({
      businessId: params.businessId,
      language: params.language,
    }),
  });
  return parseJson(response);
}
```

### 3.5 Mobile: `useRealtimeVoice` hook (skeleton)

```typescript
import Daily from "@daily-co/react-native-daily-js";
import { useCallback, useRef, useState } from "react";
import { createVoiceSession } from "@/lib/api/client";

export type VoiceAgentEvent =
  | { type: "speech_detected" }
  | { type: "transcription_started" }
  | { type: "transcription_completed"; text: string }
  | { type: "agent_processing" }
  | { type: "inventory_creating" }
  | { type: "inventory_created"; itemId: string }
  | { type: "report_updated" }
  | { type: "tts_started" }
  | { type: "tts_completed" };

export function useRealtimeVoice() {
  const callRef = useRef<ReturnType<typeof Daily.createCallObject> | null>(null);
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState<VoiceAgentEvent[]>([]);

  const connect = useCallback(async (params: {
    businessId: string;
    language: string;
    accessToken: string;
  }) => {
    const session = await createVoiceSession(params);
    const call = Daily.createCallObject({ audioSource: true, videoSource: false });
    callRef.current = call;

    call.on("app-message", (ev) => {
      if (ev?.data?.type) {
        setEvents((prev) => [...prev, ev.data as VoiceAgentEvent]);
      }
    });

    await call.join({ url: session.roomUrl, token: session.token });
    setConnected(true);
  }, []);

  const disconnect = useCallback(async () => {
    await callRef.current?.leave();
    callRef.current?.destroy();
    callRef.current = null;
    setConnected(false);
  }, []);

  return { connect, disconnect, connected, events };
}
```

Pipecat agent must emit `app-message` events with the types above (via Daily data channel).

### 3.6 Barge-in

**Server (Pipecat):** Configure interruption strategy — when user speech detected during TTS, cancel current TTS task and resume STT.

**Mobile:** On `speech_detected` while local fallback player active, call `useVoiceSpeak().stop()`.

### 3.7 Chat timeline UI

Extend chat message model:

```typescript
type TimelineEntry =
  | { kind: "user_transcript"; text: string }
  | { kind: "agent_thinking" }
  | { kind: "agent_status"; text: string }
  | { kind: "db_action"; action: string; entity: string }
  | { kind: "agent_reply"; text: string };
```

Map events:

| Event | UI |
|-------|-----|
| `transcription_completed` | User bubble |
| `agent_processing` | "Thinking…" |
| `inventory_creating` | "Creating purchase entry…" |
| `inventory_created` | "Inventory updated." |
| `tts_started` | Optional speaking indicator |

Component: `apps/mobile/components/VoiceTimeline.tsx`

### 3.8 Mastra bridge for Pipecat

Option A — **HTTP tool endpoint** (recommended initially):

```
POST /api/v1/agents/run
Authorization: Bearer <user jwt>
{ "message": "...", "businessId": "...", "tools": ["purchase.create"] }
```

Option B — Pipecat calls OpenRouter directly with JSON schema tools that proxy to your API.

Implement tools with Zod schemas; publish events after DB writes:

```typescript
await publishAgentEvent(businessId, {
  type: "inventory_created",
  itemId: row.id,
});
```

Use Supabase Realtime broadcast or Redis pub/sub consumed by SSE route.

### 3.9 Agent event stream API

```typescript
// GET /api/v1/voice/events?businessId=...&sessionId=...
// SSE stream of VoiceAgentEvent JSON lines
```

Mobile subscribes during voice session for timeline + inventory screen updates.

---

## 4. Phase 2 — Authentication

See [AUTHENTICATION_AND_PROFILE_FLOW.md](AUTHENTICATION_AND_PROFILE_FLOW.md).

### Mobile Supabase client

```typescript
// apps/mobile/lib/supabase.ts
import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

const storage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { storage, autoRefreshToken: true, persistSession: true } },
);
```

### API client auth header

```typescript
const session = await supabase.auth.getSession();
const token = session.data.session?.access_token;
headers: { Authorization: token ? `Bearer ${token}` : "" }
```

---

## 5. Phase 3 — Persist transactions from voice

### 5.1 Extend chat/agent route

After `parseTransaction` confidence ≥ threshold:

```typescript
const supabase = createServiceClient();
const { data, error } = await supabase.from("transactions").insert({
  tenant_id: tenantId,
  business_id: businessId,
  // ...parsed fields
}).select().single();
```

Use RLS-bypassing service role **only on server** after JWT proves membership.

### 5.2 Inventory tool example

```typescript
// packages/mastra-agents/src/tools/inventory.ts
export const createInventoryItemTool = {
  name: "inventory.create",
  description: "Create or update inventory item",
  parameters: z.object({
    name: z.string(),
    quantity: z.number(),
    unit: z.string().optional(),
    purchaseRate: z.number().optional(),
  }),
  execute: async (input, context) => {
    // call database package or HTTP to web API
    return { itemId: "...", quantity: input.quantity };
  },
};
```

### 5.3 Realtime subscription (mobile)

```typescript
useEffect(() => {
  const channel = supabase
    .channel(`inventory:${businessId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "inventory_items", filter: `business_id=eq.${businessId}` },
      (payload) => queryClient.invalidateQueries(["inventory", businessId]),
    )
    .subscribe();

  return () => { void supabase.removeChannel(channel); };
}, [businessId]);
```

---

## 6. Phase 4 — Inventory grid

Replace placeholder in `apps/mobile/app/(tabs)/inventory.tsx`:

- Use `@tanstack/react-query` + `FlatList`
- Columns as defined in refactor plan
- Server-side pagination: `range(from, to)` on Supabase query
- Search: `ilike` on `name` / `sku` with `pg_trgm` index (already in migration)

---

## 7. Phase 5 — Theme

```typescript
// apps/mobile/contexts/ThemeContext.tsx
type ThemeMode = "light" | "dark" | "system";

// Persist THEME_MODE in AsyncStorage
// NativeWind: useColorScheme + manual override via vars()
```

Apply to all tab screens and auth stack.

---

## 8. Voice settings

Store in `business_settings` or user preferences:

```json
{
  "voice": {
    "speaker": "priya",
    "speed": 1.0,
    "pitch": 1.0,
    "language": "hi",
    "fillersEnabled": true,
    "bargeInEnabled": true,
    "showRealtimeEvents": true
  }
}
```

Pass to `/voice/session` → Pipecat agent config.

---

## 9. Feature flags

```typescript
// packages/shared/src/constants.ts
export const VOICE_MODE = process.env.EXPO_PUBLIC_VOICE_MODE ?? "rest"; // rest | realtime
```

Home screen: if `realtime`, show "Start conversation" instead of push-to-talk mic.

---

## 10. Deprecation checklist

When realtime is default:

- [ ] Mark `transcribeAudio` / `streamSpeech` as fallback only
- [ ] Remove full-file MP3 cache path from hot path
- [ ] Update `docs/API.md` with session + events endpoints
- [ ] Remove LLM dashboard on focus (replace with SQL aggregates)

---

## 11. Debugging

| Symptom | Check |
|---------|--------|
| 503 voice session | `DAILY_API_KEY`, `PIPEKAT_*` in web env |
| Pipecat start fails | Agent name exact match; API key scope |
| No audio in room | Daily token; `start_audio_off: false` |
| STT empty | Sarvam key; language code `hi-IN` |
| Mobile network error | `EXPO_PUBLIC_API_URL` LAN IP; CORS in `next.config.ts` |
| TTS 400 | Speaker lowercase |

---

## 12. Security reminders

- Never add `SUPABASE_SERVICE_ROLE_KEY` to `EXPO_PUBLIC_*`
- Do not authorize via `user_metadata` in RLS — use `app_metadata` / membership tables
- Validate `businessId` against `business_members` for every mutation
- Rate-limit `/voice/session` per user

---

## Related docs

- [VOICE_AI_ISSUES_REPORT.md](VOICE_AI_ISSUES_REPORT.md)
- [VOICE_AI_REFACTOR_PLAN.md](VOICE_AI_REFACTOR_PLAN.md)
- [VOICE_AI_TEST_PLAN.md](VOICE_AI_TEST_PLAN.md)
- [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md)
