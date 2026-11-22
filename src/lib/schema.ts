import { z } from 'zod/v4'

export const MAX_MESSAGES = 20
export const MAX_TEXT_LENGTH = 1000
export const MAX_PARTS = 5
export const MAX_ID_LENGTH = 100

const textPart = z.object({
  type: z.literal('text'),
  text: z.string().min(1).max(MAX_TEXT_LENGTH)
})

const message = z.object({
  id: z.string().max(MAX_ID_LENGTH),
  // 'system' is never accepted from the client
  role: z.enum(['user', 'assistant']),
  parts: z.array(textPart).min(1).max(MAX_PARTS)
})

export const chatRequestSchema = z.object({
  messages: z.array(message).min(1).max(MAX_MESSAGES),
  mode: z.enum(['general', 'project']).default('general'),
  projectId: z.string().max(MAX_ID_LENGTH).optional()
})

export type ChatRequest = z.infer<typeof chatRequestSchema>
export type ChatMode = ChatRequest['mode']
