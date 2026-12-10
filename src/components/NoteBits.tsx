import { CalendarClock } from 'lucide-react'
import { deadlineInfo, NOTE_PLATFORM_LABEL, type Note, type NotePlatform, type NoteStatus } from '../lib/notes'
export { noteToApplication } from '../lib/noteApplication'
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

