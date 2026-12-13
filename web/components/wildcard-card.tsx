"use client"

import { bookIsbns } from "@/lib/covers"
import * as React from "react"
import { ArrowRightIcon, KeyRoundIcon, ShuffleIcon } from "lucide-react"
import type { ScoredBook, TasteData } from "@/lib/types"
import type { Model } from "@/lib/model"
import { isoWeek } from "@/lib/similarity"
import { pickWildcard } from "@/lib/wildcard"
import { formatPrediction } from "@/lib/scoring"
import { getPrimarySubgenre, getSubgenreStyle } from "@/lib/subgenres"
import { curioEmblemPath, spritePath } from "@/lib/assets"
import { BookCover } from "./book-cover"
import { SpriteAnimation } from "./sprite-animation"
import { DecodedText } from "./decoded-text"

const SKIP_KEY = "emberglass_wildcard_v1"

interface WildcardCardProps {
  books: ScoredBook[]
  model: Model
  taste: TasteData
  todayIso: string | null
  onOpen: (book: ScoredBook) => void
}

interface WeekState {
  week: string
  pickId: string | null
  skips: string[]
  unsealedIds: string[]
}

function readWeek(week: string): WeekState {
  try {
    const v = JSON.parse(localStorage.getItem(SKIP_KEY) || "null")
    if (v?.week === week) {
      return {
        week,
        pickId: typeof v.pickId === "string" ? v.pickId : null,
        skips: Array.isArray(v.skips) ? v.skips : [],
        unsealedIds: Array.isArray(v.unsealedIds) ? v.unsealedIds : [],
      }
    }
  } catch {
    // Ignore malformed storage
  }
  return { week, pickId: null, skips: [], unsealedIds: [] }
}

function saveWeek(state: WeekState) {
  try {
    localStorage.setItem(SKIP_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage errors
  }
}

/**
 * Weekly Unopened Parcel (Blind-Date Curio):
 * Arrives bound in twine and crimson wax showing archival clues before you
 * crack the seal to unveil the cover and title.
 */
export function WildcardCard({ books, model, taste, todayIso, onOpen }: WildcardCardProps) {
  const week = todayIso ? isoWeek(todayIso) : null
  const [state, setState] = React.useState<WeekState | null>(null)
  const [breaking, setBreaking] = React.useState(false)
  const [breakSeq, setBreakSeq] = React.useState(0)

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (week) setState(readWeek(week))
  }, [week])

  const pick = React.useMemo(() => {
    if (!week || state?.week !== week) return null
    const labelOf = (t: string) => taste.tag_weights[t]?.label ?? t
    const kept = state.pickId
      ? pickWildcard(model, books, week, state.skips, state.pickId, labelOf)
      : null
    return kept ?? pickWildcard(model, books, week, state.skips, undefined, labelOf)
  }, [week, state, books, model, taste])

  const pickId = pick?.book.id ?? null
  React.useEffect(() => {
    if (state && pickId && state.pickId !== pickId) {
      const next = { ...state, pickId }
      saveWeek(next)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState(next)
    }
  }, [state, pickId])

  if (!week || !pick) return null
  const { book } = pick
  const style = getPrimarySubgenre(book.tags).style
  const unsealed = (state?.unsealedIds ?? []).includes(book.id)

  const handleUnseal = () => {
    if (breaking || unsealed) return
    setBreaking(true)
    setBreakSeq((n) => n + 1)
    window.setTimeout(() => {
      const next: WeekState = {
        week,
        pickId: book.id,
        skips: state?.skips ?? [],
        unsealedIds: [...new Set([...(state?.unsealedIds ?? []), book.id])],
      }
      saveWeek(next)
      setState(next)
      setBreaking(false)
    }, 760)
  }

  const skip = () => {
    const next: WeekState = {
      week,
      pickId: null,
      skips: [...(state?.skips ?? []), book.id],
      unsealedIds: state?.unsealedIds ?? [],
    }
    saveWeek(next)
    setState(next)
    setBreaking(false)
  }

  const clues: string[] = []
  if (book.imprint) clues.push(`Imprint: ${book.imprint}`)
  if (book.pages) clues.push(`Length: ${book.pages} pages`)
  if (book.release_date) clues.push(`Release: ${book.release_date}`)
  if (clues.length < 3 && book.status) clues.push(`Status: ${book.status}`)

  return (
    <section
      aria-labelledby="wildcard-heading"
      className="relative overflow-hidden rounded-lg border border-[#b69872]/28 bg-gradient-to-br from-[#161211] via-[#100d0e] to-[#0b090a] p-6 shadow-2xl"
      style={{ "--genre": style.hex } as React.CSSProperties}
    >
      {!unsealed ? (
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="neuro-socket relative flex h-28 w-36 shrink-0 items-center justify-center overflow-hidden rounded border border-[#b69872]/25">
            <SpriteAnimation
              src={spritePath("sealed-parcel.webp")}
              alt="Wax-sealed archival parcel"
              frames={8}
              durationMs={760}
              mode={breaking ? "once" : "static"}
              frameIndex={0}
              playKey={breakSeq}
              className="h-full w-full"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={curioEmblemPath()}
                  alt=""
                  aria-hidden="true"
                  className="size-5 rounded-full object-contain"
                />
                <h3
                  id="wildcard-heading"
                  className="font-mono text-[10.5px] tracking-[0.18em] text-[#d8863c] uppercase"
                >
                  Weekly Mystery Blind Pick · Week {week.slice(-2)}
                </h3>
              </div>
              <span className="font-mono text-[10.5px] text-[#a99e8c]">
                {formatPrediction(book.prediction)} · fit {pick.alignment >= 0 ? "+" : ""}
                {pick.alignment.toFixed(2)}
              </span>
            </div>

            <p className="font-display text-xl italic text-[#f1e7d5]">
              A surprise book outside your usual genres—peek at the clues below, then reveal it.
            </p>

            <div className="flex flex-wrap gap-1.5 font-mono text-[10px] text-[#c7bba6]">
              {pick.outside.slice(0, 2).map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded border border-[#c49e6c]/25 bg-[#0e0c0d] px-2.5 py-0.5"
                >
                  <span className="size-1.5 rounded-full" style={{ backgroundColor: getSubgenreStyle(t).hex }} />
                  {taste.tag_weights[t]?.label ?? t}
                </span>
              ))}
              {clues.slice(0, 2).map((c) => (
                <span
                  key={c}
                  className="rounded border border-[#c49e6c]/18 bg-[#0e0c0d] px-2.5 py-0.5 text-[#a99e8c]"
                >
                  {c}
                </span>
              ))}
            </div>

            <div className="mt-1.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={breaking}
                onClick={handleUnseal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b83240]/75 bg-gradient-to-b from-[#8c1d28] to-[#5e1119] px-3.5 py-1.5 font-mono text-[10.5px] font-semibold tracking-wider text-[#f8eae4] uppercase transition-colors hover:from-[#a02330] disabled:opacity-60"
              >
                <KeyRoundIcon className="size-3.5" />
                <span>{breaking ? "Revealing..." : "Reveal Mystery Book"}</span>
              </button>
              <button
                type="button"
                onClick={skip}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b69872]/25 bg-[#120f10] px-3 py-1.5 font-mono text-[10.5px] tracking-wider text-[#a69b89] uppercase transition-colors hover:text-[#f3e8d6]"
              >
                <ShuffleIcon className="size-3.5" />
                <span>Pick Another</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative flex flex-col gap-5 sm:flex-row">
          <div className="shrink-0">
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
              size="sm"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                id="wildcard-heading"
                className="font-mono text-[10.5px] tracking-[0.18em] text-[#d8863c] uppercase"
              >
                Mystery Book Revealed · Week {week.slice(-2)}
              </h3>
              <span className="font-mono text-[10.5px] text-[#a99e8c]">
                {formatPrediction(book.prediction)} · fit {pick.alignment >= 0 ? "+" : ""}
                {pick.alignment.toFixed(2)}
              </span>
            </div>
            <p className="font-display text-2xl font-semibold text-[#f3e8d6]">
              <DecodedText text={book.title} triggerKey={`${book.id}-${unsealed}`} durationMs={760} />
            </p>
            <p className="-mt-1 text-xs text-[#a99e8c]">{book.author}</p>
            {pick.outside.length > 0 && (
              <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#b4a792]">
                <span>Beyond your usual genres:</span>
                {pick.outside.slice(0, 2).map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 font-mono">
                    <span className="size-1.5 rounded-full" style={{ backgroundColor: getSubgenreStyle(t).hex }} />
                    {taste.tag_weights[t]?.label ?? t}
                  </span>
                ))}
              </p>
            )}
            {pick.reasons.length > 0 && (
              <p className="font-mono text-[10.5px] text-[#cfa15a]">{pick.reasons.join(" · ")}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpen(book)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/55 bg-[#251a12] px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider text-[#f3e8d6] uppercase transition-colors hover:border-[#d8863c]"
              >
                <span>Open Book Details</span>
                <ArrowRightIcon className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={skip}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b69872]/22 px-3 py-1.5 font-mono text-[10.5px] tracking-wider text-[#9e9381] uppercase transition-colors hover:text-[#f3e8d6]"
              >
                <ShuffleIcon className="size-3.5" />
                <span>Try Another Pick</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
