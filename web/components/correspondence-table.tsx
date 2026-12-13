"use client"

import * as React from "react"
import { CheckIcon, MailOpenIcon, RotateCcwIcon, StampIcon } from "lucide-react"
import type { PairSide, ScoredBook, TasteData } from "@/lib/types"
import { ARCHETYPES, type ArchetypeMatchup, type Model, tagWeightView } from "@/lib/model"
import { subgenreEmblemPath, surfacePath } from "@/lib/assets"
import { getSubgenreStyle } from "@/lib/subgenres"
import { WildcardCard } from "./wildcard-card"

export interface CorrespondenceTableProps {
  books: ScoredBook[]
  model: Model
  taste: TasteData
  todayIso: string | null
  onRecordMatchup: (pair: { a: PairSide; b: PairSide; winner: "a" | "b" }) => void
  onOpenBook: (book: ScoredBook) => void
}

const ROMAN = ["I", "II", "III", "IV"]

export function CorrespondenceTable({
  books,
  model,
  taste,
  todayIso,
  onRecordMatchup,
  onOpenBook,
}: CorrespondenceTableProps) {
  const [duelIndex, setDuelIndex] = React.useState(0)
  const [pickedSides, setPickedSides] = React.useState<Record<string, "a" | "b">>({})

  const activeDuel: ArchetypeMatchup = ARCHETYPES[duelIndex % ARCHETYPES.length]
  const picked = pickedSides[activeDuel.id]

  const oakUrl = `url(${surfacePath("archive-oak-grain.webp")})`
  const posteriorTags = React.useMemo(
    () => tagWeightView(model.post, taste),
    [model.post, taste]
  )

  const sortedGenres = React.useMemo(() => {
    return Object.entries(taste.tag_weights ?? {})
      .map(([key, meta]) => ({
        key,
        label: meta.label,
        weight: posteriorTags[key]?.weight ?? meta.weight,
        sd: posteriorTags[key]?.sd ?? 0.5,
      }))
      .sort((a, b) => b.weight - a.weight || a.label.localeCompare(b.label))
  }, [taste.tag_weights, posteriorTags])

  const handleChoose = (side: "a" | "b") => {
    setPickedSides((prev) => ({ ...prev, [activeDuel.id]: side }))
    onRecordMatchup({
      a: { title: activeDuel.a.title, tags: activeDuel.a.tags },
      b: { title: activeDuel.b.title, tags: activeDuel.b.tags },
      winner: side,
    })
    window.setTimeout(() => {
      setDuelIndex((i) => (i + 1) % ARCHETYPES.length)
    }, 520)
  }

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-10 px-6 pt-10 pb-24 sm:px-10 lg:px-14">
      {/* Header */}
      <header className="border-b border-[#b69872]/20 pb-6">
        <p className="font-mono text-[10px] tracking-[0.26em] text-[#d8863c] uppercase">
          Chapter III · Tasting &amp; Correspondence
        </p>
        <h1 className="font-display mt-1 text-4xl font-semibold text-[#f3e9d6]">
          Wax-Sealed Correspondence
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#a69b89]">
          Hover either wax-sealed letter to lift the flap and weigh two literary directions against each other.
          Every seal updates your Bayesian genre posterior below in real time.
        </p>
      </header>

      {/* Blackened Oak Desk: Side-by-Side Wax-Sealed Letter Duels */}
      <section
        aria-label="Wax-Sealed Letter Duels"
        className="relative overflow-hidden rounded-lg border border-[#b69872]/25 p-6 shadow-2xl sm:p-8"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(11,10,11,0.72), rgba(8,7,8,0.88)), ${oakUrl}`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#cfa15a] uppercase">
            <MailOpenIcon className="size-3.5" />
            <span>
              Dispatch {ROMAN[duelIndex % ARCHETYPES.length]} of {ROMAN[ARCHETYPES.length - 1]}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {ARCHETYPES.map((m, idx) => {
              const done = Boolean(pickedSides[m.id])
              const current = idx === duelIndex % ARCHETYPES.length
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDuelIndex(idx)}
                  className={`h-7 min-w-7 cursor-pointer rounded border px-2 font-mono text-[10px] transition-colors ${
                    current
                      ? "border-[#d8863c] bg-[#2a1a11] text-[#f4e6ce]"
                      : done
                        ? "border-[#8c1d28]/70 bg-[#231013] text-[#e7b5ba]"
                        : "border-[#b69872]/22 bg-[#120f10] text-[#8d8374] hover:text-[#ece3d2]"
                  }`}
                >
                  {ROMAN[idx]}
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => {
                setPickedSides({})
                setDuelIndex(0)
              }}
              title="Re-open all four dispatches"
              className="ml-1 inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-[#b69872]/20 bg-[#120f10] px-2 font-mono text-[9.5px] text-[#9b907f] hover:text-[#ece3d2]"
            >
              <RotateCcwIcon className="size-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Two Physical Wax-Sealed Envelopes */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {(["a", "b"] as const).map((sideKey) => {
            const side = activeDuel[sideKey]
            const medSrc = subgenreEmblemPath(side.tags[0])
            const isPicked = picked === sideKey

            return (
              <button
                key={`${activeDuel.id}-${sideKey}`}
                type="button"
                data-picked={isPicked ? "true" : undefined}
                onClick={() => handleChoose(sideKey)}
                className="eg-letter-envelope group flex min-h-[250px] cursor-pointer flex-col justify-between p-6 pt-14 text-left"
              >
                <div aria-hidden="true" className="eg-letter-flap" />

                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {medSrc && (
                      <div className="neuro-socket size-11 shrink-0 overflow-hidden rounded-full border border-[#cfa15a]/35 p-0.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={medSrc} alt="" aria-hidden="true" className="h-full w-full rounded-full object-contain" />
                      </div>
                    )}
                    <div>
                      <span className="font-mono text-[9.5px] tracking-[0.2em] text-[#cfa15a] uppercase">
                        Letter {sideKey.toUpperCase()}
                      </span>
                      <h2 className="font-display mt-0.5 text-2xl leading-tight font-semibold text-[#f4ead7] group-hover:text-[#ecc483]">
                        {side.title}
                      </h2>
                    </div>
                  </div>

                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-full border transition-all ${
                      isPicked
                        ? "border-[#e69298] bg-[#8c1d28] text-white shadow-[0_0_16px_rgba(184,50,64,0.6)]"
                        : "border-[#b69872]/30 bg-[#191314] text-[#cfa15a] group-hover:border-[#b83240] group-hover:bg-[#5c141c] group-hover:text-[#fae6dc]"
                    }`}
                  >
                    {isPicked ? <CheckIcon className="size-4" /> : <StampIcon className="size-4" />}
                  </span>
                </div>

                <div className="relative z-10 mt-5 space-y-3">
                  <p className="font-display text-base italic text-[#c9bda8]">{side.sub}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {side.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1.5 rounded border border-[#b69872]/22 bg-[#0d0b0c]/85 px-2.5 py-0.5 font-mono text-[10px] text-[#cfc3b0]"
                      >
                        <span
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: getSubgenreStyle(t).hex }}
                        />
                        {taste.tag_weights?.[t]?.label ?? t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="relative z-10 mt-6 flex items-center justify-between border-t border-[#b69872]/15 pt-3 font-mono text-[10px] tracking-[0.14em] uppercase">
                  <span className={isPicked ? "text-[#e9a3a8]" : "text-[#9c7a4c] group-hover:text-[#e8be7d]"}>
                    {isPicked ? "Crimson Seal Stamped" : "Press Seal to Favor This Direction"}
                  </span>
                  <span className="text-[#7f7668]">→</span>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Weekly Unopened Imperial Parcel */}
      <WildcardCard
        books={books}
        model={model}
        taste={taste}
        todayIso={todayIso}
        onOpen={onOpenBook}
      />

      {/* Live 12-Genre Bayesian Affinity Ledger */}
      <section className="rounded-lg border border-[#b69872]/22 bg-[#0e0c0d]/95 p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#b69872]/15 pb-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f3e8d6]">
              Live Genre Posterior
            </h2>
            <p className="text-xs text-[#9b907f]">
              Updated automatically from your ratings, wax seals, and sealed correspondence ({model.post.events} logged{" "}
              {model.post.events === 1 ? "event" : "events"}).
            </p>
          </div>
          <span className="font-mono text-[10px] tracking-[0.14em] text-[#cfa15a] uppercase">
            Scale 0.20 – 2.00
          </span>
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-3.5 md:grid-cols-2">
          {sortedGenres.map((g) => {
            const pct = Math.max(4, Math.min(100, ((g.weight - 0.2) / 1.8) * 100))
            const style = getSubgenreStyle(g.key)
            const med = subgenreEmblemPath(g.key)
            return (
              <div key={g.key} className="flex items-center gap-3">
                {med ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={med} alt="" aria-hidden="true" className="size-7 shrink-0 rounded-full object-contain" />
                ) : (
                  <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: style.hex }} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-[#e5dac6]">{g.label}</span>
                    <span className="shrink-0 font-mono text-[10.5px] text-[#cfa15a]">
                      {g.weight.toFixed(2)} <span className="text-[#7e7668]">±{g.sd.toFixed(2)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#1b1718]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: style.hex }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
