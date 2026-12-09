import { CalendarClock } from 'lucide-react'
import { deadlineInfo, NOTE_PLATFORM_LABEL, type Note, type NotePlatform, type NoteStatus } from '../lib/notes'
import type { Application, Platform } from '../lib/data'
import { cx, PlatformIcon } from './ui'

export function NoteStatusPill({ status, className }: { status: NoteStatus; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium',
        status === 'toapply' ? 'bg-accent-soft text-[#B94A22] dark:text-[#F4936F]' : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
        className,
      )}
    >
      <span className={cx('size-1.5 rounded-full', status === 'toapply' ? 'bg-accent' : 'bg-emerald-500')} />
      {status === 'toapply' ? 'To apply' : 'Applied'}
    </span>
  )
}

export function DeadlinePill({ iso, done, className }: { iso?: string; done?: boolean; className?: string }) {
  const d = deadlineInfo(iso)
  if (!d) return null
  const urgent = d.soon && !done
  return (
    <span
      className={cx(
        'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-medium tabular-nums',
        urgent ? 'bg-accent text-white' : d.past && !done ? 'bg-red-500/10 text-red-700 dark:text-red-300' : 'border border-line text-muted',
        className,
      )}
    >
      <CalendarClock className="size-3" />
      {d.past && !done ? `Was due ${d.label}` : `Due ${d.label}`}
    </span>
  )
}

export function NotePlatformBadge({ platform, className }: { platform: NotePlatform; className?: string }) {
  return (
    <span className={cx('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border border-line px-2.5 text-xs font-medium text-muted', className)}>
      <PlatformIcon platform={platform} className="size-3.5" />
      {NOTE_PLATFORM_LABEL[platform]}
    </span>
  )
}

/** Maps a note onto the Add Application form fields. */
export function noteToApplication(n: Note): Partial<Application> {
  const platform: Platform = n.platform === 'website' ? 'other' : n.platform
  const mail = n.links.find((l) => l.url.startsWith('mailto:'))?.url.replace('mailto:', '') ?? n.body.match(/\S+@\S+\.\w+/)?.[0]
  const web = n.links.find((l) => !l.url.startsWith('mailto:'))?.url
  const role = n.position || n.title.split(' at ')[0]
  const company = n.company || n.title.split(' at ')[1] || ''
  return {
    company,
    role: n.position || (company ? role : ''),
    platform,
    link: web ?? '',
    contactEmail: mail ?? '',
    images: n.images,
    notes: n.body,
    status: 'applied',
    progress: 30,
  }
}
