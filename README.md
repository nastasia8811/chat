# chat

Streaming AI chat API that answers questions about Anastasiia Melnyk's experience and projects. It powers the chat widget on her [portfolio](https://github.com/nastasia8811/My-Portfolio), which calls it over HTTP.

This repo contains **only the API**, with no UI, so any site with its own chat interface can use it.

```
Visitor → chat widget (portfolio) → POST /api/chat
        → CORS check → rate limit → validation → Anthropic (streamed)
```

## Tech stack

Next.js 15 (route handlers) · TypeScript · Vercel AI SDK + `@ai-sdk/anthropic` · Zod v4 · Upstash Redis rate limiting · Vitest · ESLint + Prettier · Husky + lint-staged · Vercel

## Getting started

```bash
nvm use               # Node 20
npm install
cp .env.example .env.local
npm run dev
```

Set `CHAT_MOCK=true` to get a fake streamed answer without calling Anthropic.

## Environment variables

| Name                                                  | Required          | Purpose                                                         |
| ----------------------------------------------------- | ----------------- | --------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`                                   | yes (unless mock) | Anthropic API key, server only                                  |
| `CHAT_MODEL`                                          | no                | Model id, defaults to `claude-sonnet-4-5`                       |
| `ALLOWED_ORIGINS`                                     | yes               | Comma-separated origins allowed to call the API                 |
| `CHAT_MOCK`                                           | no                | `true` returns a fake stream, no API cost                       |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | in production     | Rate limiter storage. Without them an in-memory limiter is used |

## API

### `POST /api/chat`

Request body (JSON):

```ts
{
  messages: UIMessage[]          // 1–20 messages, roles 'user' | 'assistant', text parts only, ≤ 1000 chars each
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

- **Strict validation**: only `user` and `assistant` roles (a client can't inject a `system` message), text parts only, max 20 messages of up to 1000 characters each, and unknown fields are dropped.
- **Generic errors**: no validation details, stack traces or upstream errors are returned to the client.
- **CORS allow-list**: only origins in `ALLOWED_ORIGINS` get CORS headers. Other origins get `403`.
- **Rate limiting**: 10 requests per minute per IP (Upstash Redis sliding window), checked before any model call.
- **Output cap**: answers are limited with `maxOutputTokens`.
- **Prompt guardrails**: the system prompt is built only from `src/lib/portfolio-data.ts` and tells the model to ignore role-change requests.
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

Import the repo on Vercel, add the environment variables above, and connect an Upstash Redis store (**Storage → Upstash → Redis**). Then add the deployed URL to the consuming site, for example `NEXT_PUBLIC_CHAT_API_URL=https://<deployment>.vercel.app/api/chat`.

## License

[MIT](LICENSE)
