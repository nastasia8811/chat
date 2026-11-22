import { describe, expect, it } from 'vitest'
import { buildMockText, mockResponse } from './mock'

describe('buildMockText', () => {
  it('describes the developer in general mode', () => {
    expect(buildMockText('general')).toContain('Anastasiia Melnyk')
  })

  it('describes the project in project mode', () => {
    expect(buildMockText('project', 'movie-explorer')).toContain('FrameIT')
  })

  it('falls back to general text for an unknown project', () => {
    expect(buildMockText('project', 'nonexistent')).toContain('Anastasiia Melnyk')
  })
})

describe('mockResponse', () => {
  it('returns a streaming response with the given headers', () => {
    const res = mockResponse('general', undefined, { 'Access-Control-Allow-Origin': 'https://a.b' })
    expect(res.status).toBe(200)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://a.b')
    void res.body?.cancel()
  })
})
