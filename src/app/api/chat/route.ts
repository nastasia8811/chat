import { anthropic } from '@ai-sdk/anthropic'
import { convertToModelMessages, streamText } from 'ai'
import { corsHeaders, isAllowedOrigin } from '@/lib/cors'
import { mockResponse } from '@/lib/mock'
import { buildSystemPrompt } from '@/lib/prompt'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { chatRequestSchema } from '@/lib/schema'

const DEFAULT_MODEL = 'claude-sonnet-4-5'
const MAX_OUTPUT_TOKENS = 600

const errorResponse = (error: string, status: number, headers: Record<string, string> = {}) =>
  Response.json({ error }, { status, headers })

export const OPTIONS = (req: Request) => {
  const origin = req.headers.get('origin')
  if (!isAllowedOrigin(origin)) return new Response(null, { status: 403 })
  return new Response(null, { status: 204, headers: corsHeaders(origin) })
}

export const POST = async (req: Request) => {
  const origin = req.headers.get('origin')
  if (!isAllowedOrigin(origin)) return errorResponse('Forbidden', 403)

  const headers = corsHeaders(origin)

  if (!(await checkRateLimit(getClientIp(req)))) {
    return errorResponse('Too many requests', 429, headers)
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return errorResponse('Invalid request', 400, headers)
  }

  const parsed = chatRequestSchema.safeParse(body)
  if (!parsed.success) return errorResponse('Invalid request', 400, headers)

  const { messages, mode, projectId } = parsed.data

  if (process.env.CHAT_MOCK === 'true') return mockResponse(mode, projectId, headers)

  let system: string
  try {
    system = await buildSystemPrompt(mode, projectId)
  } catch (error) {
    console.error('Failed to load portfolio data', error)
    return errorResponse('Service unavailable', 503, headers)
  }

  try {
    const result = streamText({
      model: anthropic(process.env.CHAT_MODEL || DEFAULT_MODEL),
      system,
      messages: await convertToModelMessages(messages),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      onError: () => console.error('Chat stream failed')
    })

    return result.toUIMessageStreamResponse({
      headers,
      onError: () => 'Something went wrong. Please try again.'
    })
  } catch {
    console.error('Chat request failed')
    return errorResponse('Internal error', 500, headers)
  }
}
