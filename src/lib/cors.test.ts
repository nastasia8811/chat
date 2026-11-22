import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { corsHeaders, isAllowedOrigin } from './cors'

describe('cors', () => {
  beforeEach(() => {
    vi.stubEnv('ALLOWED_ORIGINS', 'https://portfolio.example, http://localhost:3000')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('allows listed origins', () => {
    expect(isAllowedOrigin('https://portfolio.example')).toBe(true)
    expect(isAllowedOrigin('http://localhost:3000')).toBe(true)
  })

  it('rejects unlisted or missing origins', () => {
    expect(isAllowedOrigin('https://evil.example')).toBe(false)
    expect(isAllowedOrigin(null)).toBe(false)
    expect(isAllowedOrigin('')).toBe(false)
  })

  it('rejects everything when ALLOWED_ORIGINS is empty', () => {
    vi.stubEnv('ALLOWED_ORIGINS', '')
    expect(isAllowedOrigin('http://localhost:3000')).toBe(false)
  })

  it('returns CORS headers only for allowed origins', () => {
    expect(corsHeaders('https://portfolio.example')).toMatchObject({
      'Access-Control-Allow-Origin': 'https://portfolio.example',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    })
    expect(corsHeaders('https://evil.example')).not.toHaveProperty('Access-Control-Allow-Origin')
  })
})
