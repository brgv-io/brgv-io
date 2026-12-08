// The CV as data. The page at / and the printable CV at /cv are both drawn from this file, so they never disagree.
// The voice has no subject: no "I", no "we" (brand words, page 3; for the CV too, decided 2026-12-08).
// Every line is a fact from the CV of September 2026 or confirmed by Bhargav. Claim exactly the part.
// The phone number is not here on purpose: this site is public. scripts/pdf.mjs adds it to the private PDF only.

export type Link = { label: string; href: string }

/** A company's own logo, from public/logos; `pad` is the space around it on its white tile, as a share of the tile. */
export type Logo = { src: string; pad?: number }

export type Role = {
  company: string
  /** One line of what the role came to, read before the detail. */
  lead?: string
  logo?: Logo
  title: string
  place?: string
  from: string
  to: string
  points: string[]
  stack?: string
}

export const person = {
  name: 'Bhargav Reddy V',
  role: 'Senior full stack developer.',
  // The brand line now sits on its own line under the headline (as `second`), decided 2026-12-08; `frame` is left empty so the headline stands alone.
  frame: '',
  second: 'Thinking in systems; building with agents.',
  place: 'Hyderabad, India',
  email: 'hiddenstack@icloud.com',
  links: [
    { label: 'me.brgv.io', href: 'https://me.brgv.io' },
    { label: 'github.com/bhargavAtgithub', href: 'https://github.com/bhargavAtgithub' },
    { label: 'linkedin.com/in/bhargav-reddy-vangara', href: 'https://www.linkedin.com/in/bhargav-reddy-vangara' },
  ] satisfies Link[],
}

export const summary =
  'The engineer behind the platform at Radise. Led the team that built its multi-tenant core, the ground every ' +
  'customer company runs on, and built the agent system behind Sia, the company’s AI assistant. Earlier work ' +
  'includes GenIQ, a RAG product at Dataflix; Neptune, Hashnode’s writing editor; and Fambase’s front end, built ' +
  'from scratch as an intern. Today every system is designed first and built with AI agents as the crew.'

export const now: Role = {
  company: 'Own work',
  lead: 'A system of systems, and the harness that runs on it.',
  title: 'brgv and Hyperbase',
  from: 'Nov 2026',
  to: 'Now',
  points: [
    'brgv: a personal brand designed as a system of systems, built for people and agents. The first personal space Hyperbase is built around.',
    'Hyperbase: an open-source harness designed around personal spaces, autonomous by default, stepping in only when a decision truly belongs to you. Evaluation-driven pipelines keep refining it to be more personal, more efficient and more aligned with how you work.',
  ],
  stack: 'TypeScript, Rust, Next.js, React, React Native, three.js, WebGPU, Claude Code, Codex',
}

export const work: Role[] = [
  {
    company: 'Radise India',
    lead: 'Led the platform team that built Radise’s multi-tenant core, and the agents behind Sia.',
    logo: { src: '/logos/radise.svg', pad: 0.1 },
    title: 'Senior full stack developer',
    place: 'Hyderabad',
    from: 'Mar 2025',
    to: 'Nov 2026',
    points: [
      'Sia: Radise’s AI assistant. Its agents searched each customer company’s data within the user’s own permissions to answer questions, review data and surface insights.',
      'Licensing: licence management for every customer company’s products and projects.',
      'Sign-in and access: authentication for SmartInfra Hub on Auth.js, with roles and permissions each customer company sets for itself.',
      'Project Vault: one file store and explorer for all projects, on Azure Blob Storage.',
      'Notifications: notification management for the platform, with integrations to outside systems and system accounts, each with the controls to manage them.',
      'Moved the backend from Express to NestJS, and legacy LabVIEW and .NET projects with it, for modular code, tighter security and structured logging.',
      'Cut load times on Mapbox-heavy pages from 8–10 seconds to 2–3, with static generation, incremental regeneration and server-side caching in Next.js.',
    ],
    stack: 'Next.js, NestJS, Express, Postgres, Auth.js, Azure Blob Storage, Mapbox, TypeScript',
  },
  {
    company: 'Dataflix',
    lead: 'AI products from RAG to agents, built for clients and for Dataflix itself.',
    logo: { src: '/logos/dataflix.png', pad: 0.18 },
    title: 'Software engineer',
    place: 'Hyderabad',
    from: 'Oct 2023',
    to: 'Feb 2025',
    points: [
      'GenIQ: a RAG application, designed and built front to back.',
      'A clinical assistant on IBM Watson that wrote into an editor through structured JSON outputs.',
      'An in-house alternative to ChatGPT, on Next.js, Supabase, Clerk and Auth0.',
      'Agent apps on LangChain, LangGraph, AutoGen and Atomic Agents, shipped on AWS with CDK, GCP and IBM Cloud.',
    ],
    stack: 'Python, TypeScript, React, Node.js, LangChain, LangGraph, IBM Watson, Ollama, AWS CDK',
  },
  {
    company: 'Hashnode',
    lead: 'Neptune, the editor Hashnode’s writers write in, and the design system under it.',
    logo: { src: '/logos/hashnode.svg', pad: 0.22 },
    title: 'Software engineer',
    from: 'Sep 2022',
    to: 'Sep 2023',
    points: [
      'Neptune: Hashnode’s writing editor, on Tiptap. Built its foundational blocks and brought OpenAI into the writing flow.',
      'Publishing: worked closely on the path from editor to published article, on Next.js with incremental static regeneration.',
      'Design system: on the core team that built Hashnode’s, working closely with design.',
    ],
    stack: 'Next.js, GraphQL, Express, AWS serverless, MongoDB, ProseMirror, Tiptap',
  },
  {
    company: 'Terribly Tiny Tales',
    lead: 'Fambase’s front end, built from nothing as an intern, then led.',
    logo: { src: '/logos/ttt.png', pad: 0 },
    title: 'Software engineer, intern then full time',
    from: 'Sep 2020',
    to: 'Sep 2022',
    points: [
      'Fambase: a home for writers and storytellers. Built its whole front end from scratch as an intern, then led it, with a hand in system design and the backend.',
      'Built and maintained its writing editor, with custom plugins on ProseMirror.',
      'The audio player for a Paytm mini-app of stories told in under 120 words.',
    ],
    stack: 'Next.js, ProseMirror, Express, MySQL',
  },
]

export const projects: { name: string; when: string; text: string }[] = [
  {
    name: 'NOI',
    when: 'Apr 2026 – Nov 2026',
    text: 'An infrastructure where nothing changes without consent: every change, by a person or an AI agent, is proposed, checked and approved before it is real. Built on Rust services, Next.js, Postgres, passkeys and Cedar policies. Designed end to end, with AI agents writing the code under direction.',
  },
  {
    name: 'vibe-check',
    when: 'Jun 2026',
    text: 'Agent skills that let people who don’t code set up, ship and roll back a Next.js site, safely. Public on GitHub.',
  },
]

export const skills: { label: string; items: string }[] = [
  { label: 'Languages', items: 'TypeScript, JavaScript, Python, Rust' },
  { label: 'Web and backend', items: 'React, Next.js, Node.js, NestJS, Express, GraphQL, Tailwind CSS' },
  { label: 'Data and cloud', items: 'Postgres, MongoDB, MySQL, Supabase, AWS (CDK, serverless), GCP, Azure Blob Storage' },
  { label: 'AI and agents', items: 'Agent systems, RAG, LangChain, LangGraph, AutoGen, Claude Code and Codex as a crew' },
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
