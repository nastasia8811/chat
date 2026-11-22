import type { PortfolioData } from '@/lib/schema'

/** Small fake dataset for tests and mock mode. Real content comes from PORTFOLIO_DATA_URL. */
export const fakePortfolioData: PortfolioData = {
  developer: {
    name: 'Jane Doe',
    title: 'Full-Stack Engineer',
    location: 'Hamburg, Germany',
    bio: 'Builds fast, accessible web apps.',
    summary: 'Full-Stack Engineer working with React, Next.js and Node.js.',
    skills: [
      { title: 'Frontend', skills: ['React', 'TypeScript'] },
      { title: 'Backend', skills: ['Node.js', 'PostgreSQL'] }
    ],
    yearsOfExperience: 3,
    contacts: {
      email: 'jane@example.com',
      github: 'https://github.com/example',
      linkedin: 'https://www.linkedin.com/in/example'
    }
  },
  experience: [
    {
      company: 'Acme',
      title: 'Frontend Engineer',
      period: '2022 - 2024',
      description: 'SaaS platform.',
      highlights: ['Built UI components']
    }
  ],
  education: [{ institution: 'Example University', degree: 'BSc', period: '2015 - 2019' }],
  projects: [
    {
      slug: 'demo-app',
      name: 'Demo App',
      description: 'A demo project.',
      techStack: ['Next.js', 'TypeScript'],
      details: ['Streams answers in real time'],
      liveUrl: 'https://demo.example'
    },
    {
      slug: 'side-project',
      name: 'Side Project',
      description: 'Another project.',
      techStack: ['React']
    }
  ]
}
