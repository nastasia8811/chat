import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakePortfolioData } from '@/test/fixtures'
import { getProjectBySlug, loadPortfolioData } from './data'

const URL = 'https://portfolio.example/api/portfolio'

const mockFetch = (body: unknown, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json(body, { status })))
  )

describe('loadPortfolioData', () => {
  beforeEach(() => {
    vi.stubEnv('PORTFOLIO_DATA_URL', URL)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('fetches and validates data from PORTFOLIO_DATA_URL', async () => {
    mockFetch(fakePortfolioData)
    await expect(loadPortfolioData()).resolves.toEqual(fakePortfolioData)
    expect(fetch).toHaveBeenCalledWith(URL, { next: { revalidate: 3600 } })
  })

  it('throws when PORTFOLIO_DATA_URL is not set', async () => {
    vi.stubEnv('PORTFOLIO_DATA_URL', '')
    mockFetch(fakePortfolioData)
    await expect(loadPortfolioData()).rejects.toThrow('PORTFOLIO_DATA_URL is not set')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('throws when the response is not ok', async () => {
    mockFetch({ error: 'Not found' }, 404)
    await expect(loadPortfolioData()).rejects.toThrow('404')
  })

  it('throws when the data has the wrong shape', async () => {
    mockFetch({ developer: { name: 'Only a name' } })
    await expect(loadPortfolioData()).rejects.toThrow()
  })
})

describe('getProjectBySlug', () => {
  it('returns a project when the slug matches', () => {
    expect(getProjectBySlug(fakePortfolioData, 'demo-app')?.name).toBe('Demo App')
  })

  it('returns undefined for an unknown slug', () => {
    expect(getProjectBySlug(fakePortfolioData, 'nonexistent')).toBeUndefined()
  })
})
