# Pipekat Service Setup

## Root cause of the previous 404

The old implementation called Pipecat Cloud:

```
POST https://api.pipecat.daily.co/v1/public/{PIPEKAT_AGENT_NAME}/start
```

That returned `404 {"error":"Service not found"}` because **no agent named `aiboss-voice-agent` was deployed** to Pipecat Cloud. The API key was valid, but the named service did not exist.

The fix: run a **local/self-hosted agent** at `PIPEKAT_SERVICE_URL` instead of Pipecat Cloud.

## Prerequisites

- Python 3.11+
- Daily API key
- Sarvam API key
- OpenRouter API key
- Next.js web API running on port 3000

## 1. Configure the agent

```bash
cd services/pipekat-agent
cp .env.example .env
```

Fill in:

- `DAILY_API_KEY`
- `SARVAM_API_KEY`
- `OPENROUTER_API_KEY`
- `MASTRA_API_URL=http://localhost:3000/api/v1`

## 2. Start the agent

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 9000 --reload
```

Or from repo root:

```bash
pnpm voice:dev
```

## 3. Configure Next.js

In `apps/web/.env`:

```bash
PIPEKAT_SERVICE_URL=http://localhost:9000
DAILY_API_KEY=your-daily-key
```

Restart `pnpm dev:web` after changing env.

## 4. Verify

```bash
# Agent health
curl http://localhost:9000/health

# Direct agent start
curl -X POST http://localhost:9000/agent/start \
  -H "Content-Type: application/json" \
  -d '{"businessId":"<uuid>","language":"hi"}'

# Through Next.js (requires auth token)
curl -X POST http://localhost:3000/api/v1/voice/session \
  -H "Authorization: Bearer <supabase-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"businessId":"<uuid>","language":"hi"}'
```

Expected response:

```json
{
  "sessionId": "...",
  "roomUrl": "https://....daily.co/...",
  "token": "...",
  "pipeline": { "pipekat": true }
}
```

## Docker

```bash
docker compose -f docker-compose.voice.yml up -d --build
```

Ensure `services/pipekat-agent/.env` is populated before starting.

## Pipecat Cloud (optional, not required)

To use Pipecat Cloud instead of the local service:

1. Deploy an agent with `pipecat cloud deploy`
2. Set `PIPEKAT_AGENT_NAME` to the deployed name
3. Revert to cloud client (not the default in this repo)

The monorepo default is the self-hosted agent at `PIPEKAT_SERVICE_URL`.
