# AI BOSS — Voice AI Test Plan

Verification procedures for voice refactor, authentication, realtime data, and UX modules.

**Related:** [VOICE_AI_ISSUES_REPORT.md](VOICE_AI_ISSUES_REPORT.md) · [VOICE_AI_IMPLEMENTATION_GUIDE.md](VOICE_AI_IMPLEMENTATION_GUIDE.md)

---

## 1. Test environments

| Environment | Mobile API URL | Voice mode | Supabase |
|-------------|----------------|------------|----------|
| Local iOS Simulator | `http://localhost:3000/api/v1` | `rest` then `realtime` | Local or staging project |
| Android Emulator | `http://10.0.2.2:3000/api/v1` | same | same |
| Physical device | `http://<LAN-IP>:3000/api/v1` | same | staging |
| Staging | `https://api.staging.aiboss.app/api/v1` | `realtime` | staging |

Record Node version (≥ 22.13 recommended), Expo SDK, and commit SHA in test run notes.

---

## 2. Preconditions

- [ ] `pnpm dev` running (`apps/web` on port 3000)
- [ ] Root or `apps/web/.env.local` has valid `SARVAM_API_KEY`, `OPENROUTER_API_KEY`
- [ ] For realtime: `DAILY_API_KEY`, `PIPEKAT_API_KEY`, `PIPEKAT_AGENT_NAME`
- [ ] `apps/mobile/.env` created from example
- [ ] Microphone permission granted on device
- [ ] For auth tests: Supabase project with email auth enabled

---

## 3. Phase 0 — REST voice & quick fixes

### TC-0.1 Home mic not blocked by dashboard

| Step | Action | Expected |
|------|--------|----------|
| 1 | Open Home tab | Dashboard may show loading on insight |
| 2 | Immediately tap mic | Mic responds (recording starts or permission prompt) |
| 3 | Wait for dashboard to finish | Mic still usable |

**Fail if:** Mic disabled while insight shows loading spinner.

### TC-0.2 Push-to-talk transcribe

| Step | Action | Expected |
|------|--------|----------|
| 1 | Tap mic, speak "Add twenty bags cement", stop | Status "Transcribing…" |
| 2 | Wait | Transcript appears in input or auto-sends |
| 3 | Check network | `POST /voice/transcribe` → 200, `text` non-empty |

### TC-0.3 Chat + TTS reply

| Step | Action | Expected |
|------|--------|----------|
| 1 | Send message via voice or text | `POST /chat` → 200 |
| 2 | Listen | Agent speaks reply (if TTS configured) |
| 3 | On TTS failure | User-visible error (not silent) |

### TC-0.4 API URL from device

| Step | Action | Expected |
|------|--------|----------|
| 1 | Set `EXPO_PUBLIC_API_URL` to correct host | App reaches API |
| 2 | Send chat | No "Could not reach AI BOSS" alert |

### TC-0.5 Sarvam speaker casing

| Step | Action | Expected |
|------|--------|----------|
| 1 | `POST /voice/speak` with Hindi text | 200, `audio/mpeg` body |
| 2 | Env `SARVAM_TTS_SPEAKER=priya` | No 400 from Sarvam |

---

## 4. Phase 1 — Realtime voice

### TC-1.1 Voice session creation

```bash
curl -s -X POST http://localhost:3000/api/v1/voice/session \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <jwt>" \
  -d '{"businessId":"<uuid>","language":"hi"}' | jq
```

| Assert | |
|--------|--|
| Status | 200 (401 without auth after Phase 2) |
| Body | `roomUrl`, `sessionId`, `pipeline.transport` = `daily-webrtc` |
| Pipecat | `pipeline.pipekat` = true when configured |

### TC-1.2 Join Daily room (mobile)

| Step | Action | Expected |
|------|--------|----------|
| 1 | Tap "Start voice conversation" | Session created |
| 2 | App joins room | `connected` = true |
| 3 | Speak | Agent responds with audio &lt; 2s perceived (staging) |

### TC-1.3 No file upload in realtime mode

| Step | Action | Expected |
|------|--------|----------|
| 1 | Use realtime mode | No `POST /voice/transcribe` during conversation |
| 2 | Inspect device cache | No new `aiboss-speak-*.mp3` files per turn |

### TC-1.4 Barge-in

| Step | Action | Expected |
|------|--------|----------|
| 1 | Agent speaking long reply | Audio playing |
| 2 | User speaks over agent | TTS stops within ~300ms |
| 3 | User completes utterance | Agent processes new input |

### TC-1.5 Conversational fillers

| Step | Action | Expected |
|------|--------|----------|
| 1 | Ask operation requiring DB tool | Hear filler ("One moment…") before result |
| 2 | Timeline UI | Shows processing status entries |

### TC-1.6 Agent event stream

| Event | UI shows |
|-------|----------|
| `transcription_completed` | User transcript bubble |
| `agent_processing` | Thinking indicator |
| `inventory_creating` | Status message |
| `inventory_created` | Success status |
| `tts_started` / `tts_completed` | Speaking indicator on/off |

### TC-1.7 Reconnect

| Step | Action | Expected |
|------|--------|----------|
| 1 | Background app 30s, return | Rejoin or prompt to reconnect |
| 2 | Kill network briefly | Graceful error + retry |

### TC-1.8 REST fallback

| Step | Action | Expected |
|------|--------|----------|
| 1 | Set `EXPO_PUBLIC_VOICE_MODE=rest` | Push-to-talk works as today |
| 2 | Set `realtime` without Pipecat keys | Clear error message |

---

## 5. Authentication

### TC-A.1 Sign up

| Step | Expected |
|------|----------|
| Register email + password | Confirmation email (if enabled) or immediate session |
| Profile row / membership | Created or prompted onboarding |

### TC-A.2 Login

| Step | Expected |
|------|----------|
| Valid credentials | Navigate to main app |
| Invalid password | Error message, no session |

### TC-A.3 Session restore

| Step | Expected |
|------|----------|
| Kill app, reopen | Auto login (secure storage) |
| Expired refresh token | Login screen |

### TC-A.4 Password reset

| Step | Expected |
|------|----------|
| Request reset | Email sent |
| Set new password | Login with new password works |

### TC-A.5 Logout

| Step | Expected |
|------|----------|
| Logout from settings | Session cleared; API 401 |
| Logout everywhere (if implemented) | Other device sessions invalidated |

### TC-A.6 API authorization

| Step | Expected |
|------|----------|
| `POST /chat` without Bearer | 401 |
| JWT for user A + business B (not member) | 403 |

---

## 6. Profile module

### TC-P.1 View profile

Fields visible: first name, last name, business name, phone, email, GST, business type, address, city, state, country, photo.

### TC-P.2 Update profile

| Step | Expected |
|------|----------|
| Edit fields, save | Supabase `profiles` / `businesses` updated |
| Reopen screen | Values persisted |

### TC-P.3 Change password

Requires current password (or re-auth); new password works on next login.

### TC-P.4 Delete account (optional)

User data handling per policy; session ended.

---

## 7. Inventory

### TC-I.1 Create via voice

| Step | Expected |
|------|----------|
| Say "Add 20 bags cement from ABC Traders" | Transcript → purchase created |
| Inventory grid | New/updated row without manual refresh |
| Chat timeline | DB action + confirmation messages |

### TC-I.2 Grid features

| Feature | Expected |
|---------|----------|
| Search by name/SKU | Filtered results |
| Sort by quantity | Order correct |
| Pagination | Next page loads |
| Filter low stock | Only matching rows |

### TC-I.3 CRUD

Create, update quantity, delete (if supported) — all scoped to `business_id`.

### TC-I.4 Data isolation

User A cannot see User B inventory (different business).

---

## 8. Reports

### TC-R.1 Auto refresh

| Step | Expected |
|------|----------|
| Open Sales Report | Initial data loads |
| Create sale via voice on another tab/device | Report updates within 2s |

### TC-R.2 Report types

Verify each loads without error:

- Inventory Summary
- Purchase Report
- Sales Report
- Profit Report
- Expense Report
- Cash Flow
- Stock Movement
- Vendor Report
- Customer Report
- Low Stock Report

### TC-R.3 Calculations

Spot-check profit = sales − COGS − expenses for known seed data.

---

## 9. Realtime multi-device

### TC-M.1 Same user, two devices

| Step | Expected |
|------|----------|
| Login same account on phone + simulator | Both see same business |
| Create inventory on device A | Device B updates live |

---

## 10. Dashboard

### TC-D.1 No LLM on every focus

| Step | Expected |
|------|----------|
| Switch tabs rapidly | No OpenRouter call per focus (within TTL) |
| Stale cache | Background refresh only |

### TC-D.2 Voice not blocked

See TC-0.1.

---

## 11. Theme & settings

### TC-T.1 Theme persistence

| Mode | Expected |
|------|----------|
| Light | Light surfaces on all tabs |
| Dark | Dark surfaces |
| System | Follows OS; persists choice |

### TC-T.2 Voice settings

Changes to speaker, speed, language reflected in next voice session.

---

## 12. Regression — API smoke (CI-friendly)

```bash
# From repo root with web running
pnpm --filter web exec vitest run  # when tests exist

# Manual curl smoke
curl -sf http://localhost:3000/api/v1/docs > /dev/null && echo "docs ok"
```

---

## 13. Acceptance criteria checklist

Copy into release ticket:

### Voice
- [ ] Fully realtime (no upload/download primary path)
- [ ] Pipecat active
- [ ] Daily WebRTC active
- [ ] Sarvam streaming STT/TTS in pipeline
- [ ] Barge-in works
- [ ] Fillers audible when processing
- [ ] Event stream visible in UI

### Data
- [ ] Realtime inventory updates
- [ ] Realtime reports
- [ ] User/business data isolation

### Auth & profile
- [ ] Email login/logout
- [ ] Session restore + refresh
- [ ] Password reset
- [ ] Profile update
- [ ] Change password

### UX
- [ ] Dark + light mode
- [ ] Settings screen
- [ ] Inventory grid
- [ ] Dashboard does not block voice

### Docs
- [ ] All root MD files updated
- [ ] `.env.example` files complete

---

## 14. Defect reporting template

```markdown
**ID:** TC-x.x
**Environment:** iOS Simulator / Android / Staging
**Build:** commit SHA
**Steps:** ...
**Expected:** ...
**Actual:** ...
**Logs:** Metro / Next.js / Pipecat dashboard
**Severity:** Blocker / High / Medium / Low
```

---

## 15. Test data

Seed script (future): `supabase/seed.sql` with tenant, business, sample inventory, transactions for report validation.

Until seed exists, create data via voice commands and verify in Supabase Table Editor.
