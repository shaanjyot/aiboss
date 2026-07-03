# Voice Troubleshooting

## POST /api/v1/voice/session returns 500

### Symptom

```
Pipekat start failed: 404 {"error":"Service not found","code":"404"}
```

### Cause

Old Pipecat Cloud integration — agent name not deployed on Pipecat Cloud.

### Fix

1. Start the local agent: `pnpm voice:dev`
2. Set `PIPEKAT_SERVICE_URL=http://localhost:9000` in `apps/web/.env`
3. Restart Next.js dev server

---

## Pipekat agent service unavailable

### Symptom

```json
{
  "success": false,
  "message": "Pipekat agent service unavailable",
  "details": "fetch failed"
}
```

### Checks

```bash
curl http://localhost:9000/health
```

- If connection refused → start the agent service
- If `status: degraded` → fill missing keys in `services/pipekat-agent/.env`

---

## Mobile Network request failed (not voice-specific)

Onboarding and `/me` use `EXPO_PUBLIC_API_URL`, not Pipekat.

- Physical device: use LAN IP, not `localhost`
- Ensure `pnpm dev` shows Network URL
- Reload Expo after env changes

---

## Agent starts but no audio

1. Confirm Sarvam and OpenRouter keys in agent `.env`
2. Check agent logs for Pipecat pipeline errors
3. Confirm mobile received `roomUrl` and `token` from `/voice/session`
4. Verify microphone permission on device

---

## Daily room errors

- `DAILY_API_KEY` must be valid in both web and agent env
- Room tokens expire after `SESSION_TTL_SECONDS` (default 3600)

---

## Quick diagnostic script

```bash
echo "=== Agent health ==="
curl -s http://localhost:9000/health | python3 -m json.tool

echo "=== Web env ==="
grep PIPEKAT_SERVICE_URL apps/web/.env

echo "=== Agent env ==="
grep -E 'DAILY|SARVAM|OPENROUTER' services/pipekat-agent/.env | sed 's/=.*/=***/'
```
