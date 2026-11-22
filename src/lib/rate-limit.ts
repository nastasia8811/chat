import { createClient } from 'redis'

export const RATE_LIMIT_REQUESTS = 10
export const RATE_LIMIT_WINDOW_MS = 60_000
const REDIS_TIMEOUT_MS = 1500
const KEY_PREFIX = 'chat:ratelimit:'

const createRedis = (url: string) =>
  createClient({
    url,
    // Fail fast instead of queueing commands while disconnected
    disableOfflineQueue: true,
    socket: { connectTimeout: REDIS_TIMEOUT_MS }
  })

type RedisClient = ReturnType<typeof createRedis>

let redisPromise: Promise<RedisClient> | null = null

/** One shared connection per server instance, created on first use. */
const getRedis = (): Promise<RedisClient> | null => {
  const url = process.env.REDIS_URL
  if (!url) return null

  if (!redisPromise) {
    const client = createRedis(url)
    client.on('error', () => console.error('Redis client error'))
    redisPromise = client.connect().catch((error: unknown) => {
      redisPromise = null
      throw error
    })
  }

  return redisPromise
}

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Redis timeout')), ms)
    promise.then(
      value => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error instanceof Error ? error : new Error('Redis error'))
      }
    )
  })

/** Sliding window: one sorted-set entry per request, scored by timestamp. */
const redisLimit = async (redis: RedisClient, key: string): Promise<boolean> => {
  const now = Date.now()
  const redisKey = `${KEY_PREFIX}${key}`

  const replies = await redis
    .multi()
    .zRemRangeByScore(redisKey, 0, now - RATE_LIMIT_WINDOW_MS)
    .zAdd(redisKey, { score: now, value: `${now}-${Math.random().toString(36).slice(2)}` })
    .zCard(redisKey)
    .pExpire(redisKey, RATE_LIMIT_WINDOW_MS)
    .exec()

  return Number(replies[2]) <= RATE_LIMIT_REQUESTS
}

/**
 * Fallback for local development or when Redis is unavailable.
 * Each serverless instance has its own memory, so this is weaker than Redis.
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
  const redis = getRedis()
  if (!redis) return memoryLimiter(key)

  try {
    return await withTimeout(
      redis.then(client => redisLimit(client, key)),
      REDIS_TIMEOUT_MS
    )
  } catch {
    console.error('Rate limiter unavailable, using in-memory fallback')
    return memoryLimiter(key)
  }
}

export const getClientIp = (req: Request): string =>
  req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
  req.headers.get('x-real-ip')?.trim() ||
  'unknown'
