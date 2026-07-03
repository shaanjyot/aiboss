# AI BOSS API Reference

Base URL: `/api/v1`

## Authentication

All authenticated endpoints require a Supabase JWT in the `Authorization` header:

```
Authorization: Bearer <access_token>
```

Tenant context is resolved from the user's `business_members` record.

---

## AI

### POST `/chat`

Send a natural language message to AI BOSS.

**Body:**
```json
{
  "businessId": "uuid",
  "message": "Sold 50 bags cement to Rajesh at 450 per bag",
  "language": "en",
  "conversationId": "uuid (optional)"
}
```

**Response:**
```json
{
  "type": "transaction | conversation",
  "message": "string",
  "transaction": { "type": "sale", "confidence": 0.92, "data": {} }
}
```

### POST `/transactions/parse`

Parse input from any channel into a structured transaction.

**Body:**
```json
{
  "businessId": "uuid",
  "channel": "voice | chat | whatsapp | image | pdf",
  "content": "Purchased 500 bags cement from Star Cement at 420 per bag",
  "language": "hi"
}
```

---

## Voice

### POST `/voice/session`

Create a Daily WebRTC room for voice conversation.

**Body:**
```json
{
  "businessId": "uuid",
  "language": "hi"
}
```

**Pipeline:** Daily WebRTC → Pipekat → Sarvam STT → Mastra → OpenRouter → Sarvam TTS

---

## OCR

### POST `/ocr/process`

Process an invoice image (multipart form).

**Fields:** `file`, `businessId`

**Providers:** Google Vision (primary), Azure Document Intelligence (fallback)

---

## WhatsApp

### GET/POST `/whatsapp/webhook`

Meta Cloud API webhook for incoming messages and verification.

---

## OpenAPI

### GET `/docs`

Returns OpenAPI 3.1 specification JSON.

---

## Rate Limits

| Plan | Requests/min |
|------|-------------|
| Starter | 60 |
| Growth | 300 |
| Enterprise | 1000 |
