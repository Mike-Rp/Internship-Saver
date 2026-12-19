import { AnimatePresence, motion, useDragControls, type Transition } from 'motion/react'
import { createPortal } from 'react-dom'
import { Briefcase, Check, Globe, Link, Mail, Moon, Sun, X, Bookmark, Info } from 'lucide-react'
import { useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref, type SVGProps } from 'react'
import useDialogFocus, { DialogDepthContext } from '../lib/useDialogFocus'
import { PLATFORM_META, STATUS_META, type Platform, type Status } from '../lib/data'
import { previewFor, type NotePlatform } from '../lib/notes'
import { useIsMobile, useStore, type Origin } from '../lib/store'

export const spring: Transition = { type: 'spring', bounce: 0, duration: 0.45 }
export const softSpring: Transition = { type: 'spring', bounce: 0.12, duration: 0.55 }

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'dark' | 'danger' | 'white'
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-accent text-white hover:bg-accent-hover shadow-[0_1px_0_rgb(255_255_255/0.2)_inset,0_6px_16px_-8px_rgb(232_105_63/0.7)]',
  secondary: 'bg-card text-fg border border-line hover:bg-subtle',
  ghost: 'text-fg hover:bg-fg/5',
  dark: 'bg-fg text-bg hover:opacity-90',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  white: 'bg-white text-[#141414] hover:bg-white/90',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      {...rest}
      className={cx(
        'press inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[12px] font-medium disabled:opacity-50',
        size === 'sm' && 'h-10 px-3.5 text-sm',
        size === 'md' && 'h-11 px-4.5 text-[15px]',
        size === 'lg' && 'h-12 px-6 text-[15px]',
        BTN[variant],
        className,
      )}
    >
      {children}
    </button>
  )
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...rest}
      className={cx(
        'press inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg hover:bg-fg/6',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function StatusPill({ status, className }: { status: Status; className?: string }) {
  const m = STATUS_META[status]
  return (
    <span
      className={cx(
        'inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium',
        m.pill,
        className,
      )}
    >
      <span className={cx('size-1.5 rounded-full', m.dot)} />
      {m.short}
    </span>
  )
}

const svgBase = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}
function LinkedInIcon(p: SVGProps<SVGSVGElement>) {
  return (
    <svg {...svgBase} {...p}>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 11v6M8 7.5v.01M12 17v-6M12 13.5a2.5 2.5 0 0 1 5 0V17" />
    </svg>
  )
}
function FacebookIcon(p: SVGProps<SVGSVGElement>) {
  return (
    <svg {...svgBase} {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15 7.5h-1.5A2.5 2.5 0 0 0 11 10v11M8.5 13H14" />
    </svg>
  )
}

export function PlatformIcon({ platform, className = 'size-4' }: { platform: NotePlatform; className?: string }) {
  if (platform === 'linkedin') return <LinkedInIcon className={className} />
  if (platform === 'facebook') return <FacebookIcon className={className} />
  if (platform === 'jobstreet') return <Briefcase className={className} strokeWidth={1.75} />
  if (platform === 'email') return <Mail className={className} strokeWidth={1.75} />
  if (platform === 'website') return <Globe className={className} strokeWidth={1.75} />
  return <Link className={className} strokeWidth={1.75} />
}

/** Dummy favicon: platform glyph for known sites, otherwise the domain initial. */
export function Favicon({ url, size = 20, className }: { url: string; size?: number; className?: string }) {
  const p = previewFor(url)
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, borderRadius: size * 0.3, fontSize: size * 0.5 }}
      className={cx('flex shrink-0 items-center justify-center border border-line bg-subtle font-semibold text-fg uppercase', className)}
    >
      {p.platform === 'website' ? p.domain[0] : <PlatformIcon platform={p.platform} className="size-[62%]" />}
    </span>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="press flex h-11 w-14 shrink-0 items-center justify-center"
    >
      <span className={cx('flex h-[30px] w-[50px] items-center rounded-full p-[3px] transition-colors duration-200', checked ? 'justify-end bg-accent' : 'justify-start bg-track')}>
        <motion.span layout transition={spring} className="size-6 rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.2)]" />
      </span>
    </button>
  )
}

export function PlatformBadge({ platform, className }: { platform: Platform; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border border-line px-2.5 text-xs font-medium text-muted',
        className,
      )}
    >
      <PlatformIcon platform={platform} className="size-3.5" />
      {PLATFORM_META[platform].label}
    </span>
  )
}

const LOGO_TONES = ['bg-fg text-bg', 'bg-subtle text-fg border border-line', 'bg-card text-fg border border-line']
export function CompanyLogo({ name, size = 44, className }: { name: string; size?: number; className?: string }) {
  const initials = name
    .replace(/[^A-Za-z\s-]/g, '')
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  const tone = LOGO_TONES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % LOGO_TONES.length]
  return (
    <div
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.34, borderRadius: size * 0.3 }}
      className={cx('flex shrink-0 items-center justify-center font-semibold tracking-[-0.02em]', tone, className)}
    >
      {initials}
    </div>
  )
}

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <div
      style={{ width: size, height: size, borderRadius: size * 0.3 }}
      className={cx(
        'flex shrink-0 items-center justify-center bg-accent text-white shadow-[0_1px_0_rgb(255_255_255/0.25)_inset,0_8px_20px_-10px_rgb(232_105_63/0.9)]',
        className,
      )}
    >
      <Bookmark style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2.25} />
    </div>
  )
}

export function Logo({ compact = false, onClick }: { compact?: boolean; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="press flex min-h-11 items-center gap-2.5 rounded-[12px] text-left">
      <LogoMark />
      {!compact && <span className="text-[15px] font-semibold tracking-[-0.02em]">Internship Saver</span>}
    </button>
  )
}

export function ThemeToggle({ className }: { className?: string }) {
  const { isDark, toggleTheme } = useStore()
  return (
    <IconButton label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme} className={className}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={isDark ? 'moon' : 'sun'}
          initial={{ rotate: -90, scale: 0.6, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 90, scale: 0.6, opacity: 0 }}
          transition={spring}
          className="flex"
        >
          {isDark ? <Moon className="size-[18px]" strokeWidth={1.75} /> : <Sun className="size-[18px]" strokeWidth={1.75} />}
        </motion.span>
      </AnimatePresence>
    </IconButton>
  )
}

export function ProgressBar({ value, status, className }: { value: number; status: Status; className?: string }) {
  return (
    <div className={cx('h-1 w-full overflow-hidden rounded-full bg-track', className)}>
      <motion.div
        className={cx('h-full rounded-full', STATUS_META[status].bar)}
        initial={{ width: 0 }}
        animate={{ width: `${value}%` }}
        transition={{ ...spring, duration: 0.8 }}
      />
    </div>
  )
}

/* ---------- Form fields ---------- */

export const inputCls = (error?: string) =>
  cx(
    'h-11 w-full rounded-[12px] border bg-card px-3.5 text-[15px] text-fg outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted/70',
    error
      ? 'border-red-500/70 shadow-[0_0_0_4px_rgb(239_68_68/0.12)]'
      : 'border-line hover:border-fg/20 focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)]',
  )

export function Field({
  label,
  error,
  hint,
  children,
  htmlFor,
  optional,
}: {
  label: string
  error?: string
  hint?: string
  children: ReactNode
  htmlFor?: string
  optional?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="flex items-baseline justify-between text-[13px] font-medium">
        {label}
        {optional && <span className="text-xs font-normal text-muted">Optional</span>}
      </label>
      {children}
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            key="e"
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={spring}
            className="flex items-center gap-1.5 overflow-hidden text-[13px] text-red-600 dark:text-red-400"
          >
            <Info className="size-3.5 shrink-0" /> {error}
          </motion.p>
        ) : hint ? (
          <p className="text-[13px] text-muted">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

export function TextInput({ error, ...p }: InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  return <input {...p} aria-invalid={!!error} className={cx(inputCls(error), p.className)} />
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; icon?: ReactNode }[]
  label?: string
  className?: string
  size?: 'sm' | 'md'
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-label={label} className={cx('flex rounded-[14px] bg-subtle p-1', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'press relative flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-3 text-sm font-medium',
              size === 'md' ? 'min-h-10' : 'min-h-9',
              active ? 'text-fg' : 'text-muted hover:text-fg',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={spring}
                className="absolute inset-0 rounded-[10px] border border-line bg-card shadow-[0_1px_3px_rgb(0_0_0/0.08)]"
              />
            )}
            <span className="relative flex items-center gap-1.5">
              {o.icon}
              {o.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------- Surfaces: modal on desktop, bottom sheet on mobile ---------- */

export function Surface({
  open,
  onClose,
  origin,
  label,
  children,
  width = 640,
  z = 60,
  panel = false,
  tall = false,
}: {
  open: boolean
  onClose: () => void
  origin?: Origin
  label: string
  children: ReactNode
  width?: number
  z?: number
  /** Side panel on desktop, full-height sheet on mobile. */
  panel?: boolean
  /** Full-height bottom sheet on mobile, centered modal on desktop. */
  tall?: boolean
}) {
  const isMobile = useIsMobile()
  const controls = useDragControls()
  const dialogRef = useRef<HTMLDivElement>(null)
  const { depth, isTop } = useDialogFocus({ open, container: dialogRef, onClose, priority: z, variant: `${isMobile}:${panel}` })

  const dx = origin ? origin.x - window.innerWidth / 2 : 0
  const dy = origin ? origin.y - window.innerHeight / 2 : 40

  return createPortal(
    <DialogDepthContext.Provider value={depth}>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0" style={{ zIndex: z }}>
            <motion.div
              className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[3px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => isTop() && onClose()}
            />
            {isMobile ? (
              <motion.div
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                className={cx(
                  'absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-[28px] border-t border-line bg-[color-mix(in_srgb,var(--card)_90%,transparent)] shadow-float backdrop-blur-2xl',
                  panel || tall ? 'h-[calc(100dvh-env(safe-area-inset-top)-8px)]' : 'max-h-[calc(100dvh-env(safe-area-inset-top)-16px)]',
                )}
                initial={{ y: '100%', opacity: 0.6 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0.6 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.42 }}
                drag="y"
                dragControls={controls}
                dragListener={false}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.04, bottom: 0.9 }}
                onDragEnd={(_, info) => {
                  if (isTop() && (info.offset.y > 110 || info.velocity.y > 500)) onClose()
                }}
              >
                <div
                  onPointerDown={(e) => controls.start(e)}
                  className="flex h-6 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
                  aria-hidden
                >
                  <div className="h-[5px] w-10 rounded-full bg-fg/20" />
                </div>
                {children}
              </motion.div>
            ) : panel ? (
              <motion.div
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                style={{ maxWidth: width }}
                className="absolute top-0 right-0 bottom-0 flex w-full flex-col overflow-hidden border-l border-line bg-card shadow-float"
                initial={{ x: '100%', opacity: 0.6 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: '100%', opacity: 0.6 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.45 }}
              >
                {children}
              </motion.div>
            ) : (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                <motion.div
                  ref={dialogRef}
                  tabIndex={-1}
                  role="dialog"
                  aria-modal="true"
                  aria-label={label}
                  style={{ maxWidth: width }}
                  className="pointer-events-auto flex max-h-[min(860px,calc(100dvh-48px))] w-full flex-col overflow-hidden rounded-[24px] border border-line bg-card shadow-float"
                  initial={{ opacity: 0, scale: 0.4, x: dx, y: dy }}
                  animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                  exit={{ opacity: 0, scale: 0.4, x: dx, y: dy }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.45 }}
                >
                  {children}
                </motion.div>
              </div>
            )}
          </div>
        )}
      </AnimatePresence>
    </DialogDepthContext.Provider>,
    document.body,
  )
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Surface open={open} onClose={onCancel} label={title} width={400} z={80}>
      <div className="px-6 pt-4 pb-6 md:pt-6">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="mt-1.5 text-[15px] text-muted">{body}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 pb-safe sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Surface>
  )
}

export function Toaster() {
  const { toasts } = useStore()
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-[100] flex flex-col items-center gap-2 px-4 md:top-auto md:bottom-6">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={spring}
            role="status"
            className="pointer-events-auto flex min-h-11 items-center gap-2.5 rounded-full bg-[#141414]/90 py-2 pr-4 pl-2 text-sm font-medium text-white shadow-float backdrop-blur-xl dark:bg-[#2a2a2e]/90"
          >
            <span
              className={cx(
                'flex size-7 items-center justify-center rounded-full',
                t.tone === 'danger' ? 'bg-red-500' : t.tone === 'neutral' ? 'bg-white/15' : 'bg-accent',
              )}
            >
              {t.tone === 'danger' ? <X className="size-3.5" /> : <Check className="size-3.5" strokeWidth={2.5} />}
            </span>
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  )
}

export function Reveal({
  children,
  delay = 0,
  className,
  y = 18,
}: {
  children: ReactNode
  delay?: number
  className?: string
  y?: number
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ type: 'spring', bounce: 0, duration: 0.7, delay }}
    >
      {children}
    </motion.div>
  )
}

export function EmptyIllustration({ className = 'w-44' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 150" className={className} fill="none" aria-hidden>
      <rect x="38" y="30" width="112" height="84" rx="16" className="fill-subtle stroke-line" strokeWidth="1.5" transform="rotate(-6 94 72)" />
      <rect x="46" y="24" width="112" height="84" rx="16" className="fill-card stroke-line" strokeWidth="1.5" />
      <rect x="60" y="40" width="22" height="22" rx="7" className="fill-subtle" />
      <rect x="90" y="43" width="50" height="6" rx="3" className="fill-track" />
      <rect x="90" y="54" width="32" height="5" rx="2.5" className="fill-track" />
      <rect x="60" y="74" width="84" height="5" rx="2.5" className="fill-track" />
      <rect x="60" y="86" width="60" height="5" rx="2.5" className="fill-track" />
      <circle cx="148" cy="100" r="22" className="fill-card stroke-fg" strokeWidth="2" opacity="0.85" />
      <path d="M164 116l14 14" className="stroke-fg" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      <path d="M140 100h16" className="stroke-muted" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 4" />
      <circle cx="40" cy="120" r="5" fill="#E8693F" />
      <circle cx="172" cy="34" r="3" className="fill-muted" opacity="0.4" />
    </svg>
  )
}

export function NotesIllustration({ className = 'w-48' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 160" className={className} fill="none" aria-hidden>
      <rect x="34" y="34" width="96" height="104" rx="16" className="fill-subtle stroke-line" strokeWidth="1.5" transform="rotate(-8 82 86)" />
      <rect x="60" y="22" width="104" height="112" rx="18" className="fill-card stroke-line" strokeWidth="1.5" />
      <rect x="76" y="40" width="56" height="7" rx="3.5" className="fill-fg" opacity="0.8" />
      <rect x="76" y="54" width="72" height="5" rx="2.5" className="fill-track" />
      <rect x="76" y="64" width="60" height="5" rx="2.5" className="fill-track" />
      <rect x="76" y="80" width="62" height="18" rx="9" className="fill-subtle stroke-line" />
      <circle cx="86" cy="89" r="4" fill="#E8693F" />
      <rect x="94" y="86.5" width="36" height="5" rx="2.5" className="fill-track" />
      <rect x="76" y="106" width="24" height="18" rx="5" className="fill-subtle" />
      <rect x="104" y="106" width="24" height="18" rx="5" className="fill-subtle" />
      <path d="M154 18l10 10" className="stroke-fg" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <circle cx="150" cy="22" r="8" fill="#E8693F" />
      <rect x="150" y="100" width="44" height="34" rx="9" className="fill-card stroke-line" strokeWidth="1.5" transform="rotate(10 172 117)" />
      <path d="M160 124l8-8 6 6 5-4 8 8" className="stroke-muted" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" transform="rotate(10 172 117)" />
      <circle cx="28" cy="130" r="4" className="fill-muted" opacity="0.35" />
    </svg>
  )
}
