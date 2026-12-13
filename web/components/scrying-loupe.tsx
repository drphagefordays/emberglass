"use client"

import * as React from "react"
import type { ScoredBook, TasteData } from "@/lib/types"
import { formatPrediction } from "@/lib/scoring"
import { computeTonalProfile } from "@/lib/tonal-profile"

interface ScryingLoupeProps {
  active: boolean
  book: ScoredBook | null
  taste: TasteData
}

/**
 * Engraved-Memory Scrying Loupe (The Tainted Cup × Sherlock Holmes):
 * Hold Shift anywhere or toggle the brass loupe on the wrought-iron rail to
 * sweep a smoked-brass lens over any cover and expose Bayesian μ ± σ star
 * predictions, signed deductive clue pushes, and 4-point affinity scores.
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
        { label: "Genre", val: bd.tagScore },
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
  const tone = book ? computeTonalProfile(book) : null

  return (
    <div aria-hidden="true" className="scrying-loupe" style={{ left: pos.x, top: pos.y }}>
      <div className="font-mono text-[8.5px] tracking-[0.24em] text-[#d8863c] uppercase">
        Engraved Scrying Glass
      </div>

      {book && tone ? (
        <div className="mt-1.5 flex w-full flex-col items-center gap-1">
          <div className="font-display line-clamp-2 text-[15px] leading-tight font-semibold text-[#f3e8d6]">
            {book.title}
          </div>
          <div className="rounded border border-[#cfa15a]/40 bg-[#18130e]/90 px-2.5 py-0.5 font-mono text-[11.5px] font-semibold text-[#ebd09c]">
            {pred ?? `${book.match_score}%`}
          </div>
          {topTag && (
            <div className="max-w-full truncate font-mono text-[9px] text-[#b4a792]">
              {topTag} · {book.match_score}% P(≥4★)
            </div>
          )}
          <div className="mt-0.5 grid w-full grid-cols-4 gap-1 px-1 font-mono text-[8px] text-[#a79c8a]">
            <div className="rounded bg-black/50 py-0.5">
              <div className="text-[#8e8476]">GLM</div>
              <div className="font-semibold text-[#ece3d2]">{tone.gloom}</div>
            </div>
            <div className="rounded bg-black/50 py-0.5">
              <div className="text-[#8e8476]">MAG</div>
              <div className="font-semibold text-[#d8863c]">{tone.magic}</div>
            </div>
            <div className="rounded bg-black/50 py-0.5">
              <div className="text-[#8e8476]">MYS</div>
              <div className="font-semibold text-[#cfa15a]">{tone.mystery}</div>
            </div>
            <div className="rounded bg-black/50 py-0.5">
              <div className="text-[#8e8476]">VOW</div>
              <div className="font-semibold text-[#c596b3]">{tone.intrigue}</div>
            </div>
          </div>
          {pushes.length > 0 && (
            <div className="mt-0.5 flex flex-wrap justify-center gap-1 font-mono text-[8.5px]">
              {pushes.map((p) => (
                <span
                  key={p.label}
                  className={`rounded border px-1.5 py-0.5 ${
                    p.val > 0
                      ? "border-[#cfa15a]/35 bg-[#221910]/90 text-[#e4b672]"
                      : "border-[#8c1d28]/50 bg-[#231013]/90 text-[#df8f97]"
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
          <p className="font-display text-sm italic text-[#d5c8b3]">Pass glass over any volume</p>
          <p className="font-mono text-[9px] text-[#948977]">Exposes Bayesian μ ± σ &amp; 4-axis chemistry</p>
        </div>
      )}
    </div>
  )
}
