# AI BOSS

**AI Business Operating System**

> AI BOSS welcomes you. Help us to help you.

ChatGPT + Tally + Vyapar + Zoho Books + WhatsApp + AI Accountant + AI CFO — in one platform.

Operate your entire business through voice, natural language, WhatsApp, images, and documents — without learning ERP menus.

## Quick Start

```bash
# Install dependencies
pnpm install

# Start local infrastructure (Redis)
pnpm docker:up

# Configure environment
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env

# Run Supabase locally (requires Supabase CLI)
supabase start
supabase db reset

# Seed default dev users on hosted Supabase (after migrations)
pnpm db:seed

# Start development (web + mobile via turbo)
pnpm dev

# Mobile only (Expo) — run from repo root
pnpm mobile

# Mobile with cleared Metro cache
pnpm mobile:clear
```

**Note:** Do not run `npx expo start` from the repo root. Expo lives in `apps/mobile`. Use `pnpm mobile` or:

```bash
cd apps/mobile && pnpm start
```

**Node:** Expo SDK 54 requires Node `^20.19.4`, `^22.13.0`, `^24.3.0`, or `>=25`. If you use nvm:

```bash
nvm install
nvm use
```

## Apps

| App | Path | Description |
|-----|------|-------------|
| Mobile | `apps/mobile` | Expo React Native — voice-first business OS |
| Web | `apps/web` | Next.js admin panel + API backend |

## Packages

| Package | Description |
|---------|-------------|
| `@aiboss/shared` | Shared types, constants, Zod schemas |
| `@aiboss/database` | Supabase client, repositories |
| `@aiboss/ai-gateway` | OpenRouter + NVIDIA LLM abstraction |
| `@aiboss/mastra-agents` | Mastra agent orchestration |
| `@aiboss/mcp-gateway` | MCP connector framework |
| `@aiboss/jobs` | BullMQ background jobs |
| `@aiboss/harness-eval` | Harness AI evaluation framework |

## Target Users

Retailers, dealers, distributors, manufacturers, cement dealers, hardware stores, FMCG, contractors, SMEs — primarily India.

## Tech Stack

- **Mobile:** React Native, Expo SDK 54+, NativeWind, SQLite offline
- **Web:** Next.js 16, TailwindCSS, ShadCN UI
- **Backend:** Next.js API Routes, DDD, Repository Pattern
- **Database:** Supabase (PostgreSQL, pgvector, Auth, Realtime, Storage)
- **AI:** Mastra, OpenRouter, NVIDIA
- **Voice:** Daily WebRTC, Pipekat, Sarvam AI
- **Jobs:** Redis, BullMQ
- **WhatsApp:** Meta Cloud API

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [API Reference](./docs/API.md)
- [Database Schema](./supabase/migrations/)

## License

Proprietary — Zantrik Technologies
