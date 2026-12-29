import { AnimatePresence, motion, useScroll, useMotionValueEvent } from 'motion/react'
import { ArrowRight, Bell, BookmarkPlus, Check, ImagePlus, Search, Sparkles, X, ChartNoAxesColumn, Moon, Sun } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { mockShot, STATUS_META, type Status } from '../lib/data'
import { useStore } from '../lib/store'
import { CountUp, RingGauge, SemiGauge } from '../components/charts'
import LegalLinks from '../components/LegalLinks'
import ArchiveList from '../components/ArchiveList'
import { Button, CompanyLogo, cx, Logo, LogoMark, PlatformIcon, Reveal, StatusPill, ThemeToggle } from '../components/ui'

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function Nav() {
  const { navigate } = useStore()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  useMotionValueEvent(scrollY, 'change', (v) => setScrolled(v > 8))
  return (
    <header className="glass pt-safe sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-2 px-4 md:px-6">
        <Logo onClick={() => scrollTo({ top: 0, behavior: 'smooth' })} />
        <nav className="ml-6 hidden items-center gap-1 md:flex">
          {[
            ['Features', 'features'],
            ['How it works', 'how'],
          ].map(([l, id]) => (
            <button key={id} onClick={() => scrollToId(id)} className="press min-h-11 rounded-[12px] px-3.5 text-sm text-muted hover:text-fg">
              {l}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <button className="press hidden min-h-11 px-3 text-sm font-medium hover:text-accent sm:block" onClick={() => navigate('archive')}>
            Archive
          </button>
          <ThemeToggle />
          <Button size="sm" onClick={() => navigate('login')} className="ml-1">
            Log in
          </Button>
        </div>
      </div>
      {/* scroll edge: a soft fade instead of a hard divider, only once content scrolls under */}
      <div className={cx('h-px w-full bg-gradient-to-r from-transparent via-line to-transparent transition-opacity duration-300', scrolled ? 'opacity-100' : 'opacity-0')} />
    </header>
  )
}

function Float({ children, className, delay = 0, amp = 8 }: { children: ReactNode; className?: string; delay?: number; amp?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 30, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.9, delay }}
    >
      <motion.div animate={{ y: [0, -amp, 0] }} transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: delay + 0.9 }}>
        {children}
      </motion.div>
    </motion.div>
  )
}

const PREVIEW_ROWS: { company: string; role: string; status: Status }[] = [
  { company: 'Northlane Tech', role: 'Frontend Intern', status: 'offer' },
  { company: 'Pixelcraft Studio', role: 'UX/UI Intern', status: 'interview' },
  { company: 'Brightwave Digital', role: 'Web Developer Intern', status: 'applied' },
  { company: 'Kapwa Creative', role: 'Graphic Design Intern', status: 'rejected' },
]

function HeroPreview() {
  return (
    <div className="relative mx-auto mt-14 max-w-[1000px] md:mt-20">
      <div aria-hidden className="absolute -inset-x-10 -top-10 bottom-0 -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(232_105_63/0.22),transparent)] blur-2xl" />
      <Float delay={0.35} amp={5}>
        <div className="card rounded-[28px] p-2.5 shadow-float md:p-3">
          <div className="mb-2.5 flex items-center gap-1.5 px-2 pt-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-2.5 rounded-full bg-track" />
            ))}
            <span className="ml-3 hidden h-6 w-56 rounded-full bg-subtle sm:block" />
          </div>
          <div className="grid gap-2.5 md:grid-cols-[1.05fr_1fr]">
            <div className="rounded-[20px] bg-subtle p-5">
              <div className="flex items-center justify-between">
                <p className="text-[15px] font-semibold tracking-[-0.01em]">Applications Overview</p>
                <span className="text-xs text-muted">This month</span>
              </div>
              <div className="relative mx-auto mt-4 max-w-[300px]">
                <SemiGauge value={12} max={20} delay={0.8} />
                <div className="absolute inset-x-0 bottom-0 text-center">
                  <p className="text-4xl font-semibold tracking-[-0.03em]">
                    <CountUp value={12} delay={0.8} />
                  </p>
                  <p className="text-xs text-muted">of 20 target applications</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  ['Applied', 10],
                  ['Interviews', 3],
                  ['Offers', 1],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-[14px] bg-card p-3">
                    <p className="text-[11px] text-muted">{l}</p>
                    <p className="text-xl font-semibold tracking-[-0.02em]">{v}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-[20px] bg-subtle p-5">
              <div className="flex items-center justify-between">
                <p className="text-[15px] font-semibold tracking-[-0.01em]">Recent</p>
                <span className="text-xs text-muted">4 updates</span>
              </div>
              <ul className="mt-3 flex flex-col gap-2">
                {PREVIEW_ROWS.map((r, i) => (
                  <motion.li
                    key={r.company}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: 'spring', bounce: 0, duration: 0.6, delay: 0.9 + i * 0.12 }}
                    className="flex items-center gap-3 rounded-[14px] bg-card p-2.5"
                  >
                    <CompanyLogo name={r.company} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{r.company}</p>
                      <p className="truncate text-xs text-muted">{r.role}</p>
                    </div>
                    <motion.span
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: 'spring', bounce: 0.35, duration: 0.5, delay: 1.5 + i * 0.28 }}
                    >
                      <StatusPill status={r.status} />
                    </motion.span>
                  </motion.li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Float>
      <Float delay={0.7} className="absolute -top-12 -right-6 hidden lg:block" amp={10}>
        <div className="flex w-[200px] flex-col items-center rounded-[28px] bg-[#141414] p-4 text-white shadow-float dark:border dark:border-line">
          <div className="relative">
            <RingGauge value={30} size={150} delay={1.1} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-2xl font-semibold tracking-[-0.02em]">
                <CountUp value={30} delay={1.1} suffix="%" />
              </p>
              <p className="text-[11px] text-white/60">Interview rate</p>
            </div>
          </div>
        </div>
      </Float>
      <Float delay={0.9} className="absolute bottom-10 -left-10 hidden lg:block" amp={7}>
        <div className="w-[240px] rounded-[24px] bg-accent p-4 text-white shadow-float">
          <p className="text-sm font-semibold">Follow up needed</p>
          <p className="font-mono text-[11px] text-white/75">Sinag Labs · 12 days</p>
          <div className="mt-3 flex items-center gap-2 rounded-[16px] bg-white p-2">
            <span className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-accent text-xs font-semibold">
              <Bell className="size-3.5" /> Nudge
            </span>
            <span className="flex size-9 items-center justify-center rounded-full border border-accent/40 text-accent">
              <X className="size-3.5" />
            </span>
          </div>
        </div>
      </Float>
    </div>
  )
}

function Hero() {
  const { navigate } = useStore()
  return (
    <section className="relative overflow-hidden px-4 pt-14 pb-20 md:px-6 md:pt-24 md:pb-28">
      <div aria-hidden className="dot-grid absolute inset-0 -z-20 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
      <div className="mx-auto max-w-[1200px] text-center">
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.8, delay: 0.05 }}
          className="mx-auto max-w-[860px] text-[42px] leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-6xl md:text-[76px]"
        >
          Every internship application. <span className="text-muted">One calm place.</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.8, delay: 0.12 }}
          className="mx-auto mt-5 max-w-[520px] text-[17px] leading-relaxed text-muted md:text-lg"
        >
          Save where you applied, track each stage by hand, keep the screenshots, and know exactly who to follow up with.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.8, delay: 0.2 }}
          className="mt-8 flex flex-col justify-center gap-2.5 sm:flex-row"
        >
          <Button size="lg" onClick={() => navigate('login')}>
            Log in <ArrowRight className="size-4" />
          </Button>
          <Button size="lg" variant="secondary" onClick={() => navigate('access')}>
            Request access
          </Button>
          <Button variant="ghost" className="sm:hidden!" onClick={() => navigate('archive')}>
            Browse jobs and internships <ArrowRight className="size-4" />
          </Button>
        </motion.div>
        <HeroPreview />
      </div>
    </section>
  )
}

/* ---------- Bento ---------- */

function Bento({ title, body, children, className, delay = 0 }: { title: string; body: string; children?: ReactNode; className?: string; delay?: number }) {
  return (
    <Reveal delay={delay} className={className}>
      <motion.article
        whileHover={{ y: -4 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
        className="group relative flex h-full flex-col overflow-hidden rounded-[24px] border border-line bg-card shadow-card transition-shadow duration-300 hover:shadow-float dark:bg-[linear-gradient(180deg,#17171a,#121214)]"
      >
        <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,transparent,black_60%)]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 left-1/2 h-48 w-3/4 -translate-x-1/2 rounded-full bg-accent/0 blur-3xl transition-colors duration-500 group-hover:bg-accent/15 dark:bg-accent/8" />
        <div className="relative p-6 md:p-7">
          <h3 className="text-xl font-semibold">{title}</h3>
          <p className="mt-2 max-w-[340px] text-[15px] leading-relaxed text-muted">{body}</p>
        </div>
        <div className="relative mt-auto">{children}</div>
      </motion.article>
    </Reveal>
  )
}

function TimelineVisual() {
  const steps: Status[] = ['saved', 'applied', 'interview', 'offer']
  return (
    <div className="px-6 pb-7 md:px-7">
      <div className="relative rounded-[18px] border border-line bg-bg/60 p-4 dark:bg-black/30">
        <div className="absolute top-[34px] bottom-[34px] left-[27px] w-px bg-line" />
        {steps.map((s, i) => (
          <motion.div
            key={s}
            initial={{ opacity: 0, x: -10 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ type: 'spring', bounce: 0, duration: 0.6, delay: 0.2 + i * 0.18 }}
            className="relative flex items-center gap-3 py-2"
          >
            <span className={cx('z-10 flex size-[22px] items-center justify-center rounded-full ring-4 ring-card dark:ring-[#141416]', STATUS_META[s].dot)}>
              <Check className="size-3 text-white" strokeWidth={3} />
            </span>
            <StatusPill status={s} />
            <span className="ml-auto text-xs text-muted tabular-nums">{['Jun 2', 'Jun 4', 'Jun 11', 'Jun 19'][i]}</span>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function SearchVisual() {
  const words = ['LinkedIn', 'JobStreet', 'Facebook', 'Email']
  const platforms = ['linkedin', 'jobstreet', 'facebook', 'email'] as const
  const [idx, setIdx] = useState(0)
  const [typed, setTyped] = useState('')
  useEffect(() => {
    const word = words[idx]
    if (typed.length < word.length) {
      const t = setTimeout(() => setTyped(word.slice(0, typed.length + 1)), 90)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => {
      setTyped('')
      setIdx((i) => (i + 1) % words.length)
    }, 1600)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed, idx])
  return (
    <div className="px-6 pb-7 md:px-7">
      <div className="flex h-12 items-center gap-2.5 rounded-full border border-line bg-bg/70 px-4 shadow-[0_0_0_6px_var(--accent-soft)] dark:bg-black/40">
        <Search className="size-4 text-muted" />
        <span className="text-sm">
          {typed}
          <span className="ml-px inline-block h-4 w-px translate-y-0.5 animate-pulse bg-accent" />
        </span>
        <span className="ml-auto flex size-7 items-center justify-center rounded-full bg-fg text-bg">
          <ArrowRight className="size-3.5" />
        </span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {platforms.map((p, i) => (
          <span
            key={p}
            className={cx(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors duration-300',
              i === idx ? 'border-accent bg-accent-soft text-fg' : 'border-line text-muted',
            )}
          >
            <PlatformIcon platform={p} className="size-3.5" /> {words[i]}
          </span>
        ))}
      </div>
    </div>
  )
}

const THUMBS = [
  mockShot('post', 'UX/UI Intern', 'Pixelcraft Studio'),
  mockShot('email', 'Northlane Careers', 'careers@northlane.tech'),
  mockShot('chat', 'Design Intern', 'Kapwa Creative'),
  mockShot('offer', 'Frontend Intern', 'Northlane Tech'),
]
function ThumbsVisual() {
  return (
    <div className="relative flex h-44 items-end justify-center pb-7">
      {THUMBS.map((src, i) => {
        const rot = [-12, -4, 4, 12][i]
        const x = [-96, -34, 30, 92][i]
        return (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 40, rotate: 0, x: 0 }}
            whileInView={{ opacity: 1, y: 0, rotate: rot, x }}
            viewport={{ once: true }}
            transition={{ type: 'spring', bounce: 0.15, duration: 0.9, delay: 0.2 + i * 0.1 }}
            className={cx(
              'absolute bottom-8 h-[104px] w-[140px] overflow-hidden rounded-[14px] border border-line bg-white shadow-card transition-transform duration-300',
              i === 2 && 'ring-2 ring-accent',
            )}
            style={{ zIndex: i === 2 ? 5 : i }}
          >
            <img src={src} alt="" className="size-full object-cover" />
          </motion.div>
        )
      })}
      <span className="absolute right-6 bottom-6 z-10 flex size-10 items-center justify-center rounded-full bg-accent text-white shadow-float">
        <ImagePlus className="size-4" />
      </span>
    </div>
  )
}

function ProgressVisual() {
  const [v, setV] = useState(35)
  useEffect(() => {
    const vals = [35, 60, 85, 60]
    let i = 0
    const t = setInterval(() => {
      i = (i + 1) % vals.length
      setV(vals[i])
    }, 2200)
    return () => clearInterval(t)
  }, [])
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <div className="flex items-center gap-6 px-6 pb-7 md:px-7">
      <div className="relative size-[120px] shrink-0">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90">
          <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-track" />
          <motion.circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            stroke="#E8693F"
            strokeDasharray={c}
            animate={{ strokeDashoffset: c * (1 - v / 100) }}
            transition={{ type: 'spring', bounce: 0, duration: 0.9 }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-2xl font-semibold tracking-[-0.02em] tabular-nums">{v}%</div>
      </div>
      <div className="flex-1">
        <div className="relative h-1.5 rounded-full bg-track">
          <motion.div className="absolute inset-y-0 left-0 rounded-full bg-accent" animate={{ width: `${v}%` }} transition={{ type: 'spring', bounce: 0, duration: 0.9 }} />
          <motion.div
            className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-line bg-white shadow-card"
            animate={{ left: `${v}%` }}
            transition={{ type: 'spring', bounce: 0, duration: 0.9 }}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(['applied', 'interview', 'offer'] as Status[]).map((s, i) => (
            <span key={s} className={cx('transition-opacity duration-300', v >= [30, 60, 85][i] ? 'opacity-100' : 'opacity-35')}>
              <StatusPill status={s} />
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function RecordVisual() {
  const rows = [
    { c: 'Northlane Tech', r: 'Frontend Intern', s: 'offer' as Status, note: 'Start date Jul 1 · Remote' },
    { c: 'Kapwa Creative', r: 'Graphic Design Intern', s: 'rejected' as Status, note: '"Reapply next batch"' },
  ]
  return (
    <div className="flex flex-col gap-2.5 px-6 pb-7 md:px-7">
      {rows.map((x, i) => (
        <motion.div
          key={x.c}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ type: 'spring', bounce: 0, duration: 0.7, delay: 0.2 + i * 0.15 }}
          className={cx('rounded-[18px] border border-line bg-bg/60 p-3.5 dark:bg-black/30', i === 1 && 'ml-6 -mt-1')}
        >
          <div className="flex items-center gap-3">
            <CompanyLogo name={x.c} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{x.c}</p>
              <p className="truncate text-xs text-muted">{x.r}</p>
            </div>
            <StatusPill status={x.s} />
          </div>
          <p className="mt-2.5 border-t border-line pt-2.5 text-xs text-muted">{x.note}</p>
        </motion.div>
      ))}
    </div>
  )
}

function ThemeVisual() {
  const [dark, setDark] = useState(true)
  useEffect(() => {
    const t = setInterval(() => setDark((d) => !d), 2600)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="px-6 pb-7 md:px-7">
      <div
        className={cx(
          'relative overflow-hidden rounded-[18px] border p-4 transition-colors duration-700',
          dark ? 'border-white/10 bg-[#0B0B0C] text-white' : 'border-[#E8E5E0] bg-[#F4F2EE] text-[#141414]',
        )}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LogoMark size={22} />
            <span className="text-xs font-semibold">Dashboard</span>
          </div>
          <div className={cx('relative flex h-7 w-12 items-center rounded-full p-0.5 transition-colors duration-500', dark ? 'bg-white/15' : 'bg-black/8')}>
            <motion.span
              layout
              transition={{ type: 'spring', bounce: 0, duration: 0.45 }}
              className={cx('flex size-6 items-center justify-center rounded-full bg-white text-[#141414] shadow', dark ? 'ml-auto' : '')}
            >
              {dark ? <Moon className="size-3" /> : <Sun className="size-3" />}
            </motion.span>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className={cx('h-14 rounded-[10px] transition-colors duration-700', i === 1 ? 'bg-accent' : dark ? 'bg-[#151516]' : 'bg-white')}>
              <div className={cx('m-2 h-1.5 w-8 rounded-full', i === 1 ? 'bg-white/60' : dark ? 'bg-white/15' : 'bg-black/10')} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function CenterCard() {
  return (
    <Reveal delay={0.1} className="h-full">
      <motion.article
        whileHover={{ y: -4 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
        className="relative flex h-full min-h-[240px] flex-col items-center justify-center overflow-hidden rounded-[24px] border border-accent/30 bg-[linear-gradient(160deg,#FFF4EE,#FFFFFF_55%)] p-8 text-center shadow-[0_0_0_6px_var(--accent-soft),var(--shadow-lg)] dark:bg-[linear-gradient(160deg,#2a160f,#141416_60%)]"
      >
        <div aria-hidden className="absolute -top-16 -left-10 h-48 w-24 rotate-[30deg] rounded-[24px] bg-accent/8" />
        <div aria-hidden className="absolute -right-8 -bottom-20 h-48 w-24 rotate-[30deg] rounded-[24px] bg-accent/8" />
        <div className="relative flex items-center gap-2">
          <LogoMark size={28} />
          <span className="text-sm font-semibold">Internship Saver</span>
        </div>
        <p className="relative mt-4 text-[34px] leading-[1.05] font-semibold tracking-[-0.03em]">
          Everything in
          <br />
          one place
        </p>
      </motion.article>
    </Reveal>
  )
}

function Features() {
  return (
    <section id="features" className="scroll-mt-20 px-4 py-20 md:px-6 md:py-28">
      <div className="mx-auto max-w-[1200px]">
        <Reveal className="mx-auto max-w-[640px] text-center">
          <p className="text-sm font-medium text-accent">Features</p>
          <h2 className="mt-3 text-4xl font-semibold text-balance md:text-5xl">Built for the long, messy middle of job hunting.</h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:mt-16 md:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col gap-4">
            <Bento title="Track every application" body="Each role gets its own record, with a stage you control and dates for every step." delay={0}>
              <TimelineVisual />
            </Bento>
            <Bento title="Rejected or offer? Keep the record" body="Outcomes stay on file with the feedback, so the next application is better." delay={0.1}>
              <RecordVisual />
            </Bento>
          </div>
          <div className="flex flex-col gap-4 md:order-last md:col-span-2 lg:order-none lg:col-span-1">
            <Bento title="Save where you applied" body="JobStreet, LinkedIn, Facebook, or Email. Find any application in seconds." delay={0.05}>
              <SearchVisual />
            </Bento>
            <CenterCard />
            <Bento title="Attach screenshots and images" body="Keep the job post, the email thread, the offer letter. Even if the post disappears." delay={0.15}>
              <ThumbsVisual />
            </Bento>
          </div>
          <div className="flex flex-col gap-4">
            <Bento title="Manual progress tracking" body="Slide progress to match how it really feels. No guessing algorithms." delay={0.1}>
              <ProgressVisual />
            </Bento>
            <Bento title="Light and dark mode" body="Easy on the eyes at 2 AM, crisp in the morning. Follows your system by default." delay={0.2}>
              <ThemeVisual />
            </Bento>
          </div>
        </div>
      </div>
    </section>
  )
}

function How() {
  const steps = [
    { icon: BookmarkPlus, title: 'Save', body: 'Add the company, role, and where you found it. Drop in a screenshot of the post.' },
    { icon: ChartNoAxesColumn, title: 'Track', body: 'Move it from Applied to Interview to Offer. Set progress by hand, add notes.' },
    { icon: Bell, title: 'Follow up', body: 'See who has gone quiet for over a week, and nudge them with one tap.' },
  ]
  return (
    <section id="how" className="scroll-mt-20 px-4 py-20 md:px-6 md:py-28">
      <div className="mx-auto max-w-[1200px]">
        <Reveal className="max-w-[560px]">
          <p className="text-sm font-medium text-accent">How it works</p>
          <h2 className="mt-3 text-4xl font-semibold md:text-5xl">Three steps. No spreadsheets.</h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.1}>
              <div className="card relative h-full p-7">
                <div className="flex items-center justify-between">
                  <span className="flex size-12 items-center justify-center rounded-[14px] bg-accent-soft text-accent">
                    <s.icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <span className="text-5xl font-semibold tracking-[-0.04em] text-track">0{i + 1}</span>
                </div>
                <h3 className="mt-8 text-2xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function Footer() {
  const { navigate } = useStore()
  return (
    <footer className="px-4 pt-8 pb-[calc(env(safe-area-inset-bottom)+32px)] md:px-6">
      <div className="mx-auto max-w-[1200px]">
        <Reveal>
          <div className="relative overflow-hidden rounded-[32px] bg-[#141414] px-6 py-14 text-center text-white md:py-20 dark:border dark:border-line dark:bg-[#111113]">
            <div aria-hidden className="absolute -bottom-32 left-1/2 h-64 w-[640px] -translate-x-1/2 rounded-full bg-accent/35 blur-3xl" />
            <Sparkles className="relative mx-auto size-6 text-accent" strokeWidth={1.75} />
            <h2 className="relative mx-auto mt-5 max-w-[560px] text-4xl font-semibold text-balance md:text-5xl">Ready for a calmer internship search?</h2>
            <p className="relative mx-auto mt-4 max-w-[420px] text-white/65">Internship Saver is invite-only for now. Grab an access code and get started.</p>
            <div className="relative mt-8 flex flex-col justify-center gap-2.5 sm:flex-row">
              <Button size="lg" onClick={() => navigate('access')}>
                Request access <ArrowRight className="size-4" />
              </Button>
              <Button size="lg" variant="white" onClick={() => navigate('login')} className="bg-white/10 text-white hover:bg-white/15">
                Log in
              </Button>
            </div>
          </div>
        </Reveal>
        <div className="mt-8 flex flex-col items-center justify-between gap-3 text-[13px] text-muted md:flex-row">
          <div className="flex items-center gap-2">
            <LogoMark size={20} /> Internship Saver
          </div>
          <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-5">
            <p className="text-center">© {new Date().getFullYear()} · Made by <strong className="font-semibold">Mikhail Respicio</strong></p>
            <LegalLinks />
          </div>
        </div>
      </div>
    </footer>
  )
}

export default function Landing() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <Nav />
      <main>
        <Hero />
        <ArchiveList preview />
        <Features />
        <How />
      </main>
      <Footer />
      <AnimatePresence />
    </div>
  )
}
