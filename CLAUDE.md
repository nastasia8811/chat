# Project Guide for Claude

## What this is

`chat` is a standalone AI chat API that answers questions about Anastasiia Melnyk's experience and projects. It powers the chat widget on her portfolio (`nastasia8811/My-Portfolio`), which calls it over HTTP. This repo contains **only the API** — no UI.

```
Portfolio (browser) → POST /api/chat → CORS check → rate limit → validation → Anthropic (streamed)
```

## Tech Stack

- **Framework**: Next.js 15 (App Router, route handlers only) with Turbopack
- **Language**: TypeScript (strict mode)
- **AI**: Vercel AI SDK (`ai`) + `@ai-sdk/anthropic`, streamed responses
- **Validation**: Zod v4 (`zod/v4`)
- **Rate limiting**: `@upstash/ratelimit` + `@upstash/redis`
- **Testing**: Vitest
- **Linting**: ESLint (flat config) + Prettier
- **Pre-commit**: Husky + lint-staged
- **Deploy**: Vercel

## Project Structure

```
src/
├── app/api/
│   ├── chat/route.ts        # POST + OPTIONS: wires the pieces together, no business logic
│   └── health/route.ts      # GET → { ok: true }
└── lib/
    ├── schema.ts            # Zod request schema and limits
    ├── prompt.ts            # buildSystemPrompt
    ├── mock.ts              # mock streaming response (CHAT_MOCK=true)
    ├── cors.ts              # allowed-origin check and CORS headers
    ├── rate-limit.ts        # per-IP rate limiter
    ├── data.ts              # data accessors
    └── portfolio-data.ts    # portfolio content used in the prompt
```

Tests are co-located: `schema.test.ts` next to `schema.ts`, and so on.

## Security Rules (never weaken these)

- **Secrets** only come from environment variables. Never hardcode or log `ANTHROPIC_API_KEY` or Upstash tokens. Never commit `.env*` files except `.env.example`.
- **Request validation** is strict: only `user` and `assistant` roles are accepted (never `system` from the client), only `text` parts, and message count and text length are capped in `schema.ts`. No `.passthrough()`.
- **Error responses** are generic (`{ error: 'Invalid request' }`). Never return Zod issues, stack traces or upstream API errors to the client.
- **CORS** allows only origins listed in `ALLOWED_ORIGINS`. Requests from other origins get `403`.
- **Rate limiting** runs before any call to Anthropic. Over the limit returns `429`.
- **Output** is capped with `maxOutputTokens`.
- The system prompt is built only from `portfolio-data.ts`. User input never goes into the system prompt.
- Any change to these rules needs a matching test.

## Request Order in `POST /api/chat`

1. Check origin → `403`
2. Rate limit by IP → `429`
3. Parse JSON and validate with Zod → `400`
4. Mock mode → mock stream
5. Build system prompt and call `streamText` → stream with CORS headers

## API Contract

The API is consumed by other repos, so its request and response format is a public contract.

- **Request** `POST /api/chat`, JSON body: `{ messages: UIMessage[], mode: 'general' | 'project', projectId?: string }`
- **Response**: Vercel AI SDK UI message stream (works with `useChat` + `DefaultChatTransport` from `@ai-sdk/react`)
- **Errors**: JSON `{ error: string }` with status `400`, `403`, `429` or `500`
- Do not change the contract in a breaking way. If a breaking change is needed, add a new versioned route (for example `/api/v2/chat`) and keep the old one working.
- Any contract change must be reflected in the README "API" section in the same commit.

## Design for Reuse

The chat UI lives in each consuming site, not here. This API must stay UI-agnostic so other sites with their own UI can use it later.

- Keep **logic** (`prompt.ts`, `route.ts`) separate from **content** (`portfolio-data.ts`). Never hardcode personal details outside the data files.
- Never assume a single consumer: no portfolio-specific URLs, styles or HTML in responses.
- Adding a new consuming site should only require adding its origin to `ALLOWED_ORIGINS`.
- Future: per-site content via a `siteId` field. Do not build this until it is needed, but do not make choices that block it.

## Environment Variables

Documented in `.env.example`. Keep it in sync when adding a variable.

| Name                                                  | Purpose                                   |
| ----------------------------------------------------- | ----------------------------------------- |
| `ANTHROPIC_API_KEY`                                   | Anthropic API key (server only)           |
| `CHAT_MODEL`                                          | Model id, has a default in code           |
| `ALLOWED_ORIGINS`                                     | Comma-separated allowed origins           |
| `CHAT_MOCK`                                           | `true` returns a fake stream, no API cost |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Rate limiter storage                      |

## Conventions

- **Imports**: use the `@/*` alias (maps to `src/*`)
- **Functions**: arrow functions, named exports in `lib/`
- **Types**: no `any`; infer request types from Zod (`z.infer`)
- **Small modules**: one responsibility per file in `lib/`; `route.ts` stays thin
- **Logging**: `console.error` only for unexpected server errors, never log message content or IPs in full
- **Formatting**: Prettier handles it, do not format by hand

## Testing

- Every module in `lib/` has unit tests.
- `route.test.ts` covers: `400` for `system` role, too-long text and too many messages; `403` for a foreign origin; `429` when the limiter rejects; `200` stream in mock mode.
- Mock `ai`, `@ai-sdk/anthropic` and the rate limiter. Tests never call real services.

## Verification

- Do not run checks after every change. The Husky pre-commit hook (lint-staged + `npm test`) and GitHub Actions CI are the verification steps.
- Run a check only when asked, or to fix a failing hook or CI run.
- When reporting a change, say plainly if it has not been tested yet.

## Git

- Commit messages: imperative mood, subject up to 50 characters, no prefixes, no AI attribution. Example: `Add per-IP rate limiting`.
- One logical change per commit.
- Do not push unless asked.

## Commands

```bash
npm run dev          # Dev server
npm run build        # Production build
npm run lint         # ESLint
npm test             # Vitest (run once)
npx tsc --noEmit     # Type check
```

## Current Tasks

- [x] Move `route.ts`, `data.ts`, `portfolio-data.ts` and tests from My-Portfolio
- [x] Split `route.ts` into `lib/` modules
- [x] Strict Zod schema with limits
- [x] CORS with `ALLOWED_ORIGINS`
- [x] Upstash rate limiting
- [x] `maxOutputTokens` and generic error responses
- [x] Tests for all security rules
- [x] `GET /api/health`
- [x] README, LICENSE, `.env.example`, CI workflow
- [ ] Deploy to Vercel and switch the portfolio to the new URL
