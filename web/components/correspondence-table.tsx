"use client"

import * as React from "react"
import {
  BookOpenIcon,
  CheckIcon,
  CompassIcon,
  FlaskConicalIcon,
  Loader2Icon,
  MailOpenIcon,
  PlusIcon,
  RotateCcwIcon,
  ShuffleIcon,
  SparklesIcon,
  StampIcon,
  XIcon,
} from "lucide-react"
import type { PairSide, ScoredBook, TasteData } from "@/lib/types"
import {
  ARCHETYPES,
  type ArchetypeMatchup,
  type Model,
  type ResolvedTheme,
  type ThemeDecisionArgs,
  tagWeightView,
} from "@/lib/model"
import type { DynamicTheme, HorizonNudge } from "@/lib/themes"
import { subgenreEmblemPath, surfacePath } from "@/lib/assets"
import { getSubgenreStyle } from "@/lib/subgenres"
import { DecodedText } from "./decoded-text"
import { WildcardCard } from "./wildcard-card"

export interface CorrespondenceTableProps {
  books: ScoredBook[]
  model: Model
  taste: TasteData
  dynamicThemes?: DynamicTheme[]
  horizonNudges?: HorizonNudge[]
  themeCandidates?: ResolvedTheme[]
  scoutingThemeKey?: string | null
  todayIso: string | null
  onRecordMatchup: (pair: { a: PairSide; b: PairSide; winner: "a" | "b" }) => void
  onOpenBook: (book: ScoredBook) => void
  onToggleSeal?: (bookId: string) => void
  onMixInCrucible?: (book: ScoredBook) => void
  onThemeDecision?: (args: ThemeDecisionArgs) => void
  onAddCustomTheme?: (name: string) => void
  onScoutTheme?: (themeKey: string, label: string) => void
  steeringEnabled?: boolean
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
  dynamicThemes = [],
  horizonNudges = [],
  themeCandidates = [],
  scoutingThemeKey = null,
  todayIso,
  onRecordMatchup,
  onOpenBook,
  onToggleSeal,
  onMixInCrucible,
  onThemeDecision,
  onAddCustomTheme,
  onScoutTheme,
  steeringEnabled = true,
}: CorrespondenceTableProps) {
  const [quizMode, setQuizMode] = React.useState<QuizMode>("directions")
  const [customThemeInput, setCustomThemeInput] = React.useState("")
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
          <p className="mt-1.5 font-mono text-[10.5px] text-[#8dc79b]">
            {steeringEnabled
              ? "Private weekly scan steering active · Ratings, reading log & marginalia stay encrypted"
              : "On-device mode · Enable weekly scan steering in Cloud Sync anytime"}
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

      {/* Theme Horizons & Adjacent Genres (<75% Nudges + New Themes Spotted) */}
      <section className="space-y-6 rounded-lg border border-[#9a72b0]/32 bg-gradient-to-br from-[#130e16]/95 via-[#100d10]/95 to-[#0c0a0b]/95 p-6 shadow-2xl">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#b69872]/18 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] text-[#cda2e6] uppercase">
              <CompassIcon className="size-3.5" />
              Expand Your Horizons · &lt;75% Stretch Themes &amp; Voices
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold text-[#f3e8d6]">
              Adjacent Genres, Finer Themes &amp; New Authors
            </h2>
            <p className="mt-0.5 max-w-2xl text-xs text-[#a69b89]">
              Gentle nudges outside your core shelves. Accept emerging motifs, scout fresh books online for any adjacent
              genre, or save a &lt;75% stretch volume to automatically inscribe its author.
            </p>
          </div>
          {onAddCustomTheme && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const clean = customThemeInput.trim()
                if (!clean) return
                onAddCustomTheme(clean)
                setCustomThemeInput("")
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={customThemeInput}
                onChange={(e) => setCustomThemeInput(e.target.value)}
                placeholder="Track custom theme..."
                className="h-8 w-44 rounded border border-[#b69872]/28 bg-[#0b090a] px-2.5 text-xs text-[#f3e8d6] outline-none placeholder:text-[#746b5f] focus:border-[#cfa15a]"
              />
              <button
                type="submit"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/55 bg-[#231811] px-3 font-mono text-[10px] font-semibold text-[#f5ebd8] uppercase hover:border-[#e6b669]"
              >
                <PlusIcon className="size-3" />
                Track
              </button>
            </form>
          )}
        </div>

        {/* Adjacent Frontier Genres Grid */}
        {dynamicThemes.some((t) => t.horizonKind !== "core") && (
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#e8c68b] uppercase">
                Adjacent &amp; Frontier Genres
              </h3>
              <span className="font-mono text-[9.5px] text-[#9b907f]">Click Scout to pull fresh books online</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {dynamicThemes
                .filter((t) => t.horizonKind !== "core")
                .map((t) => {
                  const ThemeIcon = t.style.icon
                  return (
                    <div
                      key={t.key}
                      className="flex flex-col justify-between gap-2.5 rounded-md border border-[#b69872]/20 bg-[#120e13]/92 p-3.5"
                      style={{ borderLeftWidth: 2, borderLeftColor: t.hex }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#f4ead7]">
                            <ThemeIcon className="size-3.5 shrink-0" style={{ color: t.hex }} />
                            <span className="truncate">{t.label}</span>
                          </span>
                          <span className="shrink-0 font-mono text-[9.5px] text-[#cda2e6]">
                            {t.frontierCount} &lt;75%
                          </span>
                        </div>
                        {t.description && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#9d9284]">
                            {t.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="font-mono text-[9.5px] text-[#8d8374]">
                          {t.count} {t.count === 1 ? "vol" : "vols"} · {t.newAuthorCount} new{" "}
                          {t.newAuthorCount === 1 ? "voice" : "voices"}
                        </span>
                        {onScoutTheme && (
                          <button
                            type="button"
                            disabled={scoutingThemeKey !== null}
                            onClick={() => onScoutTheme(t.key, t.label)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#b982d8]/45 bg-[#201326] px-2.5 py-1 font-mono text-[9.5px] font-semibold text-[#efd8fa] uppercase hover:border-[#d3a4ec] disabled:opacity-50"
                          >
                            {scoutingThemeKey === t.key ? (
                              <Loader2Icon className="size-3 animate-spin" />
                            ) : (
                              <SparklesIcon className="size-3 text-[#cfa15a]" />
                            )}
                            <span>{scoutingThemeKey === t.key ? "Scouting..." : "Scout Online"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
            </div>
          </div>
        )}

        {/* <75% Stretch Picks by Different Authors */}
        {horizonNudges.length > 0 && (
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#dcb5f5] uppercase">
                &lt;75% Stretch Picks · Different Authors
              </h3>
              <span className="font-mono text-[9.5px] text-[#9b907f]">
                Saving auto-inscribes the author to your roster
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {horizonNudges.slice(0, 4).map((n) => {
                const sealed = n.book.user_signal === "liked"
                return (
                  <div
                    key={n.book.id}
                    className="flex items-start gap-3 rounded-md border border-[#b69872]/20 bg-[#141015]/92 p-3"
                    style={{ borderLeftWidth: 2, borderLeftColor: n.themeHex }}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBook(n.book)}
                      className="h-20 w-13 shrink-0 cursor-pointer overflow-hidden rounded-xs border border-[#b69872]/30 bg-black"
                    >
                      {n.book.cover_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={n.book.cover_url}
                          alt={`${n.book.title} cover`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-[#cfa15a]">
                          TBA
                        </div>
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenBook(n.book)}
                          className="font-display cursor-pointer truncate text-left text-lg leading-tight font-semibold text-[#f4ead7] hover:text-[#f0c784]"
                        >
                          {n.book.title}
                        </button>
                        <span
                          className="shrink-0 rounded border px-1.5 py-0.5 font-mono text-[8.5px] font-semibold uppercase"
                          style={{ borderColor: `${n.themeHex}55`, color: n.themeHex }}
                        >
                          {n.badge}
                        </span>
                      </div>
                      <div className="text-xs text-[#a69b89]">{n.book.author}</div>
                      <p className="mt-1 font-mono text-[9.5px] text-[#c7b3d1]">{n.reason}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenBook(n.book)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/40 bg-[#221811] px-2 py-0.5 font-mono text-[9.5px] text-[#f3e6d0] uppercase hover:border-[#e6b669]"
                        >
                          <BookOpenIcon className="size-2.5" />
                          Open
                        </button>
                        {onToggleSeal && (
                          <button
                            type="button"
                            onClick={() => onToggleSeal(n.book.id)}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                              sealed
                                ? "border-[#d46972]/70 bg-[#7a1923] text-[#fbece6]"
                                : "border-[#b69872]/25 bg-[#120f10] text-[#c5b9a6] hover:border-[#b83240]"
                            }`}
                          >
                            <StampIcon className="size-2.5" />
                            {sealed ? "Saved" : "Save"}
                          </button>
                        )}
                        {onMixInCrucible && (
                          <button
                            type="button"
                            onClick={() => onMixInCrucible(n.book)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#9a72b0]/35 bg-[#1b1222] px-2 py-0.5 font-mono text-[9.5px] text-[#dfc3f2] uppercase hover:border-[#d8863c]"
                          >
                            <FlaskConicalIcon className="size-2.5" />
                            Crucible
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* New Finer Themes Spotted (data/themes.json candidates) */}
        {themeCandidates.length > 0 && onThemeDecision && (
          <div className="border-t border-[#b69872]/15 pt-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#f0c784] uppercase">
                New Motifs &amp; Sub-Themes Spotted ({themeCandidates.length})
              </h3>
              <span className="font-mono text-[9.5px] text-[#9b907f]">
                Accept to add finer axes under their parent genre
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {themeCandidates.map((cand) => {
                const parentLabel = cand.parent ? taste.tag_weights?.[cand.parent]?.label ?? cand.parent : null
                const st = getSubgenreStyle(cand.parent ?? cand.key)
                return (
                  <div
                    key={cand.key}
                    className="flex flex-col justify-between gap-2 rounded-md border border-[#b69872]/20 bg-[#120f10]/90 p-3"
                    style={{ borderLeftWidth: 2, borderLeftColor: st.hex }}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-[#f3e8d6]">{cand.label}</span>
                        {parentLabel && (
                          <span className="font-mono text-[9.5px] text-[#9b907f]">under {parentLabel}</span>
                        )}
                      </div>
                      {cand.description && (
                        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#a69b89]">
                          {cand.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onThemeDecision({ decision: "accept", theme: cand.key })}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/55 bg-[#241a12] px-2.5 py-1 font-mono text-[9.5px] font-semibold text-[#f5ebd8] uppercase hover:border-[#e6b669]"
                      >
                        <CheckIcon className="size-3 text-[#9be2aa]" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => onThemeDecision({ decision: "reject", theme: cand.key })}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#b69872]/20 px-2.5 py-1 font-mono text-[9.5px] text-[#9b907f] uppercase hover:border-[#b83240] hover:text-[#f2c8cd]"
                      >
                        <XIcon className="size-3" />
                        Dismiss
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {/* Live Genre Bayesian Affinity Ledger with Instant Delta Highlights */}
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
