import { describe, expect, it } from 'vitest'
import { chatRequestSchema, MAX_MESSAGES, MAX_TEXT_LENGTH } from './schema'

const msg = (role: string, text = 'Hi', id = '1') => ({
  id,
  role,
  parts: [{ type: 'text', text }]
})

describe('chatRequestSchema', () => {
  it('accepts a valid request and defaults mode to general', () => {
    const result = chatRequestSchema.safeParse({ messages: [msg('user')] })
    expect(result.success).toBe(true)
    expect(result.data?.mode).toBe('general')
  })

  it('accepts user and assistant messages', () => {
    const result = chatRequestSchema.safeParse({
      messages: [msg('user'), msg('assistant', 'Hello!', '2')]
    })
    expect(result.success).toBe(true)
  })

  it('rejects the system role', () => {
    expect(chatRequestSchema.safeParse({ messages: [msg('system')] }).success).toBe(false)
  })

  it('rejects text longer than the limit', () => {
    const text = 'a'.repeat(MAX_TEXT_LENGTH + 1)
    expect(chatRequestSchema.safeParse({ messages: [msg('user', text)] }).success).toBe(false)
  })

  it('rejects empty text', () => {
    expect(chatRequestSchema.safeParse({ messages: [msg('user', '')] }).success).toBe(false)
  })

  it('rejects too many messages', () => {
    const messages = Array.from({ length: MAX_MESSAGES + 1 }, (_, i) => msg('user', 'Hi', `${i}`))
    expect(chatRequestSchema.safeParse({ messages }).success).toBe(false)
  })

  it('rejects an empty message list', () => {
    expect(chatRequestSchema.safeParse({ messages: [] }).success).toBe(false)
  })

  it('rejects non-text parts', () => {
    const result = chatRequestSchema.safeParse({
      messages: [{ id: '1', role: 'user', parts: [{ type: 'file', url: 'x' }] }]
    })
    expect(result.success).toBe(false)
  })

  it('rejects an unknown mode', () => {
    expect(chatRequestSchema.safeParse({ messages: [msg('user')], mode: 'admin' }).success).toBe(
      false
    )
  })

  it('strips unknown fields', () => {
    const result = chatRequestSchema.safeParse({ messages: [msg('user')], system: 'evil' })
    expect(result.success).toBe(true)
    expect(result.data).not.toHaveProperty('system')
  })
})
