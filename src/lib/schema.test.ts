import { describe, expect, it } from 'vitest'
import {
  chatRequestSchema,
  MAX_ASSISTANT_TEXT_LENGTH,
  MAX_MESSAGES,
  MAX_TEXT_LENGTH
} from './schema'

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

  it('accepts a follow-up with an assistant step-start part and drops it', () => {
    const result = chatRequestSchema.safeParse({
      messages: [
        msg('user'),
        {
          id: '2',
          role: 'assistant',
          parts: [{ type: 'step-start' }, { type: 'text', text: 'Hello!', state: 'done' }]
        },
        msg('user', 'And?', '3')
      ]
    })
    expect(result.success).toBe(true)
    expect(result.data?.messages[1]?.parts).toEqual([{ type: 'text', text: 'Hello!' }])
  })

  it('accepts assistant text longer than the user limit', () => {
    const text = 'a'.repeat(MAX_TEXT_LENGTH + 500)
    const result = chatRequestSchema.safeParse({
      messages: [msg('user'), msg('assistant', text, '2'), msg('user', 'Next', '3')]
    })
    expect(result.success).toBe(true)
  })

  it('rejects assistant text longer than the assistant limit', () => {
    const text = 'a'.repeat(MAX_ASSISTANT_TEXT_LENGTH + 1)
    const result = chatRequestSchema.safeParse({
      messages: [msg('user'), msg('assistant', text, '2')]
    })
    expect(result.success).toBe(false)
  })

  it('rejects a step-start part in a user message', () => {
    const result = chatRequestSchema.safeParse({
      messages: [{ id: '1', role: 'user', parts: [{ type: 'step-start' }] }]
    })
    expect(result.success).toBe(false)
  })

  it('rejects other part types in assistant messages', () => {
    const result = chatRequestSchema.safeParse({
      messages: [
        msg('user'),
        { id: '2', role: 'assistant', parts: [{ type: 'tool-call', input: {} }] }
      ]
    })
    expect(result.success).toBe(false)
  })

  it('drops assistant messages with no text', () => {
    const result = chatRequestSchema.safeParse({
      messages: [
        msg('user'),
        { id: '2', role: 'assistant', parts: [{ type: 'step-start' }] },
        msg('user', 'Again', '3')
      ]
    })
    expect(result.success).toBe(true)
    expect(result.data?.messages.map(m => m.role)).toEqual(['user', 'user'])
  })
})
