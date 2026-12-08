import type { CSSProperties, ReactNode } from 'react'
import { education, languages, now, outside, person, projects, skills, summary, work, type Role } from '@/content/cv'

const DOTS = ['var(--blue)', 'var(--red)', 'var(--green)', 'var(--violet)']

/** A section with its label; the label's dot takes the next letter colour, so the four run in the name's order. */
export function Section({ label, index, children, className }: { label: string; index: number; children: ReactNode; className?: string }) {
  return (
    <section className={className} style={{ '--dot': DOTS[index % 4] } as CSSProperties}>
      <h2 className="label">{label}</h2>
      <div className="section-body">{children}</div>
    </section>
  )
}

export function Entry({ role }: { role: Role }) {
  return (
    <article className="entry">
      <div className="meta">
        <h3 className="company">{role.company}</h3>
        <span className="mono">{role.from} – {role.to}</span>
      </div>
      <p className="mono">{role.title}{role.place ? ` · ${role.place}` : ''}</p>
      {role.lead && <p className="lead">{role.lead}</p>}
      <ul className="points">
        {role.points.map(p => <li key={p}>{p}</li>)}
      </ul>
      {role.stack && <p className="stack">{role.stack}</p>}
    </article>
  )
}

/** The jobs as steps, newest first: each company's logo on a white tile, joined to the next by a line. */
export function Stepper({ roles }: { roles: Role[] }) {
  return (
    <ol className="stepper">
      {roles.map(r => (
        <li key={r.company} className="step">
          <span className="node" aria-hidden>
            {r.logo && <img src={r.logo.src} alt="" style={r.logo.pad === undefined ? undefined : ({ '--pad': `${r.logo.pad * 100}%` } as CSSProperties)} />}
          </span>
          <Entry role={r} />
        </li>
      ))}
    </ol>
  )
}

/** Who, and how to reach them. `phone` is only ever passed for the private PDF. */
export function Head({ phone }: { phone?: string }) {
  return (
    <header className="head">
      <h1 className="name">{person.name}</h1>
      <p className="role">{person.role} {person.frame}</p>
      <p className="second">{person.second}</p>
      <p className="links">
        <span>{person.place}</span>
        <a href={`mailto:${person.email}`}>{person.email}</a>
        <span data-phone>{phone}</span>
        {person.links.map(l => <a key={l.href} href={l.href}>{l.label}</a>)}
      </p>
    </header>
  )
}

export function Body() {
  let i = 0
  return (
    <>
      <Section label="In short" index={i++}><p className="summary">{summary}</p></Section>
      <Section label="Now" index={i++}><Entry role={now} /></Section>
      <Section label="Work" index={i++} className="work">
        <Stepper roles={work} />
      </Section>
      <Section label="Own projects" index={i++}>
        {projects.map(p => (
          <article key={p.name} className="entry">
            <div className="meta"><h3 className="company">{p.name}</h3><span className="mono">{p.when}</span></div>
            <p>{p.text}</p>
          </article>
        ))}
      </Section>
      <Section label="Skills" index={i++}>
        <dl className="skills">
          {skills.map(s => (
            <div key={s.label}><dt className="mono">{s.label}</dt><dd>{s.items}</dd></div>
          ))}
        </dl>
      </Section>
      <Section label="Education" index={i++}>
        <div className="meta"><h3 className="company">{education.degree}</h3><span className="mono">{education.from} – {education.to}</span></div>
        <p className="mono">{education.school}</p>
      </Section>
      <Section label="Also" index={i++}>
        <dl className="skills">
          <div><dt className="mono">Languages</dt><dd>{languages}</dd></div>
          <div><dt className="mono">Outside work</dt><dd>{outside}</dd></div>
        </dl>
      </Section>
    </>
  )
}
