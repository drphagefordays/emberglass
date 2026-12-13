"use client"

import { bookIsbns } from "@/lib/covers"
import * as React from "react"
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog"
import { BookOpenIcon, KeyRoundIcon } from "lucide-react"
import type { ScoredBook } from "@/lib/types"
import { getPrimarySubgenre } from "@/lib/subgenres"
import { spritePath, surfacePath } from "@/lib/assets"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"
import { BookCover } from "./book-cover"
import { DecodedText } from "./decoded-text"
import { SpriteAnimation } from "./sprite-animation"

const LAUNCHED_KEY = "emberglass_arrived_v1"

interface LaunchSequenceProps {
  books: ScoredBook[]
  todayIso: string | null
  onOpenBook: (book: ScoredBook) => void
  onWantToRead: (book: ScoredBook) => void
  onLaunched?: (book: ScoredBook) => void
}

function readLaunched(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(LAUNCHED_KEY) || "[]")
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/**
 * Release-Day Archival Parcel Delivery:
 * When a tracked volume arrives on its publication date, a wax-sealed kraft
 * parcel lands on the desk. Click to break the crimson seal (playing
 * sealed-parcel.webp) and unveil the hardcover in warm tallow light.
 */
export function LaunchSequence({
  books,
  todayIso,
  onOpenBook,
  onWantToRead,
  onLaunched,
}: LaunchSequenceProps) {
  const reducedMotion = usePrefersReducedMotion()
  const [launched, setLaunched] = React.useState<string[] | null>(null)
  const [unsealed, setUnsealed] = React.useState(false)
  const [breaking, setBreaking] = React.useState(false)
  const [breakSeq, setBreakSeq] = React.useState(0)

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLaunched(readLaunched())
  }, [])

  const queue = React.useMemo(() => {
    if (!todayIso || launched === null) return []
    return books.filter(
      (b) =>
        b.days_until_release === 0 &&
        b.reading_status !== "read" &&
        b.reading_status !== "dnf" &&
        !launched.includes(`${b.id}@${b.release_date}`)
    )
  }, [books, todayIso, launched])
  const book = queue[0] ?? null
  const bookId = book?.id

  React.useEffect(() => {
    if (!bookId) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnsealed(reducedMotion)
    setBreaking(false)
  }, [bookId, reducedMotion])

  const firedFor = React.useRef<string | null>(null)
  React.useEffect(() => {
    if (book && unsealed && firedFor.current !== book.id) {
      firedFor.current = book.id
      onLaunched?.(book)
    }
  }, [book, unsealed, onLaunched])

  const handleBreakSeal = () => {
    if (breaking || unsealed) return
    if (reducedMotion) {
      setUnsealed(true)
      return
    }
    setBreaking(true)
    setBreakSeq((n) => n + 1)
    window.setTimeout(() => {
      setBreaking(false)
      setUnsealed(true)
    }, 820)
  }

  const finish = (then?: (b: ScoredBook) => void) => {
    if (!book) return
    const next = [...(launched ?? []), `${book.id}@${book.release_date}`].slice(-200)
    try {
      localStorage.setItem(LAUNCHED_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage errors
    }
    setLaunched(next)
    then?.(book)
  }

  const style = getPrimarySubgenre(book?.tags).style
  const cornerUrl = `url(${surfacePath("iron-filigree-corner.webp")})`

  return (
    <Dialog
      open={book !== null}
      onOpenChange={(open) => {
        if (!open) finish()
      }}
    >
      <DialogBackdrop className="launch-backdrop" />
      <DialogContent
        className="launch-sequence relative w-[min(94vw,30rem)] overflow-hidden rounded-md border p-0 shadow-2xl"
        data-lifted={unsealed || undefined}
        style={{ "--genre": style.hex } as React.CSSProperties}
      >
        <div className="iron-corner iron-corner--tl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--tr" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--bl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--br" style={{ backgroundImage: cornerUrl }} />

        {book && (
          <div className="relative flex flex-col items-center px-6 pt-7 pb-6 text-center">
            <div aria-hidden="true" className="launch-flare" />

            <p className="launch-kicker relative font-mono text-[10.5px] uppercase tracking-[0.25em]">
              Out Today · {book.release_date}
            </p>

            <div className="launch-stage relative mt-4 grid h-52 w-full place-items-center">
              {!unsealed ? (
                <button
                  type="button"
                  onClick={handleBreakSeal}
                  disabled={breaking}
                  className="group neuro-socket relative flex h-44 w-56 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-md transition-transform hover:scale-[1.03]"
                >
                  <SpriteAnimation
                    src={spritePath("sealed-parcel.webp")}
                    alt="Wax-sealed bookshop parcel"
                    frames={8}
                    durationMs={820}
                    mode={breaking ? "once" : "static"}
                    frameIndex={0}
                    playKey={breakSeq}
                    className="h-full w-full"
                  />
                  {!breaking && (
                    <span className="absolute bottom-2.5 inline-flex items-center gap-1 rounded border border-[#c49e6c]/45 bg-[#12110f]/90 px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#e8b46d] uppercase">
                      <KeyRoundIcon className="size-3" />
                      Click to break seal
                    </span>
                  )}
                </button>
              ) : (
                <div className="launch-reveal">
                  <BookCover
                    bookId={book.id}
                    isbns={bookIsbns(book)}
                    title={book.title}
                    author={book.author}
                    coverUrl={book.cover_url}
                    imprint={book.imprint}
                    releaseDate={book.release_date}
                    tags={book.tags}
                    honors={book.honors}
                    size="md"
                  />
                </div>
              )}
            </div>

            <DialogTitle className="font-display relative mt-3 text-2xl font-semibold tracking-tight text-balance text-[#f3e8d6]">
              {unsealed ? (
                <>
                  <BookOpenIcon className="mr-2 inline size-5 align-[-3px]" style={{ color: style.hex }} />
                  <DecodedText text={book.title} triggerKey={`${book.id}:unsealed`} durationMs={720} />
                </>
              ) : (
                <>A New Release Has Arrived</>
              )}
            </DialogTitle>
            <DialogDescription className="relative mt-1 text-sm">
              {book.author}
              {book.imprint ? ` · ${book.imprint}` : ""}
              {queue.length > 1 ? ` · ${queue.length - 1} more arriving today` : ""}
            </DialogDescription>

            <div className="relative mt-5 flex flex-wrap justify-center gap-2">
              {!unsealed ? (
                <button
                  type="button"
                  disabled={breaking}
                  onClick={handleBreakSeal}
                  className="cursor-pointer rounded border border-[#b83240]/75 bg-gradient-to-b from-[#8c1d28] to-[#5e1119] px-4 py-1.5 font-mono text-[10.5px] font-semibold tracking-wider text-[#f9eae4] uppercase shadow-lg transition-colors hover:from-[#a02330] disabled:opacity-60"
                >
                  {breaking ? "Unwrapping..." : "Unwrap New Release"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => finish(onOpenBook)}
                  className="cursor-pointer rounded border border-[#cfa15a]/70 bg-gradient-to-b from-[#2f1f14] to-[#1a120d] px-4 py-1.5 font-mono text-[10.5px] font-semibold tracking-wider text-[#f8ebd5] uppercase transition-colors hover:border-[#f0c784]"
                >
                  Open Book
                </button>
              )}
              {book.reading_status !== "want" && book.reading_status !== "reading" && (
                <button
                  type="button"
                  onClick={() => finish(onWantToRead)}
                  className="cursor-pointer rounded border border-[#b69872]/35 bg-[#161213] px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider text-[#dfd4c2] uppercase transition-colors hover:border-[#cfa15a] hover:text-white"
                >
                  Add to Reading List
                </button>
              )}
              <button
                type="button"
                onClick={() => finish()}
                className="cursor-pointer rounded border border-transparent px-3 py-1.5 font-mono text-[10.5px] tracking-wider text-[#9b907f] uppercase transition-colors hover:text-[#ece3d2]"
              >
                {unsealed ? "Close" : "Later"}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
