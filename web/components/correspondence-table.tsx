"use client"

import * as React from "react"
import {
  BookOpenIcon,
  CheckIcon,
  MailOpenIcon,
  RotateCcwIcon,
  ShuffleIcon,
  StampIcon,
} from "lucide-react"
import type { PairSide, ScoredBook, TasteData } from "@/lib/types"
import { ARCHETYPES, type ArchetypeMatchup, type Model, tagWeightView } from "@/lib/model"
import { subgenreEmblemPath, surfacePath } from "@/lib/assets"
import { getSubgenreStyle } from "@/lib/subgenres"
import { DecodedText } from "./decoded-text"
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
type QuizMode = "directions" | "library"

/**
 * Deterministically build varied contrasting book pairs from the user's own
 * library so they can keep training Emberglass beyond the 4 starter rounds.
 */
function buildLibraryMatchups(books: ScoredBook[]): [ScoredBook, ScoredBook][] {
  const eligible = books.filter(
    (b) => b.user_signal !== "dismissed" && (b.tags?.length ?? 0) > 0
  )
  if (eligible.length < 2) return []

  const pairs: [ScoredBook, ScoredBook][] = []
  const used = new Set<string>()
  // Prefer pairs with distinct primary genres so every pick teaches the model clearly
  for (let i = 0; i < eligible.length; i++) {
    for (let j = i + 1; j < eligible.length; j++) {
      const a = eligible[i]
      const b = eligible[j]
      if ((a.tags?.[0] ?? "") === (b.tags?.[0] ?? "")) continue
      const key = `${a.id}::${b.id}`
      if (used.has(key)) continue
      used.add(key)
      pairs.push([a, b])
      if (pairs.length >= 24) break
    }
    if (pairs.length >= 24) break
  }

  // Fallback if all library books share one tag
  if (pairs.length === 0) {
    for (let i = 0; i + 1 < eligible.length; i += 2) {
      pairs.push([eligible[i], eligible[i + 1]])
    }
  }
  return pairs
}

export function CorrespondenceTable({
  books,
  model,
  taste,
  todayIso,
  onRecordMatchup,
  onOpenBook,
}: CorrespondenceTableProps) {
  const [quizMode, setQuizMode] = React.useState<QuizMode>("directions")
  const [duelIndex, setDuelIndex] = React.useState(0)
  const [libIndex, setLibIndex] = React.useState(0)
  const [pickedSides, setPickedSides] = React.useState<Record<string, "a" | "b">>({})
  const [pickedLibSide, setPickedLibSide] = React.useState<"a" | "b" | null>(null)
  const [weightSnapshot, setWeightSnapshot] = React.useState<{
    weights: Record<string, number>
    seq: number
  } | null>(null)
  const deltaTimerRef = React.useRef<number | null>(null)

  const activeDuel: ArchetypeMatchup = ARCHETYPES[duelIndex % ARCHETYPES.length]
  const picked = pickedSides[activeDuel.id]

  const libraryPairs = React.useMemo(() => buildLibraryMatchups(books), [books])
  const activeLibPair =
    libraryPairs.length > 0 ? libraryPairs[libIndex % libraryPairs.length] : null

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

  const captureWeightSnapshot = React.useCallback(() => {
    const snap: Record<string, number> = {}
    for (const g of sortedGenres) snap[g.key] = g.weight
    setWeightSnapshot((prev) => ({ weights: snap, seq: (prev?.seq ?? 0) + 1 }))
    if (deltaTimerRef.current) window.clearTimeout(deltaTimerRef.current)
    deltaTimerRef.current = window.setTimeout(() => setWeightSnapshot(null), 2800)
  }, [sortedGenres])

  React.useEffect(() => {
    return () => {
      if (deltaTimerRef.current) window.clearTimeout(deltaTimerRef.current)
    }
  }, [])

  const handleChooseDirection = (side: "a" | "b") => {
    captureWeightSnapshot()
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

  const handleChooseLibraryBook = (side: "a" | "b") => {
    if (!activeLibPair) return
    captureWeightSnapshot()
    setPickedLibSide(side)
    const [a, b] = activeLibPair
    onRecordMatchup({
      a: { title: a.title, tags: a.tags ?? [] },
      b: { title: b.title, tags: b.tags ?? [] },
      winner: side,
    })
    window.setTimeout(() => {
      setPickedLibSide(null)
      setLibIndex((i) => i + 1)
    }, 540)
  }

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-9 px-5 pt-2 pb-24 sm:px-9 lg:px-12">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-[#b69872]/20 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="font-mono text-[10px] tracking-[0.22em] text-[#d8863c] uppercase">
            Taste Quiz · Train Your Recommendations
          </p>
          <h1 className="font-display mt-1 text-4xl font-semibold text-[#f3e9d6]">
            Pick Your Favorite Reading Direction
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#a69b89]">
            Choose between story archetypes or pit books from your own library head-to-head. Every pick updates
            your live genre scores below in real time.
          </p>
        </div>

        {/* Mode Switcher: Starter Directions vs Endless Library Book Matchups */}
        <div className="inline-flex self-start rounded border border-[#b69872]/28 bg-[#100d0e]/90 p-0.5 lg:self-auto">
          <button
            type="button"
            onClick={() => setQuizMode("directions")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors ${
              quizMode === "directions"
                ? "bg-[#2a1a11] text-[#f5e7cf]"
                : "text-[#9b907f] hover:text-[#ece3d2]"
            }`}
          >
            <MailOpenIcon className="size-3" />
            <span>Story Directions</span>
          </button>
          <button
            type="button"
            disabled={libraryPairs.length === 0}
            onClick={() => setQuizMode("library")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors disabled:opacity-40 ${
              quizMode === "library"
                ? "bg-[#2a1a11] text-[#f5e7cf]"
                : "text-[#9b907f] hover:text-[#ece3d2]"
            }`}
          >
            <BookOpenIcon className="size-3" />
            <span>Your Library Books</span>
          </button>
        </div>
      </header>

      {/* Blackened Oak Desk: Head-to-Head Taste Duels */}
      <section
        aria-label="Taste Quiz Head-to-Head"
        className="relative overflow-hidden rounded-lg border border-[#b69872]/25 p-6 shadow-2xl sm:p-8"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(11,10,11,0.72), rgba(8,7,8,0.88)), ${oakUrl}`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {quizMode === "directions" ? (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#cfa15a] uppercase">
                <MailOpenIcon className="size-3.5" />
                <span>
                  Round {(duelIndex % ARCHETYPES.length) + 1} of {ARCHETYPES.length}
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
                  title="Restart all four story rounds"
                  className="ml-1 inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-[#b69872]/20 bg-[#120f10] px-2 font-mono text-[9.5px] text-[#9b907f] hover:text-[#ece3d2]"
                >
                  <RotateCcwIcon className="size-3" />
                  Reset
                </button>
              </div>
            </div>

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
                    onClick={() => handleChooseDirection(sideKey)}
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
                            Option {sideKey.toUpperCase()}
                          </span>
                          <h2 className="font-display mt-0.5 text-2xl leading-tight font-semibold text-[#f4ead7] group-hover:text-[#ecc483]">
                            <DecodedText
                              text={side.title}
                              triggerKey={`${activeDuel.id}-${sideKey}`}
                              durationMs={520}
                            />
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
                        {isPicked ? "Chosen · Taste Updated" : "Choose This Direction"}
                      </span>
                      <span className="text-[#7f7668]">→</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </>
        ) : activeLibPair ? (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#cfa15a] uppercase">
                <BookOpenIcon className="size-3.5" />
                <span>
                  Library Matchup {(libIndex % libraryPairs.length) + 1} of {libraryPairs.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPickedLibSide(null)
                  setLibIndex((i) => i + 1)
                }}
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded border border-[#b69872]/25 bg-[#120f10] px-2.5 font-mono text-[9.5px] text-[#cfc3b0] uppercase hover:border-[#cfa15a] hover:text-white"
              >
                <ShuffleIcon className="size-3" />
                <span>Skip Pair</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {(["a", "b"] as const).map((sideKey, idx) => {
                const book = activeLibPair[idx]
                const isPicked = pickedLibSide === sideKey
                return (
                  <button
                    key={`${book.id}-${libIndex}`}
                    type="button"
                    data-picked={isPicked ? "true" : undefined}
                    onClick={() => handleChooseLibraryBook(sideKey)}
                    className="eg-letter-envelope group flex min-h-[250px] cursor-pointer flex-col justify-between p-6 pt-12 text-left"
                  >
                    <div aria-hidden="true" className="eg-letter-flap" />

                    <div className="relative z-10 flex items-start gap-4">
                      <div className="h-28 w-19 shrink-0 overflow-hidden rounded border border-[#cfa15a]/35 bg-black shadow-xl">
                        {book.cover_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={book.cover_url}
                            alt={`${book.title} cover`}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-[#cfa15a]">
                            TBA
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <span className="font-mono text-[9.5px] tracking-[0.2em] text-[#cfa15a] uppercase">
                          Book {sideKey.toUpperCase()}
                        </span>
                        <h2 className="font-display mt-0.5 text-2xl leading-tight font-semibold text-[#f4ead7] group-hover:text-[#ecc483]">
                          <DecodedText text={book.title} triggerKey={`${book.id}-${libIndex}`} durationMs={520} />
                        </h2>
                        <p className="mt-0.5 text-xs text-[#a69b89]">{book.author}</p>
                        {book.synopsis && (
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#c9bda8]">
                            {book.synopsis}
                          </p>
                        )}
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

                    <div className="relative z-10 mt-4 flex flex-wrap gap-1.5">
                      {(book.tags ?? []).slice(0, 3).map((t) => (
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

                    <div className="relative z-10 mt-5 flex items-center justify-between border-t border-[#b69872]/15 pt-3 font-mono text-[10px] tracking-[0.14em] uppercase">
                      <span className={isPicked ? "text-[#e9a3a8]" : "text-[#9c7a4c] group-hover:text-[#e8be7d]"}>
                        {isPicked ? "Picked · Taste Updated" : "I'd Rather Read This One"}
                      </span>
                      <span className="text-[#7f7668]">→</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </>
        ) : null}
      </section>

      {/* Weekly Mystery Blind Pick */}
      <WildcardCard
        books={books}
        model={model}
        taste={taste}
        todayIso={todayIso}
        onOpen={onOpenBook}
      />

      {/* Live 12-Genre Bayesian Affinity Ledger with Instant Delta Highlights */}
      <section className="rounded-lg border border-[#b69872]/22 bg-[#0e0c0d]/95 p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#b69872]/15 pb-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f3e8d6]">
              Your Live Genre Preferences
            </h2>
            <p className="text-xs text-[#9b907f]">
              Updates automatically from your star ratings, saved books, and quiz picks ({model.post.events} logged{" "}
              {model.post.events === 1 ? "signal" : "signals"}).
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
            const prevW = weightSnapshot?.weights[g.key]
            const delta = prevW !== undefined ? Math.round((g.weight - prevW) * 100) / 100 : 0
            const moved = Math.abs(delta) >= 0.01

            return (
              <div
                key={g.key}
                className={`flex items-center gap-3 rounded px-1.5 py-1 transition-colors ${
                  moved
                    ? delta > 0
                      ? "bg-[#142519]/65"
                      : "bg-[#2a1216]/60"
                    : ""
                }`}
              >
                {med ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={med} alt="" aria-hidden="true" className="size-7 shrink-0 rounded-full object-contain" />
                ) : (
                  <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: style.hex }} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-[#e5dac6]">{g.label}</span>
                    <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10.5px] text-[#cfa15a]">
                      {moved && (
                        <span
                          className={`rounded px-1 text-[9.5px] font-semibold ${
                            delta > 0
                              ? "bg-[#1a3322] text-[#8fe0a1]"
                              : "bg-[#38161b] text-[#f09aa3]"
                          }`}
                        >
                          {delta > 0 ? `+${delta.toFixed(2)} ↑` : `${delta.toFixed(2)} ↓`}
                        </span>
                      )}
                      <span>
                        {g.weight.toFixed(2)} <span className="text-[#7e7668]">±{g.sd.toFixed(2)}</span>
                      </span>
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
