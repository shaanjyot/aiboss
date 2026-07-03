# AI BOSS — Voice AI Refactor Plan

**Objective:** Replace REST push-to-talk with a realtime conversational platform aligned to [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), while shipping auth, profile, inventory visibility, reports, and theme support.

**Status:** Planning — implementation not started for realtime path  
**Last updated:** 2026-06-14

---

## Guiding Principles

1. **Server holds secrets** — `SUPABASE_SERVICE_ROLE_KEY`, `PIPEKAT_API_KEY`, `OPENROUTER_API_KEY`, `SARVAM_API_KEY` never ship to mobile.
2. **RLS is authorization** — Postgres policies enforce `tenant_id` / `business_id`; API validates JWT then uses user-scoped or service clients appropriately.
3. **Voice must not block on dashboard LLM** — caching, TTL, background refresh.
4. **Incremental delivery** — REST voice remains as fallback until Daily session is stable.
5. **Observable conversations** — agent event stream drives chat timeline UI.

---

## Phase Overview

| Phase | Focus | Duration (est.) | Outcome |
|-------|--------|-----------------|---------|
| **0** | Stabilize current REST voice + docs | 2–3 days | Mic usable; env documented; quick UX fixes |
| **1** | Realtime voice (Daily + Pipecat) | 2–3 weeks | Bidirectional audio, barge-in, fillers |
| **2** | Supabase Auth + profile | 1–2 weeks | Login, session, profile CRUD |
| **3** | Data persistence + Realtime | 2 weeks | Inventory/transactions in DB; live UI |
| **4** | Reports + inventory grid | 1–2 weeks | Searchable grid; auto-refresh reports |
| **5** | Settings, theme, polish | 1 week | Dark/light, voice settings, notifications |

Phases 2–3 can overlap with Phase 1 after auth middleware exists.

---

## Phase 0 — Stabilize & Quick Wins

### Goals

- Home mic always tappable (except during active record/send)
- Mobile reaches API from emulator/device
- Error surfaces visible to users
- Dashboard does not block voice

### Tasks

| Task | Owner | Files |
|------|-------|-------|
| Remove `isRefreshing` from mic `busy` | Mobile | `apps/mobile/app/(tabs)/index.tsx` |
| Fix `useFocusEffect` deps | Mobile | `apps/mobile/app/(tabs)/index.tsx` |
| Add dashboard TTL cache (e.g. 5 min SWR) | Mobile | `apps/mobile/lib/storage.ts`, `index.tsx` |
| TTS error toast/inline message | Mobile | `hooks/useVoiceSpeak.ts` |
| Document env setup | Docs | `ENVIRONMENT_SETUP.md` |
| Lowercase `SARVAM_TTS_SPEAKER` in root `.env` | DevOps | `.env` |

### Exit criteria

- Mic works on home while dashboard loads in background
- Transcribe + speak succeed from iOS simulator / Android emulator with documented API URL

---

## Phase 1 — Realtime Voice

### Target flow

```
Mobile → POST /voice/session (auth) → { roomUrl, token, sessionId }
Mobile → Daily.join(roomUrl, token)
Pipecat Agent (cloud) ↔ Sarvam WS STT/TTS ↔ Mastra tools ↔ OpenRouter
Mobile ← Daily audio out + data channel / SSE for agent events
```

### 1.1 Pipecat Cloud agent

Deploy or configure agent with:

- **Transport:** Daily WebRTC
- **STT:** Sarvam streaming (`saaras:v3`)
- **LLM routing:** HTTP to Next.js Mastra bridge or embedded tools
- **TTS:** Sarvam streaming (`bulbul:v3`, speaker configurable)
- **Behaviors:** processing fillers, barge-in (interrupt TTS on VAD)
- **Context:** `businessId`, `userId`, `language` from session start body

**Env:** `PIPEKAT_API_KEY`, `PIPEKAT_AGENT_NAME`, `PIPEKAT_BASE_URL`

### 1.2 Backend session API hardening

| Task | File |
|------|------|
| Require JWT on `POST /voice/session` | New middleware `apps/web/src/lib/auth/api.ts` |
| Pass `userId`, `tenantId`, `businessId` to Pipecat body | `voice/session/route.ts` |
| Room cleanup / expiry webhook (optional) | New route or cron |
| Agent event relay (SSE or WS) | `apps/web/src/app/api/v1/voice/events/route.ts` |

### 1.3 Mobile Daily integration

| Task | Detail |
|------|--------|
| Add `@daily-co/react-native-daily-js` (or Expo-compatible Daily build) | Native config in `app.json` |
| Hook `useRealtimeVoice` | join, leave, mute, audio level |
| Voice screen / mode on Home + Chat | Toggle “Live voice” vs push-to-talk fallback |
| Event timeline component | Maps agent events to chat bubbles |

### 1.4 Conversational UX

| Feature | Implementation |
|---------|----------------|
| Fillers | Pipecat agent prompts + optional TTS clips before tool calls |
| Barge-in | Pipecat VAD → cancel TTS frame; mobile stops local playback |
| Transcript stream | `transcription_started` / `transcription_completed` events |
| Processing status | `agent_processing`, `inventory_creating`, etc. |

### 1.5 Deprecate REST primary path

- Keep `/voice/transcribe` and `/voice/speak` behind feature flag `VOICE_MODE=rest|realtime`
- Default new builds to `realtime`

### Exit criteria

- User speaks and hears response without manual stop/upload
- User can interrupt agent mid-sentence
- Latency perceived &lt; 2s for short utterances in staging
- No MP3 file written to device cache for primary flow

---

## Phase 2 — Authentication & Profile

See [AUTHENTICATION_AND_PROFILE_FLOW.md](AUTHENTICATION_AND_PROFILE_FLOW.md).

### Summary

| Component | Work |
|-----------|------|
| Mobile | `@supabase/supabase-js` + `expo-secure-store` for session |
| Screens | Login, signup, forgot password, profile edit |
| API | Bearer JWT validation; map `auth.uid()` → `business_members` |
| Migration | Link existing AsyncStorage business to Supabase business on first login |

### Exit criteria

- Email/password login works
- Token refresh on app resume
- Logout clears secure storage
- API returns 401 without valid JWT

---

## Phase 3 — Data Persistence & Realtime

### Database

Schema exists in `supabase/migrations/20250614000001_initial_schema.sql`:

- `businesses`, `business_members`, `inventory_items`, `transactions`, etc.
- RLS policies (verify enabled on all public tables)

### Backend

| Task | Detail |
|------|--------|
| Mastra tools | `createPurchase`, `createSale`, `upsertInventoryItem`, etc. |
| Service client writes | Server actions with `createServiceClient()` |
| Audit log | Insert on each mutation |

### Mobile Realtime

```typescript
supabase.channel(`business:${businessId}`)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory_items' }, handler)
  .subscribe()
```

Apply to: inventory list, dashboard metrics (aggregated), reports screens.

### Exit criteria

- Voice-created purchase appears in inventory without refresh
- Second device logged in as same user sees update within 2s

---

## Phase 4 — Inventory Grid & Reports

### Inventory grid (`apps/mobile/app/(tabs)/inventory.tsx`)

Columns: Item Name, SKU, Quantity, Purchase Rate, Selling Rate, Vendor, Last Updated, Created By, Status

Features: search, sort, pagination, filters (low stock, category)

Data source: Supabase query with RLS + Realtime

### Reports module

Reports: Inventory Summary, Purchase, Sales, Profit, Expense, Cash Flow, Stock Movement, Vendor, Customer, Low Stock

Implementation options:

1. **Materialized views** + Realtime on source tables (invalidate on change)
2. **Edge function** aggregations cached in Redis with TTL

Auto-refresh via Realtime triggers, not polling.

### Exit criteria

- Grid loads paginated data for authenticated business
- Reports update when underlying transaction inserted

---

## Phase 5 — Settings & Theme

### Settings screen (`apps/mobile/app/(tabs)/more.tsx` → settings stack)

Sections:

- **Voice:** speaker, speed, pitch, language, fillers, barge-in, event debug
- **Theme:** light / dark / system (persist AsyncStorage + NativeWind `colorScheme`)
- **Notifications:** placeholder toggles
- **Profile:** link to profile module
- **Logout**

### Dashboard refactor

- Remove LLM call on every focus
- Static metrics from DB aggregates; optional daily insight job (BullMQ)

### Exit criteria

- Theme persists across restarts
- Voice settings passed to `/voice/session` and Pipecat agent config

---

## Mastra Agent Expansion

| Agent | Tools | Events published |
|-------|-------|------------------|
| Inventory | list, create, adjust stock | `inventory_created`, `inventory_updated` |
| Purchase | create purchase, link vendor | `inventory_creating`, `inventory_created` |
| Sales | create sale, update receivables | `report_updated` |
| Expense | record expense | `report_updated` |
| Customer | CRUD customer | — |
| Vendor | CRUD vendor | — |
| Reporting | query summaries | `report_updated` |

Register in `packages/mastra-agents/src/mastra/index.ts`; orchestrator routes intent.

---

## Risk Register

| Risk | Mitigation |
|------|------------|
| Daily RN SDK + Expo compatibility | Spike early; dev client build |
| Pipecat agent latency | Regional deployment; warm sessions |
| Sarvam WS rate limits | Retry + fallback message |
| Auth migration loses local data | One-time link flow on login |
| RLS misconfiguration | `supabase db advisors` + integration tests |

---

## Milestones & Dependencies

```mermaid
gantt
  title Voice Refactor Milestones
  dateFormat YYYY-MM-DD
  section Phase0
  Quick wins           :p0, 2026-06-14, 3d
  section Phase1
  Pipecat agent        :p1a, after p0, 10d
  Daily mobile         :p1b, after p0, 10d
  Event UI             :p1c, after p1b, 5d
  section Phase2
  Supabase auth        :p2, after p0, 10d
  section Phase3
  DB tools + Realtime  :p3, after p2, 14d
  section Phase4
  Grid + Reports       :p4, after p3, 10d
  section Phase5
  Theme + Settings     :p5, after p2, 7d
```

---

## Success Metrics

| Metric | Target |
|--------|--------|
| Voice round-trip (realtime) | p95 &lt; 2s |
| Barge-in stop latency | &lt; 300ms |
| Inventory UI update after voice create | &lt; 2s |
| Dashboard focus blocking voice | 0ms (never blocks) |
| API routes without auth | 0 (except health/webhook) |

---

## Document Index

- [VOICE_AI_ISSUES_REPORT.md](VOICE_AI_ISSUES_REPORT.md) — current gaps
- [VOICE_AI_IMPLEMENTATION_GUIDE.md](VOICE_AI_IMPLEMENTATION_GUIDE.md) — technical how-to
- [VOICE_AI_TEST_PLAN.md](VOICE_AI_TEST_PLAN.md) — QA procedures
- [AUTHENTICATION_AND_PROFILE_FLOW.md](AUTHENTICATION_AND_PROFILE_FLOW.md)
- [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md)
