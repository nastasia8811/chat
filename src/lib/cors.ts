const getAllowedOrigins = (): string[] =>
  (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)

export const isAllowedOrigin = (origin: string | null): origin is string =>
  !!origin && getAllowedOrigins().includes(origin)

export const corsHeaders = (origin: string | null): Record<string, string> =>
  isAllowedOrigin(origin)
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin'
      }
    : { Vary: 'Origin' }
