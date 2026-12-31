'use client'

import type { CSSProperties, ReactNode } from 'react'

import styles from './about-card.module.css'
import { CommitHeatmap } from './CommitHeatmap'
import { iconClass, iconForSection } from './icons'
import type {
  AboutCardData,
  AboutDevice,
  AboutLink,
  AboutSection,
} from './types'
import { useCardLighting } from './useCardLighting'

const external = (href?: string) => Boolean(href && /^https?:/i.test(href))

function Glyph({ name, className }: { name: string; className?: string }) {
  return <i className={`${name} ${className || ''}`} aria-hidden />
}

function IdentityCard({
  identity,
}: {
  identity: NonNullable<AboutCardData['identity']>
}) {
  const initial = identity.name.trim().slice(0, 1) || '?'
  const account = identity.handle?.trim().replace(/^@/, '').toLowerCase()
  return (
    <article className={`${styles.card} ${styles.identity}`}>
      {account && <CommitHeatmap account={account} />}
      <div className={styles.avatar}>
        {identity.avatar ? (
          <img src={identity.avatar} alt={`${identity.name}的头像`} />
        ) : (
          <span className={styles.fallback}>{initial}</span>
        )}
      </div>
      <div className={styles.identityCopy}>
        {identity.handle ? (
          <p className={styles.handle}>
            <span aria-hidden="true">{'//'}</span>
            {identity.handle}
          </p>
        ) : null}
        <h3>{identity.name}</h3>
        {identity.bio ? <p className={styles.motto}>{identity.bio}</p> : null}
        {identity.facts.length > 0 ? (
          <dl className={styles.facts}>
            {identity.facts.map((fact) => (
              <div key={`${fact.label}-${fact.value}`}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </article>
  )
}

const languageLogos = new Set([
  'bash',
  'c',
  'cpp',
  'csharp',
  'go',
  'java',
  'javascript',
  'kotlin',
  'python',
  'rust',
  'sh',
  'smali',
  'swift',
  'typescript',
])

function LanguageIcon({ label }: { label: string }) {
  const language = label.trim().toLowerCase()
  const logo = language.replace('++', 'pp').replace('#', 'sharp')
  return (
    <svg width="1em" height="1em" aria-hidden focusable="false">
      <use
        href={`/about-card/languages.svg#${languageLogos.has(logo) ? logo : 'code'}`}
      />
    </svg>
  )
}

function DeviceIcon({ item }: { item: AboutDevice }) {
  if (/^(?:ios|ipados)$/i.test(item.label)) {
    return <Glyph name={iconClass('apple')} />
  }
  if (/^epic(?: games(?: store)?)?$/i.test(item.label)) {
    return (
      <svg width="1.1em" height="1.1em" aria-hidden focusable="false">
        <use href="/about-card/epic-games.svg#mark" />
      </svg>
    )
  }
  return <Glyph name={iconClass(item.icon, 'device')} />
}

function ItemRow({
  item,
  icon,
  className,
}: {
  item: AboutLink
  icon?: ReactNode
  className: string
}) {
  return (
    <div className={className}>
      {icon && (
        <span className={styles.deviceIcon} aria-hidden>
          {icon}
        </span>
      )}
      <span className={styles.copy}>
        <strong title={item.label}>{item.label}</strong>
        {item.detail ? <small title={item.detail}>{item.detail}</small> : null}
      </span>
      {item.href && (
        <a
          className={styles.arrow}
          href={item.href}
          aria-label={
            item.detail ? `${item.label} · ${item.detail}` : item.label
          }
          {...(external(item.href)
            ? { target: '_blank', rel: 'noreferrer noopener' }
            : {})}
        >
          <Glyph name={iconClass('arrow')} />
        </a>
      )}
    </div>
  )
}

function SectionCard({ section }: { section: AboutSection }) {
  const icon = iconForSection(section.title, section.icon, section.layout)
  const isGameList = /^(游戏|games?)$/i.test(section.title)
  const isLanguageList = /^(编程语言|programming languages?)$/i.test(
    section.title,
  )
  const columnStyle = {
    '--about-columns': isGameList ? 1 : section.columns,
    '--about-stack-columns': isGameList ? 1 : section.stackColumns,
  } as CSSProperties
  return (
    <article
      className={`${styles.card} ${styles.section}`}
      style={{ gridColumn: `span ${section.span}` }}
    >
      <div className={styles.heading}>
        <span className={styles.icon}>
          <Glyph name={icon} />
        </span>
        <div>
          <h3>{section.title}</h3>
          {section.subtitle ? <p>{section.subtitle}</p> : null}
        </div>
      </div>
      {section.layout === 'links' ? (
        <div
          className={`${styles.list} ${isGameList ? styles.games : ''}`}
          style={columnStyle}
        >
          {section.links.map((item) => (
            <ItemRow
              className={styles.item}
              key={`${item.label}-${item.detail || ''}-${item.href || ''}`}
              item={item}
              icon={isLanguageList && <LanguageIcon label={item.label} />}
            />
          ))}
        </div>
      ) : null}
      {section.layout === 'devices' ? (
        <div className={styles.devices} style={columnStyle}>
          {section.devices.map((item) => (
            <ItemRow
              className={styles.device}
              icon={
                isLanguageList ? (
                  <LanguageIcon label={item.label} />
                ) : (
                  <DeviceIcon item={item} />
                )
              }
              key={`${item.label}-${item.detail || ''}-${item.href || ''}`}
              item={item}
            />
          ))}
        </div>
      ) : null}
      {section.layout === 'skills' ? (
        <div className={styles.groups}>
          {section.groups.map((group) => (
            <section
              key={group.title || group.skills[0]?.name}
              className={styles.group}
            >
              {group.title ? <h4>{group.title}</h4> : null}
              <div className={styles.skills}>
                {group.skills.map((skill) => (
                  <div key={skill.name} className={styles.skill}>
                    <div>
                      <span>{skill.name}</span>
                      <span>{skill.value}%</span>
                    </div>
                    <span
                      className={styles.track}
                      role="progressbar"
                      aria-label={skill.name}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={skill.value}
                    >
                      <span style={{ width: `${skill.value}%` }} />
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}
      {section.layout === 'goals' ? (
        <ul
          className={`${styles.goals} ${isLanguageList ? styles.languages : ''}`}
          style={columnStyle}
        >
          {section.goals.map((goal) => (
            <li key={goal} className={styles.goal}>
              {isLanguageList && (
                <span className={styles.deviceIcon} aria-hidden>
                  <LanguageIcon label={goal} />
                </span>
              )}
              {goal}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  )
}

export function AboutCard({ data }: { data: AboutCardData }) {
  const lightingRef = useCardLighting()
  return (
    <div className={`not-prose ${styles.root}`}>
      <div ref={lightingRef} className={styles.bento}>
        {data.identity && <IdentityCard identity={data.identity} />}
        {data.sections.map((section) => (
          <SectionCard key={section.title} section={section} />
        ))}
      </div>
    </div>
  )
}
