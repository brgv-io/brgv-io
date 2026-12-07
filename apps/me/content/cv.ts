// The CV as data. The page at / and the printable CV at /cv are both drawn from this file, so they never disagree.
// The voice has no subject: no "I", no "we" (brand words, page 3; for the CV too, decided 2026-12-08).
// Every line is a fact from the CV of September 2026 or confirmed by Bhargav. Claim exactly the part.
// The phone number is not here on purpose: this site is public. scripts/pdf.mjs adds it to the private PDF only.

export type Link = { label: string; href: string }

export type Role = {
  company: string
  title: string
  place?: string
  from: string
  to: string
  points: string[]
  stack?: string
}

export const person = {
  name: 'Bhargav Reddy V',
  role: 'Product engineer.',
  frame: 'Thinking in systems and building with agents.',
  second: 'Six years at four startups. Design systems, then agent systems.',
  place: 'Hyderabad, India',
  email: 'hiddenstack@icloud.com',
  links: [
    { label: 'me.brgv.io', href: 'https://me.brgv.io' },
    { label: 'github.com/bhargavAtgithub', href: 'https://github.com/bhargavAtgithub' },
    { label: 'linkedin.com/in/bhargav-reddy-vangara', href: 'https://www.linkedin.com/in/bhargav-reddy-vangara' },
  ] satisfies Link[],
}

export const summary =
  'Six years building products at four startups, the last three on AI products. ' +
  'Led a platform team of five at Radise: built the agent system behind Sia, and owned licensing, ' +
  'auth with roles and permissions, and system accounts on a multi-tenant platform. ' +
  'Designs the system before the code, then builds it with AI agents as the crew.'

export const now: Role = {
  company: 'Own work',
  title: 'brgv and Hyperbase',
  from: 'Nov 2026',
  to: 'Now',
  points: [
    'Making brgv: a brand, a design system with its own viewer, a logo engine and a 3D rendering engine for the web, in one TypeScript monorepo, with AI agents as the crew.',
    'Designing Hyperbase, a harness for teams of AI agents: task and run states, permissions and trust, recovery after a crash.',
  ],
  stack: 'TypeScript, Next.js, React, three.js, WebGPU, Claude Code, Codex',
}

export const work: Role[] = [
  {
    company: 'Radise India',
    title: 'Senior full stack developer',
    place: 'Hyderabad',
    from: 'Mar 2025',
    to: 'Nov 2026',
    points: [
      'Led the platform team of five, from the start.',
      'Built the agent system that Sia, Radise’s AI assistant, runs on.',
      'Owned Project Vault, and products, projects and licensing across customer companies on a multi-tenant platform.',
      'Built sign-in with Auth.js on SmartInfra Hub, with roles and permissions per customer company.',
      'Built integrations with external systems, system accounts, and notifications with their management.',
      'Moved the backend from Express to NestJS, and tuned the Next.js app for speed.',
    ],
    stack: 'Next.js, NestJS, Express, Postgres, Auth.js, TypeScript',
  },
  {
    company: 'Dataflix',
    title: 'Software engineer',
    place: 'Hyderabad',
    from: 'Oct 2023',
    to: 'Feb 2025',
    points: [
      'Designed and built GenIQ, a RAG application, front to back.',
      'Built an internal chat assistant, an alternative to ChatGPT, with Next.js, Supabase, Clerk and Auth0.',
      'Built agent apps with LangChain, LangGraph, AutoGen and Atomic Agents.',
      'Shipped on three clouds: AWS (with CDK), GCP and IBM Cloud.',
    ],
    stack: 'Python, TypeScript, React, Node.js, Ollama, AWS CDK',
  },
  {
    company: 'Hashnode',
    title: 'Software engineer',
    from: 'Sep 2022',
    to: 'Sep 2023',
    points: [
      'Worked on Neptune, the writing editor: built new blocks and shipped an AI feature inside it with OpenAI.',
      'Core team member on Hashnode’s design system.',
    ],
    stack: 'Next.js, GraphQL, Express, AWS serverless, MongoDB, ProseMirror, Tiptap',
  },
  {
    company: 'Terribly Tiny Tales',
    title: 'Software engineer, intern then full time',
    from: 'Sep 2020',
    to: 'Sep 2022',
    points: [
      'Built Fambase’s whole front end from scratch as an intern, then led front end, with a hand in system design and the backend.',
      'Built the audio player for a Paytm mini-app of stories under 120 words.',
    ],
    stack: 'Next.js, Express, MySQL',
  },
]

export const projects: { name: string; when: string; text: string }[] = [
  {
    name: 'NOI',
    when: 'Apr 2026 – Nov 2026',
    text: 'Every change, by a person or an AI agent, is proposed, checked and approved before it is real: a registry, rules, sign-in and roles, a design system. Rust services, Next.js, Postgres, passkeys and Cedar policies. Designed it and directed the agents that wrote it.',
  },
  {
    name: 'vibe-check',
    when: 'Jun 2026',
    text: 'Agent skills that let people who do not code set up, ship and roll back a Next.js site safely. Published on GitHub.',
  },
]

export const skills: { label: string; items: string }[] = [
  { label: 'Languages', items: 'TypeScript, JavaScript, Python' },
  { label: 'Product', items: 'React, Next.js, Node.js, NestJS, Express, GraphQL, Tailwind CSS' },
  { label: 'Data and cloud', items: 'Postgres, MongoDB, MySQL, Supabase, AWS (CDK, serverless), GCP' },
  { label: 'AI', items: 'Agent systems, RAG, LangChain, LangGraph, AutoGen, Claude Code and Codex as a crew' },
  { label: 'Editors and design', items: 'ProseMirror, Tiptap, design systems, Figma' },
]

export const education = {
  degree: 'B.Tech in Computer Science (Hons.)',
  school: 'Lovely Professional University, Jalandhar',
  from: '2017',
  to: '2021',
}

export const languages = 'English, Hindi, Telugu, some French'

export const outside = 'Sketching, Figma, video editing in DaVinci Resolve, Blender, the ukulele'
