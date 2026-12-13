"use client"

import * as React from "react"
import type { ScoredBook, TasteData } from "@/lib/types"
import { formatPrediction } from "@/lib/scoring"

interface ScryingLoupeProps {
  active: boolean
  book: ScoredBook | null
  taste: TasteData
}

/**
 * The Smoked-Brass Scrying Loupe:
 * Activated by holding Shift or toggling "Scry" in the header. Tracks the
 * pointer as an oxidized-brass magnifying lens that burns away surface
 * obscurity to reveal the raw Bayesian preference model internals in warm
 * ember-ink marginalia.
 */
export function ScryingLoupe({ active, book, taste }: ScryingLoupeProps) {
  const [pos, setPos] = React.useState<{ x: number; y: number } | null>(null)

  React.useEffect(() => {
    if (!active) return
    const onMove = (e: PointerEvent) => {
      setPos({ x: e.clientX, y: e.clientY })
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    return () => window.removeEventListener("pointermove", onMove)
  }, [active])

  if (!active || !pos) return null

  const bd = book?.breakdown
  const pushes: { label: string; val: number }[] = bd
    ? [
        { label: "Subgenres", val: bd.tagScore },
        { label: "Honors", val: bd.awardScore },
        { label: "Imprint", val: bd.imprintScore },
        { label: "Series", val: bd.affinityBonus },
      ]
        .filter((x) => x.val !== 0)
        .sort((a, b) => Math.abs(b.val) - Math.abs(a.val))
        .slice(0, 3)
    : []

  const pred = book ? formatPrediction(book.prediction) : null
  const topTag = book?.matched_tags?.[0]
    ? taste.tag_weights?.[book.matched_tags[0]]?.label ?? book.matched_tags[0]
    : null

  return (
    <div
      aria-hidden="true"
      className="scrying-loupe"
      style={{ left: pos.x, top: pos.y }}
    >
      <div className="font-mono text-[9px] tracking-[0.22em] text-[#cf7b34] uppercase">
        Scrying Glass
      </div>

      {book ? (
        <div className="mt-1.5 flex w-full flex-col items-center gap-1.5">
          <div className="font-display line-clamp-2 text-[15px] leading-tight font-semibold text-[#f3e8d6]">
            {book.title}
          </div>
          <div className="rounded border border-[#cf7b34]/40 bg-[#1a1510]/90 px-2.5 py-0.5 font-mono text-[12px] font-semibold text-[#e8b46d]">
            {pred ?? `${book.match_score}%`}
          </div>
          {topTag && (
            <div className="truncate font-mono text-[9.5px] text-[#b4a792]">
              {topTag} · {book.match_score}% P(≥4★)
            </div>
          )}
          {pushes.length > 0 && (
            <div className="mt-0.5 flex flex-wrap justify-center gap-1 font-mono text-[9px]">
              {pushes.map((p) => (
                <span
                  key={p.label}
                  className={`rounded border px-1.5 py-0.5 ${
                    p.val > 0
                      ? "border-[#cf7b34]/35 bg-[#231910]/90 text-[#e4b672]"
                      : "border-[#962b33]/40 bg-[#231214]/90 text-[#d88990]"
                  }`}
                >
                  {p.label} {p.val > 0 ? `+${p.val}` : p.val}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-2 space-y-1">
          <p className="font-display text-sm italic text-[#d5c8b3]">
            Pass glass over any volume
          </p>
          <p className="font-mono text-[9.5px] text-[#948977]">
            Reveals Bayesian μ ± σ &amp; clue weights
          </p>
        </div>
      )}
    </div>
  )
}
