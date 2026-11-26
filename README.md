# chat

Streaming AI chat API that answers questions about Anastasiia Melnyk's experience and projects. It powers the chat widget on her [portfolio](https://github.com/nastasia8811/My-Portfolio), which calls it over HTTP.

This repo contains **only the chat logic**: no UI and no portfolio content. The content is loaded at runtime from the consuming site (`PORTFOLIO_DATA_URL`), so it lives in one place.

```
Visitor → chat widget (portfolio) → POST /api/chat
        → CORS check → rate limit → validation
        → load portfolio data (PORTFOLIO_DATA_URL, cached 1h) → Anthropic (streamed)
```

## Tech stack

Next.js 15 (route handlers) · TypeScript · Vercel AI SDK + `@ai-sdk/anthropic` · Zod v4 · Redis rate limiting (`redis`) · Vitest · ESLint + Prettier · Husky + lint-staged · Vercel

## Getting started

```bash
nvm use               # Node 20
npm install
cp .env.example .env.local   # or: vercel env pull .env.development.local
npm run dev
```

Set `CHAT_MOCK=true` to get a fake streamed answer without calling Anthropic. Mock mode uses a small fake dataset, so `PORTFOLIO_DATA_URL` isn't needed for it.

## Environment variables

| Name                 | Required          | Purpose                                                                          |
| -------------------- | ----------------- | -------------------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`  | yes (unless mock) | Anthropic API key, server only                                                   |
| `CHAT_MODEL`         | no                | Model id, defaults to `claude-sonnet-4-5`                                        |
| `ALLOWED_ORIGINS`    | yes               | Comma-separated origins allowed to call the API                                  |
| `CHAT_MOCK`          | no                | `true` returns a fake stream, no API cost                                        |
| `REDIS_URL`          | in production     | Rate limiter storage (`redis://` URL). Without it an in-memory limiter is used   |
| `PORTFOLIO_DATA_URL` | yes (unless mock) | Portfolio data JSON, e.g. `https://<portfolio>/api/portfolio`. Cached for 1 hour |

## API

### `POST /api/chat`

Request body (JSON):

```ts
{
  messages: UIMessage[]          // 1–20 messages, roles 'user' | 'assistant'; user: text parts ≤ 1000 chars; assistant: text ≤ 4000 chars (+ 'step-start')
  mode?: 'general' | 'project'   // default 'general'
  projectId?: string             // project slug, used when mode is 'project'
}
```

Response: a [Vercel AI SDK UI message stream](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol). It works directly with `useChat` and `DefaultChatTransport` from `@ai-sdk/react`:

```ts
const { messages, sendMessage } = useChat({
  transport: new DefaultChatTransport({
    api: 'https://<your-deployment>.vercel.app/api/chat',
    body: () => ({ mode: 'general' })
  })
})
```

Errors are JSON `{ error: string }`:

| Status | When                                         |
| ------ | -------------------------------------------- |
| `400`  | Invalid JSON or request body                 |
| `403`  | Origin not in `ALLOWED_ORIGINS`              |
| `429`  | More than 10 requests per minute from one IP |
| `500`  | Unexpected server error                      |
| `503`  | Portfolio data could not be loaded           |

Example:

```bash
curl -N http://localhost:3000/api/chat \
  -H 'Origin: http://localhost:3000' \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"id":"1","role":"user","parts":[{"type":"text","text":"What does Anastasiia work with?"}]}]}'
```

### `GET /api/health`

Returns `{ "ok": true }`. Use it for uptime monitoring.

## Security

- **Strict validation**: only `user` and `assistant` roles (a client can't inject a `system` message), text parts only (assistant messages may also carry the AI SDK's `step-start` marker, which is dropped), max 20 messages, user text up to 1000 characters and assistant text up to 4000, and unknown fields are dropped.
- **Generic errors**: no validation details, stack traces or upstream errors are returned to the client.
- **CORS allow-list**: only origins in `ALLOWED_ORIGINS` get CORS headers. Other origins get `403`.
- **Rate limiting**: 10 requests per minute per IP (Redis sliding window), checked before any model call.
- **Output cap**: answers are limited with `maxOutputTokens`.
- **Prompt guardrails**: the system prompt is built only from the portfolio data (validated with Zod) and tells the model to ignore role-change requests and never share secrets.
- **Spend limit**: a monthly spend limit is set in the Anthropic Console as the last line of defence.

## Scripts

```bash
npm run dev          # dev server
npm run build        # production build
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm test             # Vitest
```

## Deploy

Import the repo on Vercel, add the environment variables above (including `PORTFOLIO_DATA_URL`), and connect a Redis store (**Storage → Redis**), which adds `REDIS_URL`. Then add the deployed URL to the consuming site, for example `NEXT_PUBLIC_CHAT_API_URL=https://<deployment>.vercel.app/api/chat`.

## License

[MIT](LICENSE)
