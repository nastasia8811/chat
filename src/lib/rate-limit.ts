import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

export const RATE_LIMIT_REQUESTS = 10
export const RATE_LIMIT_WINDOW_MS = 60_000

let upstashLimiter: Ratelimit | null | undefined

const getUpstashLimiter = (): Ratelimit | null => {
  if (upstashLimiter !== undefined) return upstashLimiter
  const configured = !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN
  upstashLimiter = configured
    ? new Ratelimit({
        redis: Redis.fromEnv(),
        limiter: Ratelimit.slidingWindow(RATE_LIMIT_REQUESTS, '1 m'),
        prefix: 'chat'
      })
    : null
  return upstashLimiter
}

/**
 * Fallback for local development or when Redis is unavailable.
 * Each serverless instance has its own memory, so this is weaker than Upstash.
 */
export const createMemoryLimiter = (
  limit = RATE_LIMIT_REQUESTS,
  windowMs = RATE_LIMIT_WINDOW_MS
) => {
  const hits = new Map<string, number[]>()

  return (key: string, now = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter(time => now - time < windowMs)
    if (recent.length >= limit) {
      hits.set(key, recent)
      return false
    }
    recent.push(now)
    hits.set(key, recent)
    return true
  }
}

const memoryLimiter = createMemoryLimiter()

/** Returns true when the request is allowed. */
export const checkRateLimit = async (key: string): Promise<boolean> => {
  const limiter = getUpstashLimiter()
  if (!limiter) return memoryLimiter(key)

  try {
    const { success } = await limiter.limit(key)
    return success
  } catch {
    console.error('Rate limiter unavailable, using in-memory fallback')
    return memoryLimiter(key)
  }
}

export const getClientIp = (req: Request): string =>
  req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
  req.headers.get('x-real-ip')?.trim() ||
  'unknown'
