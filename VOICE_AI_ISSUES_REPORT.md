# AI BOSS — Voice AI Issues Report

**Date:** 2026-06-14  
**Scope:** Mobile voice UX, REST voice pipeline, Pipecat/Daily integration gap, auth, realtime data  
**Reference:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

---

## Executive Summary

AI BOSS targets a **realtime bidirectional voice stack** (Daily WebRTC → Pipecat → Sarvam streaming STT/TTS → Mastra → OpenRouter). The **implemented mobile path** is still **push-to-talk REST**: record → upload → transcribe → chat → download MP3 → play.

Voice *can* work in development when env vars and networking are correct, but latency, barge-in, conversational fillers, and live inventory updates are **not implemented**. The home mic is often **disabled during dashboard refresh**, which users perceive as “not clickable.”

---

## Target vs Actual Architecture

### Target (from ARCHITECTURE.md)

```
Mobile Mic → Daily Room → Pipecat Agent → Sarvam STT (stream)
  → Mastra Agents → OpenRouter → Sarvam TTS (stream) → Daily → Mobile Speaker
```

Target latency: **&lt; 1.5s**. No file upload/download for primary voice.

### Actual (today)

```mermaid
sequenceDiagram
  participant User
  participant Mobile as Expo Mobile
  participant API as Next.js /api/v1
  participant Sarvam as Sarvam REST
  participant Mastra as Mastra Agents
  participant OR as OpenRouter

  User->>Mobile: Press mic, speak, stop
  Mobile->>Mobile: expo-audio record to .m4a
  Mobile->>API: POST /voice/transcribe (multipart)
  API->>Sarvam: POST /speech-to-text
  Sarvam-->>API: transcript
  API-->>Mobile: { text }
  Mobile->>API: POST /chat
  API->>Mastra: parseTransaction + generateText
  Mastra->>OR: LLM
  OR-->>Mobile: assistant text
  Mobile->>API: POST /voice/speak
  API->>Sarvam: streaming TTS
  Mobile->>Mobile: buffer full MP3 to cache, play
```

**Pipecat and Daily WebRTC are wired on the server** (`/voice/session`) but **never used by the mobile app**.

---

## Issue Matrix

| ID | Severity | Area | Symptom | Root cause | Status |
|----|----------|------|---------|------------|--------|
| V-01 | **Critical** | Architecture | No realtime conversation | Mobile uses REST hooks only; no Daily client | Open |
| V-02 | **Critical** | Pipecat | Agent pipeline inactive on device | `PIPEKAT_API_KEY` / `PIPEKAT_AGENT_NAME` often unset; mobile never calls `/voice/session` | Open |
| V-03 | **High** | UX | Home mic not clickable | `disabled={busy}` includes `isRefreshing` from LLM dashboard fetch on every tab focus | Open |
| V-04 | **High** | Networking | Transcribe/chat fails on device | `EXPO_PUBLIC_API_URL` defaults to `localhost`; no `apps/mobile/.env` in repo | Open |
| V-05 | **High** | TTS | Speak fails silently | `useVoiceSpeak` only `console.warn`s errors; no UI feedback | Open |
| V-06 | **Medium** | Sarvam | TTS 400 Bad Request | `SARVAM_TTS_SPEAKER=Priya` must be lowercase (`priya`) | Mitigated in code via `.toLowerCase()` |
| V-07 | **Medium** | Env | Web 503 on transcribe | Root `.env` not loaded until `next.config.ts` custom loader; dev server must restart | Mitigated |
| V-08 | **Medium** | Performance | Slow home screen | `fetchDashboard` hits OpenRouter on **every** `useFocusEffect` | Open |
| V-09 | **Medium** | React | Unstable focus effect | `useFocusEffect` depends on whole `voice` object (new reference each render) | Open |
| V-10 | **High** | Auth | No user isolation | Business profile in AsyncStorage; API routes unauthenticated | Open |
| V-11 | **High** | Data | No live inventory/reports | Inventory screen is placeholder; no Supabase Realtime subscriptions | Open |
| V-12 | **Medium** | Mastra | Limited agents | Only `transactionAgent` and `cfoAgent` registered | Open |
| V-13 | **Low** | Naming | Pipekat vs Pipecat | Code/env use `PIPEKAT_*`; docs say Pipecat — same product, inconsistent spelling | Doc debt |

---

## Detailed Findings

### 1. REST push-to-talk instead of WebRTC

**Files:**

- `apps/mobile/hooks/useVoiceInput.ts` — `expo-audio` recorder, returns file URI
- `apps/mobile/lib/api/client.ts` — `transcribeAudio`, `streamSpeech`, `sendChatMessage`
- `apps/mobile/hooks/useVoiceSpeak.ts` — downloads entire response to cache file before play

**Impact:** Round-trip latency is multi-second (record stop → upload → STT → LLM → full TTS download → play). No streaming playback, no barge-in, no partial transcripts.

**Acceptance gap:** User prompt requires eliminating upload/download MP3 path for primary voice.

---

### 2. Pipecat session exists but is unused

**Server:** `apps/web/src/app/api/v1/voice/session/route.ts`

- Creates Pipecat Cloud session when `PIPEKAT_API_KEY` + `PIPEKAT_AGENT_NAME` set
- Falls back to raw Daily room creation
- Returns `roomUrl`, `token`, pipeline metadata

**Client:** No `createVoiceSession` or Daily SDK usage in `apps/mobile/lib/api/client.ts`.

**Helper:** `apps/web/src/lib/voice/pipekat.ts` — `POST .../public/{agent}/start` with `createDailyRoom: true`.

---

### 3. Home mic disabled during dashboard refresh

```120:120:apps/mobile/app/(tabs)/index.tsx
  const busy = voice.isProcessing || isSending || isRefreshing;
```

```141:143:apps/mobile/app/(tabs)/index.tsx
            <Pressable
              onPress={() => void voice.toggleRecording(handleVoiceComplete)}
              disabled={busy}
```

`loadScreenData` sets `isRefreshing` true on every tab focus and calls `fetchDashboard` (LLM-backed). Mic is disabled for the entire fetch.

**Fix (quick win):** `busy` should be `voice.isProcessing || isSending` only; dashboard refresh should not block voice.

---

### 4. Mobile API URL and permissions

- Default API base: `http://localhost:3000/api/v1` (`apps/mobile/lib/api/client.ts`)
- Physical devices and Android emulator cannot reach host `localhost` without tunnel/LAN IP
- `apps/mobile/.env.example` exists; **`apps/mobile/.env` is not committed** (expected) but must be created locally

**iOS/Android permissions:** Configured in `app.json` for `expo-audio`; permission flow in `useVoiceInput.ts` is correct.

---

### 5. Sarvam integration (REST only)

**File:** `packages/ai-gateway/src/providers/sarvam.ts`

- STT: `saaras:v3`, multipart upload, `mode=transcribe`
- TTS: `bulbul:v3`, HTTP streaming response proxied by `/voice/speak`
- Speaker normalized to lowercase in constructor

**Gap:** No WebSocket streaming STT/TTS in mobile or Pipecat agent repo (belongs in Pipecat pipeline config, not current REST routes).

---

### 6. Chat and Mastra

**File:** `apps/web/src/app/api/v1/chat/route.ts`

- No auth middleware
- `tenantId` passed as empty string to `parseTransaction`
- Transactions are parsed but **not persisted** to Supabase in this route

**Agents registered:** `packages/mastra-agents/src/mastra/index.ts` — `transactionAgent`, `cfoAgent` only.

---

### 7. Authentication and data isolation

| Layer | Current state |
|-------|----------------|
| Mobile identity | AsyncStorage business profile (`lib/storage.ts`) |
| Web Supabase | `apps/web/src/lib/supabase/server.ts` exists for SSR cookies |
| Mobile Supabase | Not integrated |
| API authorization | None on `/api/v1/*` |
| RLS schema | Defined in `supabase/migrations/20250614000001_initial_schema.sql` with `tenant_id`, `business_id`, `auth.users` |

**Risk:** Any client can POST to chat/voice with arbitrary `businessId`.

---

### 8. Inventory, reports, realtime

- `apps/mobile/app/(tabs)/inventory.tsx` — placeholder text only
- `apps/mobile/app/(tabs)/reports.tsx` — static placeholder
- No Supabase Realtime channel subscriptions in mobile
- No agent event stream to UI

---

### 9. Dashboard anti-pattern

**File:** `apps/web/src/app/api/v1/dashboard/route.ts` — generates metrics/insight via LLM.

Called on every home tab focus without TTL/stale-while-revalidate on client. Blocks mic (V-03) and adds cost/latency.

---

## What Works Today (verified in dev)

When configured correctly:

1. **STT:** `POST /api/v1/voice/transcribe` with m4a → Sarvam → transcript JSON
2. **Chat:** `POST /api/v1/chat` → Mastra transaction parse + OpenRouter reply
3. **TTS:** `POST /api/v1/voice/speak` → streaming MP3 (client buffers fully)
4. **Permissions:** Mic permission prompt and settings deep link

---

## Recommended Fix Order

### Immediate (hours)

1. Remove `isRefreshing` from mic `disabled` state
2. Stabilize `useFocusEffect` dependencies (`voice.refreshPermission` only)
3. Create `apps/mobile/.env` with LAN IP or tunnel URL
4. Surface TTS/STT errors in UI (not only `console.warn`)
5. Dashboard: cache with TTL; background refresh without blocking UI

### Phase 1 — Realtime voice (weeks)

1. Configure Pipecat Cloud agent (Sarvam STT/TTS, Mastra tools, fillers, barge-in)
2. Add Daily React Native SDK; `POST /voice/session` on voice screen mount
3. Replace push-to-talk primary flow with room join + event timeline UI
4. Deprecate REST transcribe/speak for conversational mode (keep as fallback)

### Phase 2 — Auth & data (parallel)

1. Supabase Auth on mobile (secure storage, refresh)
2. API JWT validation middleware
3. Persist transactions/inventory via service role on server
4. Supabase Realtime for inventory/reports

### Phase 3 — Product modules

1. Inventory data grid, reports module, profile/settings, theme system
2. Expand Mastra agent registry per domain

---

## Related Documentation

| Document | Purpose |
|----------|---------|
| [VOICE_AI_REFACTOR_PLAN.md](VOICE_AI_REFACTOR_PLAN.md) | Phased delivery plan |
| [VOICE_AI_IMPLEMENTATION_GUIDE.md](VOICE_AI_IMPLEMENTATION_GUIDE.md) | Step-by-step implementation |
| [VOICE_AI_TEST_PLAN.md](VOICE_AI_TEST_PLAN.md) | Verification procedures |
| [AUTHENTICATION_AND_PROFILE_FLOW.md](AUTHENTICATION_AND_PROFILE_FLOW.md) | Supabase auth design |
| [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md) | Env vars and local dev |

---

## Acceptance Criteria Tracking

| Criterion | Met? |
|-----------|------|
| Voice fully realtime | ❌ |
| No record-upload-download primary path | ❌ |
| Pipecat actively used on mobile | ❌ |
| Daily WebRTC on mobile | ❌ |
| Sarvam streaming STT/TTS in pipeline | ❌ (REST only) |
| Barge-in | ❌ |
| Realtime inventory updates | ❌ |
| Realtime reports | ❌ |
| Supabase authentication | ❌ |
| Profile management | ❌ |
| Dark/light mode | ❌ |
| Documentation updated | ✅ (this report) |
