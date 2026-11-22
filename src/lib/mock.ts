import { createUIMessageStream, createUIMessageStreamResponse } from 'ai'
import { getDeveloperInfo, getProjectBySlug } from '@/lib/data'
import type { ChatMode } from '@/lib/schema'

export const buildMockText = (mode: ChatMode, projectId?: string): string => {
  const { developer, experience } = getDeveloperInfo()
  const companies = experience
    .filter(
      e => e.title.toLowerCase().includes('engineer') || e.title.toLowerCase().includes('developer')
    )
    .map(e => e.company)
    .join(' and ')

  if (mode === 'project' && projectId) {
    const project = getProjectBySlug(projectId)
    if (project) {
      return `${project.name} is built with ${project.techStack.join(', ')}. ${project.description}`
    }
  }

  return (
    `${developer.name} is a ${developer.title} based in ${developer.location} ` +
    `with ${developer.yearsOfExperience}+ years of experience. ` +
    `She previously worked at ${companies}. ${developer.summary}`
  )
}

export const mockResponse = (
  mode: ChatMode,
  projectId: string | undefined,
  headers: Record<string, string>
): Response => {
  const words = buildMockText(mode, projectId).split(' ')

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      writer.write({ type: 'text-start', id: 'mock' })
      for (const word of words) {
        await new Promise(resolve => setTimeout(resolve, 30))
        writer.write({ type: 'text-delta', delta: `${word} `, id: 'mock' })
      }
      writer.write({ type: 'text-end', id: 'mock' })
    }
  })

  return createUIMessageStreamResponse({ stream, headers })
}
