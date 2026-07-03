# AI BOSS — Environment Setup

Complete guide for local development and deployment environment variables.

---

## 1. File layout

| File | Purpose | Committed? |
|------|---------|------------|
| `.env` (repo root) | Shared secrets for monorepo dev; loaded by `apps/web/next.config.ts` | **No** — use `.env.example` as template |
| `apps/web/.env.local` | Next.js overrides (optional if root `.env` used) | No |
| `apps/web/.env.example` | Web template | Yes |
| `apps/mobile/.env` | Expo public vars | No |
| `apps/mobile/.env.example` | Mobile template | Yes |

**Never commit** files containing real API keys.

---

## 2. Quick start (local)

### 2.1 Clone and install

```bash
cd aiboss
pnpm install
```

### 2.2 Root / web environment

```bash
cp .env.example .env
# or
cp apps/web/.env.example apps/web/.env.local
```

Fill required keys (see sections below). Restart dev server after changes:

```bash
pnpm dev
```

Web loads root `.env` via custom loader in `apps/web/next.config.ts`.

### 2.3 Mobile environment

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

Set `EXPO_PUBLIC_API_URL` to a host reachable from your device:

| Target | API URL |
|--------|---------|
| iOS Simulator | `http://localhost:3000/api/v1` |
| Android Emulator | `http://10.0.2.2:3000/api/v1` |
| Physical device | `http://<your-lan-ip>:3000/api/v1` |

Restart Expo after editing `.env`:

```bash
pnpm --filter mobile start --clear
```

### 2.4 Supabase (optional for voice-only REST testing)

```bash
supabase start   # local stack
# or link remote project
supabase link --project-ref <ref>
```

---

## 3. Mobile variables (`apps/mobile/.env`)

```bash
# Backend API (required)
EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1

# Supabase (required for auth phase)
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Daily (required for realtime voice phase)
EXPO_PUBLIC_DAILY_DOMAIN=your-subdomain.daily.co

# Environment label
EXPO_PUBLIC_ENV=development

# Voice mode: rest | realtime (after Phase 1)
EXPO_PUBLIC_VOICE_MODE=rest
```

### Notes

- Only `EXPO_PUBLIC_*` vars are embedded in the app bundle.
- Do **not** put service role or Pipecat keys here.
- `EXPO_PUBLIC_DAILY_DOMAIN` is used for UI/links; room URLs come from session API.

---

## 4. Web / API variables (`apps/web/.env.local` or root `.env`)

### 4.1 Supabase

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_JWT_SECRET=your-jwt-secret-from-supabase-settings
```

| Variable | Exposure | Use |
|----------|----------|-----|
| `NEXT_PUBLIC_SUPABASE_URL` | Browser | Client components |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser | Client auth |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Agent writes, admin |
| `SUPABASE_JWT_SECRET` | **Server only** | Verify custom JWTs if needed |

Get JWT secret: Supabase Dashboard → Settings → API → JWT Secret.

### 4.2 OpenRouter (LLM)

```bash
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
```

### 4.3 Sarvam (voice REST + Pipecat agent)

```bash
SARVAM_API_KEY=your-sarvam-key
SARVAM_STT_MODEL=saaras:v3
SARVAM_TTS_MODEL=bulbul:v3
SARVAM_TTS_SPEAKER=priya
```

**Important:** `SARVAM_TTS_SPEAKER` must be **lowercase** (`priya`, not `Priya`). Code lowercases defensively, but keep env correct.

### 4.4 Daily + Pipecat (realtime voice)

```bash
DAILY_API_KEY=...
DAILY_DOMAIN=your-subdomain.daily.co
PIPEKAT_API_KEY=...
PIPEKAT_AGENT_NAME=aiboss-voice-agent
PIPEKAT_BASE_URL=https://api.pipecat.daily.co/v1
```

| Variable | Purpose |
|----------|---------|
| `DAILY_API_KEY` | Create rooms when Pipecat not used; Pipecat may create rooms via API |
| `DAILY_DOMAIN` | Account subdomain |
| `PIPEKAT_API_KEY` | Pipecat Cloud API bearer token |
| `PIPEKAT_AGENT_NAME` | Deployed agent slug in `startPipekatSession` |

Without `PIPEKAT_*`, `/voice/session` falls back to Daily-only room (no agent audio).

### 4.5 Optional services

```bash
# NVIDIA (embeddings / vision — architecture)
NVIDIA_API_KEY=
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1

# Redis / BullMQ (workers)
REDIS_URL=redis://localhost:6379

# OCR
GOOGLE_VISION_API_KEY=
AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT=
AZURE_DOCUMENT_INTELLIGENCE_KEY=

# WhatsApp Cloud API
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_VERIFY_TOKEN=
WHATSAPP_APP_SECRET=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
JWT_SECRET=change-me-in-production
```

---

## 5. Variable matrix by feature

| Feature | Mobile | Web |
|---------|--------|-----|
| REST transcribe/speak | `EXPO_PUBLIC_API_URL` | `SARVAM_API_KEY` |
| Chat / Mastra | `EXPO_PUBLIC_API_URL` | `OPENROUTER_API_KEY` |
| Realtime voice | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_DAILY_DOMAIN` | `DAILY_*`, `PIPEKAT_*`, `SARVAM_*` |
| Auth | `EXPO_PUBLIC_SUPABASE_*` | `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY` |
| Dashboard LLM | — | `OPENROUTER_API_KEY` |
| DB / Realtime | `EXPO_PUBLIC_SUPABASE_*` | `SUPABASE_SERVICE_ROLE_KEY` |

---

## 6. Provider setup links

| Provider | Console |
|----------|---------|
| Supabase | https://supabase.com/dashboard |
| OpenRouter | https://openrouter.ai/keys |
| Sarvam AI | https://console.sarvam.ai/ |
| Daily | https://dashboard.daily.co/ |
| Pipecat Cloud | https://docs.pipecat.ai/deployment/pipecat-cloud |

---

## 7. Verification commands

### Web env loaded

```bash
curl -s -X POST http://localhost:3000/api/v1/voice/speak \
  -H "Content-Type: application/json" \
  -d '{"text":"नमस्ते","language":"hi"}' \
  -o /tmp/test.mp3 -w "%{http_code}\n"
```

Expect `200` and valid MP3 file.

### Transcribe (with sample audio)

```bash
curl -s -X POST http://localhost:3000/api/v1/voice/transcribe \
  -F "audio=@sample.m4a" -F "language=hi"
```

### Voice session

```bash
curl -s -X POST http://localhost:3000/api/v1/voice/session \
  -H "Content-Type: application/json" \
  -d '{"businessId":"00000000-0000-4000-8000-000000000001","language":"hi"}' | jq
```

With Pipecat configured: `pipeline.pipekat: true` and `token` present.

### Mobile connectivity

From device browser (optional): open `http://<lan-ip>:3000/api/v1/docs`

---

## 8. Docker / Redis (optional)

```bash
docker compose -f docker/docker-compose.yml up -d
```

Set `REDIS_URL=redis://localhost:6379` for BullMQ workers when implemented.

---

## 9. Production / staging

| Concern | Practice |
|---------|----------|
| Secrets | Vercel/Render env UI; never in git |
| Mobile | EAS secrets for `EXPO_PUBLIC_*` per channel |
| CORS | Restrict `next.config.ts` origins in production |
| Supabase | Enable RLS; rotate service role on leak |
| Daily rooms | Short `exp`; cleanup after session |

---

## 10. Troubleshooting

| Symptom | Fix |
|---------|-----|
| Transcribe 503 | `SARVAM_API_KEY` missing; restart `pnpm dev` |
| TTS 400 | Lowercase `SARVAM_TTS_SPEAKER` |
| Mobile network failed | Wrong `EXPO_PUBLIC_API_URL`; use LAN IP |
| Session 503 | Set `DAILY_API_KEY` or full `PIPEKAT_*` |
| Pipecat start error | Verify agent name and API key scope |
| Supabase auth error | Match URL/anon key; check redirect URLs |
| Env not updating | Restart Next/Expo; clear Metro cache |

---

## 11. Example files

Templates live at:

- [`apps/mobile/.env.example`](apps/mobile/.env.example)
- [`apps/web/.env.example`](apps/web/.env.example)
- [`.env.example`](.env.example) (root)

---

## Related docs

- [VOICE_AI_ISSUES_REPORT.md](VOICE_AI_ISSUES_REPORT.md)
- [AUTHENTICATION_AND_PROFILE_FLOW.md](AUTHENTICATION_AND_PROFILE_FLOW.md)
- [VOICE_AI_IMPLEMENTATION_GUIDE.md](VOICE_AI_IMPLEMENTATION_GUIDE.md)
