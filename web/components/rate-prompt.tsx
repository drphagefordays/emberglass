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
import { SparklesIcon, StarIcon, XIcon } from "lucide-react"
import type { ScoredBook, TasteData } from "@/lib/types"
import type { Model } from "@/lib/model"
import { ratingWord } from "@/lib/scoring"
import { ratingPull } from "@/lib/signals"
import { subgenreEmblemPath, surfacePath } from "@/lib/assets"
import { getSubgenreStyle } from "@/lib/subgenres"
import { BookCover } from "./book-cover"

interface RatePromptProps {
  book: ScoredBook | null
  taste: TasteData
  /** The preference model, for previewing what the rating teaches it. */
  model: Model
  onRate: (bookId: string, rating: number) => void
  onTriggerBurst?: () => void
  onClose: () => void
}

/**
 * Opens when a book is marked Read and asks for a star rating.
 * Styled in Emberglass dark-vellum & forged brass, previewing which genres
 * the rating will pull up or down in real time.
 */
export function RatePrompt({
  book,
  taste,
  model,
  onRate,
  onTriggerBurst,
  onClose,
}: RatePromptProps) {
  const cornerUrl = `url(${surfacePath("iron-filigree-corner.webp")})`

  return (
    <Dialog
      open={book !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogBackdrop className="bg-black/78 backdrop-blur-xs" />
      <DialogContent className="relative w-[min(92vw,28rem)] overflow-hidden rounded-lg border border-[#cfa15a]/45 bg-gradient-to-b from-[#171213] via-[#110d0f] to-[#0b090b] p-0 text-[#ece3d2] shadow-[0_28px_72px_rgba(0,0,0,0.92)]">
        <div className="iron-corner iron-corner--tl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--tr" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--bl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--br" style={{ backgroundImage: cornerUrl }} />

        {book && (
          <RatePromptBody
            key={book.id}
            book={book}
            taste={taste}
            model={model}
            onRate={onRate}
            onTriggerBurst={onTriggerBurst}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function RatePromptBody({
  book,
  taste,
  model,
  onRate,
  onTriggerBurst,
  onClose,
}: RatePromptProps & { book: ScoredBook }) {
  const [draft, setDraft] = React.useState<number>(book.rating ?? 0)
  const [hoverStar, setHoverStar] = React.useState<number | null>(null)

  const pull = React.useMemo(
    () =>
      draft > 0
        ? ratingPull(model, model.vectors.get(book.id) ?? model.featuresOf(book), draft)
        : {},
    [model, book, draft]
  )
  const affected = book.matched_tags.filter((t) => taste.tag_weights[t]).slice(0, 3)
  const shownStars = hoverStar ?? draft

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 left-1/2 h-32 w-72 -translate-x-1/2 rounded-full bg-[#d8863c]/16 blur-3xl"
      />

      <button
        type="button"
        onClick={onClose}
        aria-label="Close rating dialog"
        className="absolute top-3 right-3 z-20 flex size-7 cursor-pointer items-center justify-center rounded border border-[#b69872]/25 bg-[#151112] text-[#a69b89] transition-colors hover:border-[#cfa15a] hover:text-[#f5ebd8]"
      >
        <XIcon className="size-3.5" />
      </button>

      <div className="relative z-10 flex gap-4 p-5 pr-11">
        <div className="shrink-0">
          <BookCover
            bookId={book.id}
            isbns={bookIsbns(book)}
            title={book.title}
            author={book.author}
            coverUrl={book.cover_url}
            imprint={book.imprint}
            releaseDate={book.release_date}
            tags={book.matched_tags}
            honors={book.honors}
            size="sm"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-[#d8863c] uppercase">
            <SparklesIcon className="size-3" />
            <span>Finished Reading</span>
          </p>
          <DialogTitle className="font-display mt-1 text-2xl leading-tight font-semibold text-[#f5ebd8]">
            How was {book.title}?
          </DialogTitle>
          <DialogDescription className="mt-0.5 text-xs text-[#a69b89]">
            {book.author}
          </DialogDescription>

          {/* Clickable 1–5 Star Rating Row (supports half-star toggle via double-tap or clean 1–5) */}
          <div
            className="mt-3.5 flex items-center gap-1"
            onMouseLeave={() => setHoverStar(null)}
            role="radiogroup"
            aria-label={`Rate ${book.title}`}
          >
            {[1, 2, 3, 4, 5].map((n) => {
              const filled = shownStars >= n
              return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={draft === n}
                  aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                  onMouseEnter={() => setHoverStar(n)}
                  onClick={() => setDraft(n)}
                  className="cursor-pointer p-0.5 transition-transform hover:scale-120"
                >
                  <StarIcon
                    className={`size-6 transition-colors ${
                      filled
                        ? "fill-[#d8863c] text-[#f4cf8e] drop-shadow-[0_0_10px_rgba(216,134,60,0.45)]"
                        : "text-[#4e463e] hover:text-[#9c7a4c]"
                    }`}
                  />
                </button>
              )
            })}
          </div>

          <p className="mt-1.5 font-mono text-[11px] text-[#e8be7d]" aria-live="polite">
            {draft > 0 ? `${draft.toFixed(1)} ★ · ${ratingWord(draft)}` : ratingWord(0)}
          </p>
        </div>
      </div>

      {/* Live Genre Taste Impact Preview */}
      <div className="relative z-10 border-t border-[#b69872]/18 bg-[#0c0a0b]/85 px-5 py-3.5">
        <p className="font-mono text-[9.5px] tracking-[0.16em] text-[#9b907f] uppercase">
          How this rating updates your recommendations
        </p>
        {affected.length === 0 ? (
          <p className="mt-1 text-xs text-[#8d8374]">
            Your rating will be saved on this book without shifting genre weights.
          </p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {affected.map((tag) => {
              const st = getSubgenreStyle(tag)
              const med = subgenreEmblemPath(tag)
              const delta = Math.round((pull[tag] ?? 0) * 100) / 100
              return (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#b69872]/25 bg-[#141011] py-0.5 pr-2.5 pl-1 font-mono text-[10.5px] text-[#e5dac6]"
                >
                  {med ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={med} alt="" aria-hidden="true" className="size-4 rounded-full object-contain" />
                  ) : (
                    <span className="ml-1 size-1.5 rounded-full" style={{ backgroundColor: st.hex }} />
                  )}
                  <span>{taste.tag_weights[tag]?.label ?? tag}</span>
                  <span
                    className={
                      delta > 0
                        ? "text-[#8dd69d]"
                        : delta < 0
                          ? "text-[#e58c95]"
                          : "text-[#8d8374]"
                    }
                  >
                    {delta > 0 ? `+${delta.toFixed(2)}` : delta < 0 ? delta.toFixed(2) : "±0"}
                  </span>
                </span>
              )
            })}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="relative z-10 flex items-center justify-end gap-2.5 border-t border-[#b69872]/18 bg-[#0e0b0c] px-5 py-3.5">
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded border border-[#b69872]/25 bg-transparent px-3.5 py-1.5 font-mono text-[10.5px] tracking-wider text-[#a69b89] uppercase transition-colors hover:border-[#cfa15a]/50 hover:text-[#f5ebd8]"
        >
          Skip for now
        </button>
        <button
          type="button"
          disabled={draft <= 0}
          onClick={() => {
            onRate(book.id, draft)
            if (draft >= 4.5) onTriggerBurst?.()
            onClose()
          }}
          className="cursor-pointer rounded border border-[#d8863c]/75 bg-gradient-to-b from-[#331f13] to-[#1e120c] px-4 py-1.5 font-mono text-[10.5px] font-semibold tracking-wider text-[#f9ebd4] uppercase shadow-lg transition-all hover:border-[#f0c784] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Save Rating
        </button>
      </div>
    </div>
  )
}
