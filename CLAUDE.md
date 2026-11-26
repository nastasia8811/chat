# Project Guide for Claude

## What this is

`chat` is a standalone AI chat API that answers questions about Anastasiia Melnyk's experience and projects. It powers the chat widget on her portfolio (`nastasia8811/My-Portfolio`), which calls it over HTTP. This repo contains **only the chat logic** — no UI and no portfolio content. Content comes from the consuming site: the API loads it at runtime from `PORTFOLIO_DATA_URL` (the portfolio's `GET /api/portfolio`).

```
Portfolio (browser) → POST /api/chat → CORS check → rate limit → validation
                    → load portfolio data (PORTFOLIO_DATA_URL, cached 1h) → Anthropic (streamed)
```

## Tech Stack

- **Framework**: Next.js 15 (App Router, route handlers only) with Turbopack
- **Language**: TypeScript (strict mode)
- **AI**: Vercel AI SDK (`ai`) + `@ai-sdk/anthropic`, streamed responses
- **Validation**: Zod v4 (`zod/v4`)
- **Rate limiting**: `redis` (node-redis), sliding window on `REDIS_URL`, in-memory fallback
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
    └── data.ts              # loads + validates portfolio data from PORTFOLIO_DATA_URL
src/test/
└── fixtures.ts              # small fake dataset for tests and mock mode
```

Tests are co-located: `schema.test.ts` next to `schema.ts`, and so on.

## Security Rules (never weaken these)

- **Secrets** only come from environment variables. Never hardcode or log `ANTHROPIC_API_KEY` or `REDIS_URL`. Never commit `.env*` files except `.env.example`.
- **Request validation** is strict: only `user` and `assistant` roles are accepted (never `system` from the client), only `text` parts (assistant messages may also carry `step-start`, which is dropped before the model), and message count and text length are capped in `schema.ts` (user and assistant text have separate limits). No `.passthrough()`.
- **Error responses** are generic (`{ error: 'Invalid request' }`). Never return Zod issues, stack traces or upstream API errors to the client.
- **CORS** allows only origins listed in `ALLOWED_ORIGINS`. Requests from other origins get `403`.
- **Rate limiting** runs before any call to Anthropic. Over the limit returns `429`.
- **Output** is capped with `maxOutputTokens`.
- The system prompt is built only from portfolio data loaded from `PORTFOLIO_DATA_URL` and validated with `portfolioDataSchema`. User input never goes into the system prompt.
- If the data can't be loaded or is invalid, return `503 { error: 'Service unavailable' }` and log with `console.error`.
- Any change to these rules needs a matching test.

## Request Order in `POST /api/chat`

1. Check origin → `403`
2. Rate limit by IP → `429`
3. Parse JSON and validate with Zod → `400`
4. Mock mode → mock stream (fake data, no fetch)
5. Load portfolio data and build system prompt → `503` on failure
6. Call `streamText` → stream with CORS headers

## API Contract

The API is consumed by other repos, so its request and response format is a public contract.

- **Request** `POST /api/chat`, JSON body: `{ messages: UIMessage[], mode: 'general' | 'project', projectId?: string }`
- **Response**: Vercel AI SDK UI message stream (works with `useChat` + `DefaultChatTransport` from `@ai-sdk/react`)
- **Errors**: JSON `{ error: string }` with status `400`, `403`, `429`, `500` or `503`
- Do not change the contract in a breaking way. If a breaking change is needed, add a new versioned route (for example `/api/v2/chat`) and keep the old one working.
- Any contract change must be reflected in the README "API" section in the same commit.

## Design for Reuse

The chat UI lives in each consuming site, not here. This API must stay UI-agnostic so other sites with their own UI can use it later.

- This repo holds **no content**. Personal details come only from `PORTFOLIO_DATA_URL`; never hardcode them in `prompt.ts`, `mock.ts` or anywhere else. Edit content in the consuming site (`My-Portfolio/src/data/`).
- Never assume a single consumer: no portfolio-specific URLs, styles or HTML in responses.
- Adding a new consuming site should only require adding its origin to `ALLOWED_ORIGINS`.
- Future: per-site content via a `siteId` field. Do not build this until it is needed, but do not make choices that block it.

## Environment Variables

Documented in `.env.example`. Keep it in sync when adding a variable.

| Name                 | Purpose                                     |
| -------------------- | ------------------------------------------- |
| `ANTHROPIC_API_KEY`  | Anthropic API key (server only)             |
| `CHAT_MODEL`         | Model id, has a default in code             |
| `ALLOWED_ORIGINS`    | Comma-separated allowed origins             |
| `CHAT_MOCK`          | `true` returns a fake stream, no API cost   |
| `REDIS_URL`          | Rate limiter storage (`redis://` URL)       |
| `PORTFOLIO_DATA_URL` | Portfolio data JSON from the consuming site |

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
- Mock `ai`, `@ai-sdk/anthropic`, the rate limiter and `fetch`. Tests never call real services.
- Use `fakePortfolioData` from `src/test/fixtures.ts`, never real portfolio content.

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
- [x] Redis rate limiting
- [x] `maxOutputTokens` and generic error responses
- [x] Tests for all security rules
- [x] `GET /api/health`
- [x] README, LICENSE, `.env.example`, CI workflow
- [ ] Deploy to Vercel and switch the portfolio to the new URL
