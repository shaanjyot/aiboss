# Voice Architecture

## Overview

AI BOSS voice uses a dedicated Python agent service instead of Pipecat Cloud for local and self-hosted deployments.

```mermaid
sequenceDiagram
  participant Mobile as Mobile App
  participant Web as Next.js API
  participant Agent as Pipekat Agent
  participant Daily as Daily WebRTC
  participant Sarvam as Sarvam STT/TTS
  participant LLM as OpenRouter

  Mobile->>Web: POST /api/v1/voice/session
  Web->>Agent: POST /agent/start
  Agent->>Daily: Create room + tokens
  Agent->>Agent: Start Pipecat bot (background)
  Agent-->>Web: roomUrl, token, sessionId
  Web-->>Mobile: session credentials
  Mobile->>Daily: Join room (WebRTC)
  Agent->>Daily: Bot joins same room
  Agent->>Sarvam: Streaming STT/TTS
  Agent->>LLM: OpenRouter chat
```

## Components

| Component | Path | Role |
|-----------|------|------|
| Mobile client | `apps/mobile/lib/api/client.ts` | Calls `/voice/session` |
| Voice session API | `apps/web/src/app/api/v1/voice/session/route.ts` | Auth + delegates to agent |
| Pipekat client | `apps/web/src/lib/voice/pipekat.ts` | HTTP client to agent service |
| Pipekat agent | `services/pipekat-agent/` | Pipecat pipeline + Daily rooms |

## Environment

| Variable | Where | Purpose |
|----------|-------|---------|
| `PIPEKAT_SERVICE_URL` | `apps/web/.env` | Agent service base URL |
| `DAILY_API_KEY` | agent + web | Daily room creation |
| `SARVAM_API_KEY` | agent | STT/TTS |
| `OPENROUTER_API_KEY` | agent | LLM |
| `MASTRA_API_URL` | agent | Optional Mastra bridge |

## Fallback mode

If `PIPEKAT_SERVICE_URL` is unset, Next.js falls back to Daily-only REST voice (`pipekat: false` in response). Realtime agent mode requires the Python service.
