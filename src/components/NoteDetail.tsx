import { motion } from "motion/react";
import { ArrowRight, Check, ExternalLink, Pencil, Pin, Trash, X, BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { deadlineInfo, previewFor, type Note } from "../lib/notes";
import { originFrom, useStore } from "../lib/store";
import Lightbox from "./Lightbox";
import { DeadlinePill, NotePlatformBadge, NoteStatusPill, noteToApplication } from "./NoteBits";
import { Button, ConfirmDialog, cx, Favicon, IconButton, Surface } from "./ui";

export default function NoteDetail() {
  const { noteDetail, closeNoteDetail, notes } = useStore();
  const note = notes.find((n) => n.id === noteDetail.id);
  const [last, setLast] = useState<Note | undefined>(note);
  useEffect(() => {
    if (note) setLast(note);
  }, [note]);
  const shown = note ?? last;
  return (
    <Surface
      open={noteDetail.open && !!note}
      onClose={closeNoteDetail}
      origin={noteDetail.origin}
      label="Note details"
      width={520}
      z={60}
      panel
    >
      {shown && <Body note={shown} />}
    </Surface>
  );
}

function Body({ note }: { note: Note }) {
  const { closeNoteDetail, togglePin, deleteNote, toast, openNoteForm, openForm, navigate } =
    useStore();
  const [confirm, setConfirm] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const dl = deadlineInfo(note.deadline);

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-1 pb-2 md:px-5 md:pt-4">
        <div className="flex items-center gap-1">
          <IconButton
            label={note.pinned ? "Unpin" : "Pin"}
            onClick={async () => {
              if (await togglePin(note.id))
                toast(note.pinned ? "Unpinned" : "Pinned to top", "neutral");
            }}
            className={cx(note.pinned && "text-accent")}
          >
            {note.pinned ? (
              <Pin className="size-[18px] fill-current" />
            ) : (
              <Pin className="size-[18px]" />
            )}
          </IconButton>
          <IconButton
            label="Edit note"
            onClick={(e) => openNoteForm(note.id, originFrom(e.currentTarget))}
          >
            <Pencil className="size-[18px]" />
          </IconButton>
          <IconButton
            label="Delete note"
            onClick={() => setConfirm(true)}
            className="text-red-600 hover:bg-red-500/10 dark:text-red-400"
          >
            <Trash className="size-[18px]" />
          </IconButton>
        </div>
        <IconButton label="Close" onClick={closeNoteDetail} className="bg-fg/5">
          <X className="size-[18px]" />
        </IconButton>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 md:px-7">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", bounce: 0, duration: 0.5, delay: 0.08 }}
        >
          <h2 className="text-[28px] leading-[1.1] font-semibold tracking-[-0.025em] md:text-[32px]">
            {note.title}
          </h2>
          {(note.company || note.position) && (
            <p className="mt-1.5 text-[15px] text-muted">
              {[note.position, note.company].filter(Boolean).join(" · ")}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <NoteStatusPill status={note.status} />
            <NotePlatformBadge platform={note.platform} />
            <DeadlinePill iso={note.deadline} done={note.status === "applied"} />
            {note.reminder && dl && !dl.past && (
              <span className="inline-flex h-6 items-center gap-1 rounded-full border border-line px-2.5 text-xs font-medium text-muted">
                <BellRing className="size-3" /> Reminder on
              </span>
            )}
          </div>
          {dl && note.status === "toapply" && !dl.past && (
            <p
              className={cx("mt-2 text-[13px]", dl.soon ? "font-medium text-accent" : "text-muted")}
            >
              {dl.relative} until the deadline
            </p>
          )}

          {note.body && (
            <p className="mt-6 text-base leading-relaxed whitespace-pre-line text-fg/85">
              {note.body}
            </p>
          )}

          {note.links.length > 0 && (
            <section className="mt-7">
              <h3 className="text-[15px] font-semibold tracking-[-0.01em]">Links</h3>
              <div className="mt-3 flex flex-col gap-2">
                {note.links.map((l) => {
                  const p = previewFor(l.url);
                  return (
                    <div
                      key={l.id}
                      className="flex items-center gap-3 rounded-[18px] border border-line p-3"
                    >
                      <Favicon url={l.url} size={44} className="rounded-[13px]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold">{l.label || p.title}</p>
                        <p className="truncate text-xs text-muted">
                          {l.label ? p.title : p.domain}
                        </p>
                        {l.label && <p className="truncate text-xs text-muted">{p.domain}</p>}
                      </div>
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noreferrer"
                        className="press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] border border-line bg-card px-3.5 text-sm font-medium hover:bg-subtle"
                      >
                        Open <ExternalLink className="size-3.5" />
                      </a>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {note.images.length > 0 && (
            <section className="mt-7">
              <h3 className="text-[15px] font-semibold tracking-[-0.01em]">
                Screenshots <span className="font-normal text-muted">{note.images.length}</span>
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {note.images.map((src, i) => (
                  <button
                    key={src + i}
                    onClick={() => setLightbox(i)}
                    className={cx(
                      "press overflow-hidden rounded-[14px] border border-line bg-subtle hover:opacity-90",
                      i === 0 && note.images.length % 2 === 1
                        ? "col-span-2 aspect-[16/9]"
                        : "aspect-[4/3]",
                    )}
                  >
                    <img src={src} alt={`Screenshot ${i + 1}`} className="size-full object-cover" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </motion.div>
      </div>

      <div className="shrink-0 border-t border-line px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] md:px-7 md:pb-5">
        {note.status === "toapply" ? (
          <Button
            size="lg"
            className="w-full"
            onClick={(e) =>
              openForm(null, originFrom(e.currentTarget), {
                prefill: noteToApplication(note),
                noteId: note.id,
              })
            }
          >
            Move to Applications <ArrowRight className="size-4" />
          </Button>
        ) : (
          <Button
            size="lg"
            variant="secondary"
            className="w-full"
            onClick={() => {
              closeNoteDetail();
              navigate("applications");
            }}
          >
            <Check className="size-4 text-emerald-600" /> Applied · View applications
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={confirm}
        title="Delete this note?"
        body={`"${note.title}" and its links and screenshots will be removed. This can't be undone.`}
        confirmLabel="Delete"
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          if (!(await deleteNote(note.id))) return;
          setConfirm(false);
          closeNoteDetail();
          toast("Note deleted", "danger");
        }}
      />
      <Lightbox images={note.images} index={lightbox} onChange={setLightbox} />
    </>
  );
}
