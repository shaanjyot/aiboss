# AI BOSS — System Architecture

**Tagline:** *AI BOSS welcomes you. Help us to help you.*

AI BOSS is an AI-native Business Operating System that replaces traditional ERP complexity with voice, chat, WhatsApp, images, and natural language.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                                     │
├──────────────────────┬──────────────────────┬─────────────────────────────┤
│  React Native (Expo) │  Next.js Admin Web   │  WhatsApp Cloud API         │
│  Voice · Chat · OCR  │  Analytics · RBAC    │  Primary business channel   │
└──────────┬───────────┴──────────┬───────────┴──────────────┬──────────────┘
           │                      │                          │
           ▼                      ▼                          ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    NEXT.JS API LAYER (App Router)                        │
│  Route Handlers · Server Actions · OpenAPI · RBAC Middleware · Tenants   │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │
           ┌───────────────────────┼───────────────────────┐
           ▼                       ▼                       ▼
┌──────────────────┐   ┌──────────────────┐   ┌──────────────────────┐
│  Mastra Agents   │   │  BullMQ Workers  │   │  MCP Gateway         │
│  Orchestration   │   │  OCR · Voice ·   │   │  Tally · Zoho · etc. │
│                  │   │  Sync · WhatsApp │   │                      │
└────────┬─────────┘   └────────┬─────────┘   └──────────┬───────────┘
         │                      │                        │
         ▼                      ▼                        ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         AI GATEWAY LAYER                                 │
│  generateText · generateEmbeddings · transcribeAudio · analyzeImage      │
├─────────────────────────────┬───────────────────────────────────────────┤
│  OpenRouter (primary LLM)   │  NVIDIA (embeddings · vision · speech)    │
└─────────────────────────────┴───────────────────────────────────────────┘
                                   │
┌──────────────────────────────────┴──────────────────────────────────────┐
│                         VOICE PIPELINE                                     │
│  Daily WebRTC → Pipekat → Sarvam STT → Mastra → OpenRouter → Sarvam TTS │
│  Target latency: < 1.5s                                                    │
└──────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         SUPABASE                                           │
│  PostgreSQL · pgvector · Auth · Realtime · Storage · Edge Functions       │
│  Multi-tenant RLS · Business Memory · RAG · Audit Logs                    │
└─────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  SQLite (Mobile Offline)  ←→  Sync Queue  ←→  Supabase                    │
└─────────────────────────────────────────────────────────────────────────┘
```

## Monorepo Structure

```
aiboss/
├── apps/
│   ├── mobile/          # Expo SDK 54+ · Expo Router · NativeWind · SQLite
│   └── web/             # Next.js 16 · Admin + API · ShadCN · Server Actions
├── packages/
│   ├── shared/          # Types, constants, validators (Zod)
│   ├── database/        # Supabase client, repository pattern
│   ├── ai-gateway/      # OpenRouter + NVIDIA provider abstraction
│   ├── mastra-agents/   # Mastra agent definitions & workflows
│   ├── mcp-gateway/     # MCP connector interface
│   ├── jobs/            # BullMQ job types & processors
│   └── harness-eval/    # Harness AI engineering evaluation framework
├── supabase/
│   ├── migrations/      # SQL migrations
│   └── functions/       # Edge functions
├── docker/              # Docker Compose (Redis, local services)
├── .github/workflows/   # CI/CD
└── docs/                # Architecture, API, deployment
```

## Multi-Tenant Model

Every business table includes `tenant_id`. Access is enforced via:

1. **Supabase RLS** — deny-by-default policies scoped to `tenant_id`
2. **API middleware** — resolves tenant from JWT + business membership
3. **Audit logs** — all mutations logged with actor + tenant

## AI Agent Registry

| Agent | Responsibility |
|-------|----------------|
| Business Context | Profile, settings, glossary |
| Transaction Understanding | NL → structured transactions |
| Inventory | Stock ops, forecasting |
| Accounting | Ledgers, journals, GST |
| Vendor Intelligence | Performance, cost trends |
| Customer Intelligence | Risk, collections |
| Finance | Profitability analysis |
| AI CFO | Cash flow, working capital |
| Hidden Cost | Leakage detection |
| Communication | WhatsApp, email, SMS |
| OCR | Invoice processing |
| Voice | Multilingual conversations |
| Human Escalation | Low-confidence clarifications |

## RAG Pipeline

```
Upload → OCR (Google Vision / Azure fallback) → Chunking → Embedding (NVIDIA/OpenRouter)
  → pgvector → Retrieval → Agent Context → Response
```

## Offline-First (Mobile)

SQLite tables: `offline_transactions`, `offline_media`, `offline_messages`, `sync_queue`

On reconnect: BullMQ sync jobs reconcile with Supabase.

## Harness Engineering

Integrated from Day 1 for agent evaluation, prompt testing, regression, hallucination detection, cost/performance monitoring, A/B testing.

## Security Checklist

- RLS on all `public` schema tables
- Service role key server-only
- `app_metadata` for authorization (never `user_metadata`)
- Rate limiting on API routes
- Audit logs for all mutations
- Encrypted storage for sensitive documents

## Deployment Targets

| Component | Target |
|-----------|--------|
| Web + API | Vercel / Render |
| Mobile | EAS Build + EAS Update |
| Supabase | Supabase Cloud |
| Redis + Workers | Render / AWS |
| Voice | Daily + Pipekat infrastructure |
