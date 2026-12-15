import { cn } from '@workspace/ui/lib/utils'
import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'

/** Page-width wrapper shared by every home section. */
export function Container({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto w-full max-w-[1200px] px-5 sm:px-8', className)} {...props} />
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('font-medium text-[var(--pz-accent)] text-sm tracking-tight', className)}>
      {children}
    </p>
  )
}

/** Small rounded tile with an icon, sized in `em` so it scales with the heading it sits in. */
export function IconChip({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mx-[0.12em] inline-flex size-[0.92em] -translate-y-[0.06em] items-center justify-center rounded-[0.26em] border border-zinc-200 bg-white align-middle text-[var(--pz-accent)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]',
        className
      )}
    >
      <Icon className="size-[0.5em]" strokeWidth={2.25} />
    </span>
  )
}

export const headingClass =
  'text-balance font-medium text-pz-ink tracking-[-0.035em] leading-[1.08]'

export const h2Class = cn(headingClass, 'text-[2rem] sm:text-4xl lg:text-[44px]')

const buttonBase =
  'inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 font-medium text-[15px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pz-accent)] focus-visible:ring-offset-2'

const buttonVariants = {
  primary: 'bg-pz-ink text-white hover:bg-zinc-800',
  secondary: 'border border-zinc-200 bg-white text-pz-ink hover:border-zinc-300 hover:bg-zinc-50',
  ghost: 'px-3 text-zinc-600 hover:text-pz-ink',
} as const

export function ButtonLink({
  href,
  variant = 'primary',
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Link>, 'href'> & {
  href: string
  variant?: keyof typeof buttonVariants
}) {
  return (
    <Link href={href} className={cn(buttonBase, buttonVariants[variant], className)} {...props}>
      {children}
    </Link>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'font-extrabold font-logo text-[22px] text-[var(--pz-dark-surface)] tracking-tight',
        className
      )}
    >
      Pulzifi
    </span>
  )
}

/** Window-style card used by the product mockups. */
export function MockWindow({
  title,
  className,
  children,
}: {
  title: string
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_12px_32px_-12px_rgba(19,19,19,0.18)]',
        className
      )}
    >
      <div className="flex items-center gap-1.5 border-zinc-100 border-b px-4 py-3">
        <span className="size-2 rounded-full bg-zinc-200" />
        <span className="size-2 rounded-full bg-zinc-200" />
        <span className="size-2 rounded-full bg-zinc-200" />
        <span className="ml-2 truncate font-medium text-xs text-zinc-500">{title}</span>
      </div>
      {children}
    </div>
  )
}
