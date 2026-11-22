import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkRateLimit, createMemoryLimiter, getClientIp, RATE_LIMIT_REQUESTS } from './rate-limit'

const redisMock = vi.hoisted(() => ({
  exec: vi.fn()
}))

vi.mock('redis', () => ({
  createClient: vi.fn(() => {
    const chain = {
      zRemRangeByScore: () => chain,
      zAdd: () => chain,
      zCard: () => chain,
      pExpire: () => chain,
      exec: redisMock.exec
    }
    const client = {
      on: vi.fn(),
      multi: () => chain,
      connect: (): Promise<unknown> => Promise.resolve(client)
    }
    return client
  })
}))

describe('createMemoryLimiter', () => {
  it('allows requests up to the limit and then blocks', () => {
    const limit = createMemoryLimiter(3, 1000)
    expect(limit('a', 0)).toBe(true)
    expect(limit('a', 1)).toBe(true)
    expect(limit('a', 2)).toBe(true)
    expect(limit('a', 3)).toBe(false)
  })

  it('tracks keys separately', () => {
    const limit = createMemoryLimiter(1, 1000)
    expect(limit('a', 0)).toBe(true)
    expect(limit('b', 0)).toBe(true)
    expect(limit('a', 1)).toBe(false)
  })

  it('allows again after the window passes', () => {
    const limit = createMemoryLimiter(1, 1000)
    expect(limit('a', 0)).toBe(true)
    expect(limit('a', 500)).toBe(false)
    expect(limit('a', 1001)).toBe(true)
  })
})

describe('checkRateLimit without Redis', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('falls back to the in-memory limiter', async () => {
    vi.stubEnv('REDIS_URL', '')
    const key = 'test-ip'
    for (let i = 0; i < RATE_LIMIT_REQUESTS; i++) {
      expect(await checkRateLimit(key)).toBe(true)
    }
    expect(await checkRateLimit(key)).toBe(false)
  })
})

describe('checkRateLimit with Redis', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('REDIS_URL', 'redis://localhost:6379')
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('allows requests within the limit', async () => {
    redisMock.exec.mockResolvedValue([0, 1, RATE_LIMIT_REQUESTS, 1])
    const { checkRateLimit: check } = await import('./rate-limit')
    expect(await check('redis-ip')).toBe(true)
  })

  it('blocks requests over the limit', async () => {
    redisMock.exec.mockResolvedValue([0, 1, RATE_LIMIT_REQUESTS + 1, 1])
    const { checkRateLimit: check } = await import('./rate-limit')
    expect(await check('redis-ip')).toBe(false)
  })

  it('falls back to memory when Redis fails', async () => {
    redisMock.exec.mockRejectedValue(new Error('down'))
    const { checkRateLimit: check } = await import('./rate-limit')
    expect(await check('redis-ip')).toBe(true)
    expect(console.error).toHaveBeenCalledWith('Rate limiter unavailable, using in-memory fallback')
  })
})

describe('getClientIp', () => {
  it('uses the first x-forwarded-for address', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' } })
    expect(getClientIp(req)).toBe('1.2.3.4')
  })

  it('falls back to x-real-ip, then unknown', () => {
    expect(getClientIp(new Request('http://x', { headers: { 'x-real-ip': '5.6.7.8' } }))).toBe(
      '5.6.7.8'
    )
    expect(getClientIp(new Request('http://x'))).toBe('unknown')
  })
})
