# AI BOSS Pipekat Agent Service

Python FastAPI service that runs the realtime Pipecat voice pipeline:

Daily WebRTC → Sarvam STT → OpenRouter LLM → Sarvam TTS

## Quick start (local)

```bash
cd services/pipekat-agent
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 9000 --reload
```

From repo root:

```bash
pnpm voice:dev
```

## Health check

```bash
curl http://localhost:9000/health
```

## Start session

```bash
curl -X POST http://localhost:9000/agent/start \
  -H "Content-Type: application/json" \
  -d '{"businessId":"00000000-0000-0000-0000-000000000001","language":"hi"}'
```

## Docker

```bash
docker compose -f docker-compose.voice.yml up -d --build
```

Set `PIPEKAT_SERVICE_URL=http://localhost:9000` in `apps/web/.env`.

See `docs/PIPEKAT_SERVICE_SETUP.md` for full setup.
