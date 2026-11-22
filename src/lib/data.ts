import { portfolioDataSchema, type PortfolioData, type PortfolioProject } from '@/lib/schema'

const REVALIDATE_SECONDS = 3600

// Next.js Data Cache option; typed here so it compiles without Next's global fetch types
const FETCH_OPTIONS: RequestInit & { next: { revalidate: number } } = {
  next: { revalidate: REVALIDATE_SECONDS }
}

/** Loads portfolio content from the consuming site. Throws if it is missing or invalid. */
export const loadPortfolioData = async (): Promise<PortfolioData> => {
  const url = process.env.PORTFOLIO_DATA_URL
  if (!url) throw new Error('PORTFOLIO_DATA_URL is not set')

  const res = await fetch(url, FETCH_OPTIONS)
  if (!res.ok) throw new Error(`Portfolio data request failed with status ${res.status}`)

  return portfolioDataSchema.parse(await res.json())
}

export const getProjectBySlug = (data: PortfolioData, slug: string): PortfolioProject | undefined =>
  data.projects.find(p => p.slug === slug)
