import { z } from 'zod/v4'

export const MAX_MESSAGES = 20
export const MAX_TEXT_LENGTH = 1000
// Previous answers sent back by useChat; maxOutputTokens (600) is roughly 2,500 characters
export const MAX_ASSISTANT_TEXT_LENGTH = 4000
export const MAX_PARTS = 5
export const MAX_ID_LENGTH = 100

const id = z.string().max(MAX_ID_LENGTH)

const userMessage = z.object({
  id,
  role: z.literal('user'),
  parts: z
    .array(z.object({ type: z.literal('text'), text: z.string().min(1).max(MAX_TEXT_LENGTH) }))
    .min(1)
    .max(MAX_PARTS)
})

const assistantTextPart = z.object({
  type: z.literal('text'),
  text: z.string().max(MAX_ASSISTANT_TEXT_LENGTH)
})

// The AI SDK adds a 'step-start' marker to every assistant message
const stepStartPart = z.object({ type: z.literal('step-start') })

const assistantMessage = z
  .object({
    id,
    role: z.literal('assistant'),
    parts: z
      .array(z.discriminatedUnion('type', [assistantTextPart, stepStartPart]))
      .min(1)
      .max(MAX_PARTS)
  })
  .transform(message => ({
    ...message,
    // Only non-empty text reaches the model
    parts: message.parts.flatMap(part =>
      part.type === 'text' && part.text.length > 0 ? [{ type: part.type, text: part.text }] : []
    )
  }))

// 'system' is never accepted from the client
const message = z.union([userMessage, assistantMessage])

export const chatRequestSchema = z.object({
  messages: z
    .array(message)
    .min(1)
    .max(MAX_MESSAGES)
    // Drop assistant messages left empty, e.g. an interrupted answer
    .transform(messages => messages.filter(m => m.parts.length > 0)),
  mode: z.enum(['general', 'project']).default('general'),
  projectId: z.string().max(MAX_ID_LENGTH).optional()
})

export type ChatRequest = z.infer<typeof chatRequestSchema>
export type ChatMode = ChatRequest['mode']

// Portfolio content loaded from the consuming site (PORTFOLIO_DATA_URL)
const skillCategory = z.object({
  title: z.string(),
  skills: z.array(z.string())
})

const developer = z.object({
  name: z.string(),
  title: z.string(),
  location: z.string(),
  bio: z.string(),
  summary: z.string(),
  skills: z.array(skillCategory),
  yearsOfExperience: z.number(),
  contacts: z.object({
    email: z.string(),
    github: z.string(),
    linkedin: z.string()
  })
})

const experience = z.object({
  company: z.string(),
  title: z.string(),
  period: z.string(),
  description: z.string(),
  highlights: z.array(z.string())
})

const education = z.object({
  institution: z.string(),
  degree: z.string(),
  period: z.string(),
  description: z.string().optional()
})

const project = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  techStack: z.array(z.string()),
  details: z.array(z.string()).optional(),
  githubUrl: z.string().optional(),
  liveUrl: z.string().optional()
})

export const portfolioDataSchema = z.object({
  developer,
  experience: z.array(experience),
  education: z.array(education),
  projects: z.array(project)
})

export type PortfolioData = z.infer<typeof portfolioDataSchema>
export type PortfolioProject = PortfolioData['projects'][number]
