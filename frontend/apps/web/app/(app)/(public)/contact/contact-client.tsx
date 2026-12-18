'use client'

import { cn } from '@workspace/ui/lib/utils'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Linkedin,
  type LucideIcon,
  Mail,
  MapPin,
  Twitter,
} from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useId, useState } from 'react'
import {
  CONTACT,
  Container,
  Eyebrow,
  FOOTER,
  headingClass,
  IconChip,
  SiteShell,
} from '@/features/home'

const SOCIAL_ICONS: Record<(typeof FOOTER.social)[number]['platform'], LucideIcon> = {
  twitter: Twitter,
  linkedin: Linkedin,
}

const fieldClass =
  'w-full rounded-xl border border-zinc-200 bg-white px-4 text-base text-pz-ink outline-none transition-colors duration-200 placeholder:text-zinc-400 hover:border-zinc-300 focus:border-[var(--pz-accent)] focus:ring-4 focus:ring-[var(--pz-accent-tint)]'

export function ContactClient() {
  return (
    <SiteShell footerCta={false}>
      <section className="pt-12 pb-16 sm:pt-20 sm:pb-24">
        <Container className="grid items-start gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <div className="lg:pt-4">
            <Eyebrow>{CONTACT.eyebrow}</Eyebrow>
            <h1 className={cn(headingClass, 'mt-3 text-[2.5rem] sm:text-5xl lg:text-[56px]')}>
              {CONTACT.headlineStart} <IconChip icon={Mail} />{' '}
              <span className="text-[var(--pz-accent)]">{CONTACT.headlineHighlight}</span>
            </h1>
            <p className="mt-4 max-w-[440px] text-base text-zinc-500 leading-relaxed sm:text-lg">
              {CONTACT.subheadline}
            </p>

            <ul className="mt-10 space-y-3">
              <InfoRow icon={Mail} label="Email us">
                <a
                  href={`mailto:${CONTACT.email}`}
                  className="font-medium text-pz-ink underline-offset-4 hover:text-[var(--pz-accent)] hover:underline"
                >
                  {CONTACT.email}
                </a>
              </InfoRow>
              <InfoRow icon={Clock} label="Response time">
                <span className="font-medium text-pz-ink">{CONTACT.responseTime}</span>
              </InfoRow>
              <InfoRow icon={MapPin} label="Based in">
                <span className="font-medium text-pz-ink">{CONTACT.location}</span>
              </InfoRow>
            </ul>

            <div className="mt-8 flex items-center gap-3">
              <span className="text-sm text-zinc-500">Follow along</span>
              <ul className="flex gap-2">
                {FOOTER.social.map((item) => {
                  const Icon = SOCIAL_ICONS[item.platform]
                  return (
                    <li key={item.platform}>
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={item.label}
                        className="flex size-11 items-center justify-center rounded-full border border-zinc-200 bg-white text-pz-ink transition-colors duration-200 hover:bg-pz-ink hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]"
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </a>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>

          <div className="rounded-[28px] bg-zinc-100 p-2 sm:p-6">
            <div className="rounded-[24px] bg-[linear-gradient(135deg,var(--pz-accent-muted),#e4e4e7_45%,var(--pz-accent-gold))] p-[1.5px] shadow-[0_24px_48px_-24px_rgba(19,19,19,0.25)]">
              <div className="rounded-[22.5px] bg-white p-5 sm:p-8">
                <ContactForm />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="pb-8">
        <Container className="grid gap-3 sm:grid-cols-2">
          <ShortcutCard
            href="/pricing"
            title="Compare plans"
            description="See what each plan includes, from Free to Enterprise."
          />
          <ShortcutCard
            href="/register"
            title="Start monitoring free"
            description="No credit card required. Set up your first page in under a minute."
          />
        </Container>
      </section>
    </SiteShell>
  )
}

function InfoRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: string
  children: ReactNode
}) {
  return (
    <li className="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--pz-accent-tint)] text-[var(--pz-accent)]">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] text-zinc-500">{label}</span>
        <span className="block truncate text-[15px]">{children}</span>
      </span>
    </li>
  )
}

function ShortcutCard({
  href,
  title,
  description,
}: {
  href: string
  title: string
  description: string
}) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between gap-4 rounded-2xl bg-zinc-50 p-6 transition-colors duration-200 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]"
    >
      <span>
        <span className="block font-medium text-[17px] text-pz-ink tracking-tight">{title}</span>
        <span className="mt-1 block text-[15px] text-zinc-500">{description}</span>
      </span>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-pz-ink transition-colors duration-200 group-hover:bg-pz-ink group-hover:text-white">
        <ArrowUpRight className="size-4" aria-hidden="true" />
      </span>
    </Link>
  )
}

function ContactForm() {
  const [topic, setTopic] = useState<string>(CONTACT.topics[0])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('')
  const [message, setMessage] = useState('')
  const [opened, setOpened] = useState(false)
  const id = useId()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const subject = encodeURIComponent(`[${topic}] Message from ${name}`)
    const lines = [
      `Name: ${name}`,
      `Email: ${email}`,
      company ? `Company: ${company}` : null,
      `Topic: ${topic}`,
      '',
      message,
    ].filter((line) => line !== null)
    const body = encodeURIComponent(lines.join('\n'))
    window.open(`mailto:${CONTACT.email}?subject=${subject}&body=${body}`, '_self')
    setOpened(true)
  }

  if (opened) {
    return (
      <div className="flex flex-col items-center py-10 text-center" aria-live="polite">
        <span className="flex size-14 items-center justify-center rounded-full bg-[var(--pz-accent-tint)] text-[var(--pz-accent)]">
          <Check className="size-7" aria-hidden="true" />
        </span>
        <h2 className="mt-5 font-medium text-pz-ink text-xl tracking-tight">
          Your message is ready to send
        </h2>
        <p className="mt-2 max-w-[360px] text-[15px] text-zinc-500 leading-relaxed">
          We opened your email app with everything filled in. Press send there and we’ll reply
          within one business day.
        </p>
        <p className="mt-4 text-[14px] text-zinc-500">
          Nothing opened? Write to{' '}
          <a
            href={`mailto:${CONTACT.email}`}
            className="font-medium text-pz-ink underline underline-offset-4"
          >
            {CONTACT.email}
          </a>
        </p>
        <button
          type="button"
          onClick={() => {
            setOpened(false)
            setName('')
            setEmail('')
            setCompany('')
            setMessage('')
          }}
          className="mt-6 inline-flex h-11 cursor-pointer items-center rounded-full border border-zinc-200 px-5 font-medium text-[15px] text-pz-ink transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)]"
        >
          Write another message
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <fieldset>
        <legend className="mb-3 font-medium text-[15px] text-pz-ink">What can we help with?</legend>
        <div className="flex flex-wrap gap-2">
          {CONTACT.topics.map((item) => {
            const inputId = `${id}-topic-${item}`
            const checked = topic === item
            return (
              <div key={item}>
                <input
                  id={inputId}
                  type="radio"
                  name={`${id}-topic`}
                  value={item}
                  checked={checked}
                  onChange={() => setTopic(item)}
                  className="peer sr-only"
                />
                <label
                  htmlFor={inputId}
                  className={cn(
                    'inline-flex h-10 cursor-pointer items-center rounded-full border px-4 text-sm transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--pz-accent)] peer-focus-visible:ring-offset-2',
                    checked
                      ? 'border-pz-ink bg-pz-ink text-white'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-pz-ink'
                  )}
                >
                  {item}
                </label>
              </div>
            )
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-name`} label="Your name">
          <input
            id={`${id}-name`}
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Smith"
            className={cn(fieldClass, 'h-12')}
          />
        </Field>
        <Field id={`${id}-email`} label="Work email">
          <input
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jane@company.com"
            className={cn(fieldClass, 'h-12')}
          />
        </Field>
      </div>

      <Field id={`${id}-company`} label="Company" hint="Optional">
        <input
          id={`${id}-company`}
          type="text"
          autoComplete="organization"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Acme Inc."
          className={cn(fieldClass, 'h-12')}
        />
      </Field>

      <Field id={`${id}-message`} label="Message">
        <textarea
          id={`${id}-message`}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us what you’d like to monitor or ask about."
          className={cn(fieldClass, 'min-h-[150px] resize-y py-3')}
        />
      </Field>

      <div>
        <button
          type="submit"
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-pz-ink font-medium text-[15px] text-white transition-colors duration-200 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)] focus-visible:ring-offset-2"
        >
          Send message
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
        <p className="mt-3 text-center text-[13px] text-zinc-500">
          This opens your email app with your message ready to send.
        </p>
      </div>
    </form>
  )
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-baseline justify-between text-[15px]">
        <span className="font-medium text-pz-ink">{label}</span>
        {hint && <span className="text-[13px] text-zinc-400">{hint}</span>}
      </label>
      {children}
    </div>
  )
}
