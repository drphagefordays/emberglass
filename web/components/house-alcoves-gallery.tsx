"use client"

import * as React from "react"
import {
  CalendarIcon,
  CompassIcon,
  FeatherIcon,
  Grid2x2Icon,
  LayersIcon,
  LayoutGridIcon,
  LibraryIcon,
  Loader2Icon,
  SparklesIcon,
  StampIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react"
import type { ReadingStatus, ScoredBook, TasteData } from "@/lib/types"
import type { AuthorResolver, FollowState } from "@/lib/follows"
import { isFollowed } from "@/lib/follows"
import { formatPrediction } from "@/lib/scoring"
import { getPrimarySubgenre } from "@/lib/subgenres"
import { horizonCutoff, type DynamicTheme } from "@/lib/themes"
import { spritePath, surfacePath } from "@/lib/assets"
import {
  type ShelfGrouping,
  buildFluidShelves,
  computeTonalProfile,
} from "@/lib/tonal-profile"
import { SpriteAnimation } from "./sprite-animation"
import { GuildCoin } from "./guild-coin"

export interface HouseAlcovesGalleryProps {
  books: ScoredBook[]
  taste: TasteData
  follows: FollowState
  authorResolver: AuthorResolver
  dynamicThemes?: DynamicTheme[]
  scoutingThemeKey?: string | null
  onOpenBook: (book: ScoredBook) => void
  onHoverBookId: (bookId: string | null) => void
  onToggleSeal: (bookId: string) => void
  onChangeStatus: (bookId: string, next: ReadingStatus | undefined) => void
  onScoutTheme?: (themeKey: string, label: string) => void
  onOpenInitiation: () => void
  onSwitchToStage?: () => void
}

type ShelfMode = "covers" | "spines"
type QuickScope = "all" | "upcoming" | "sealed" | "horizons"

function countdownBadge(book: ScoredBook): { text: string; urgent?: boolean } {
  const d = book.days_until_release
  if (d === null) return { text: book.release_date ? book.release_date.slice(0, 4) : "TBA" }
  if (d < 0) return { text: "Out Now" }
  if (d === 0) return { text: "Out Today", urgent: true }
  if (d === 1) return { text: "Tomorrow", urgent: true }
  if (d <= 21) return { text: `${d}d`, urgent: true }
  return { text: `${d}d` }
}

function spineDimensions(book: ScoredBook): { width: number; height: number } {
  const pages = book.pages ?? 360
  const width = Math.max(44, Math.min(66, Math.round(32 + pages / 18)))
  const hash = [...book.title].reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  const height = 240 + (hash % 44)
  return { width, height }
}

export function HouseAlcovesGallery({
  books,
  taste,
  follows,
  authorResolver,
  dynamicThemes = [],
  scoutingThemeKey = null,
  onOpenBook,
  onHoverBookId,
  onToggleSeal,
  onChangeStatus,
  onScoutTheme,
  onOpenInitiation,
  onSwitchToStage,
}: HouseAlcovesGalleryProps) {
  const [shelfMode, setShelfMode] = React.useState<ShelfMode>("covers")
  const [grouping, setGrouping] = React.useState<ShelfGrouping>("chronicle")
  const [scope, setScope] = React.useState<QuickScope>("all")
  const [activeTag, setActiveTag] = React.useState<string | null>(null)
  const [followedOnly, setFollowedOnly] = React.useState(false)

  const stageRef = React.useRef<HTMLDivElement>(null)
  const oakUrl = `url(${surfacePath("archive-oak-grain.webp")})`

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current
    if (!el || e.pointerType === "touch") return
    el.style.setProperty("--mx", `${e.clientX}px`)
    el.style.setProperty("--my", `${e.clientY}px`)
  }

  // Stretch-lane cut-off (lib/themes.ts horizonCutoff): 75, raised only when
  // fewer than a fifth of the unread books sit under 75%.
  const horizonCut = React.useMemo(() => horizonCutoff(books), [books])
  const horizonCount = React.useMemo(
    () => books.filter((b) => b.user_signal !== "dismissed" && b.match_score < horizonCut).length,
    [books, horizonCut]
  )

  // Fluidly expose all active core & adjacent frontier tags across the archive
  const catalogTags = React.useMemo(() => {
    if (dynamicThemes.length > 0) {
      return dynamicThemes.filter((t) => t.count > 0 || t.key === activeTag)
    }
    const counts = new Map<string, number>()
    for (const b of books) {
      if (b.user_signal === "dismissed") continue
      const seen = new Set([...(b.tags ?? []), ...(b.matched_tags ?? [])])
      for (const t of seen) {
        counts.set(t, (counts.get(t) ?? 0) + 1)
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([key, count]) => ({
        key,
        count,
        label: taste.tag_weights?.[key]?.label ?? key.replace(/-/g, " "),
        horizonKind: "core" as const,
        hex: "#cfa15a",
      }))
  }, [dynamicThemes, books, taste, activeTag])

  const activeThemeObj = React.useMemo(
    () => (activeTag ? catalogTags.find((t) => t.key === activeTag) ?? null : null),
    [activeTag, catalogTags]
  )

  const visibleBooks = React.useMemo(() => {
    return books.filter((b) => {
      if (b.user_signal === "dismissed") return false
      if (scope === "upcoming" && b.days_until_release !== null && b.days_until_release < 0) return false
      if (scope === "sealed" && b.user_signal !== "liked") return false
      if (scope === "horizons" && b.match_score >= horizonCut) return false
      if (activeTag) {
        const set = new Set([...(b.tags ?? []), ...(b.matched_tags ?? [])])
        if (!set.has(activeTag)) return false
      }
      if (followedOnly && !isFollowed(b, follows, authorResolver, books)) return false
      return true
    })
  }, [books, scope, activeTag, followedOnly, follows, authorResolver, horizonCut])

  const groups = React.useMemo(
    () => buildFluidShelves(visibleBooks, grouping, taste),
    [visibleBooks, grouping, taste]
  )

  const hasFollows = Object.keys(follows.authors).length > 0 || Object.keys(follows.series).length > 0

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      className="eg-gallery-stage relative mx-auto w-full max-w-[1440px] px-5 pt-2 pb-24 sm:px-9 lg:px-12"
    >
      {/* Chiaroscuro Hearthlight Cursor Spotlight */}
      <div aria-hidden="true" className="eg-gallery-hearthlight" />

      {/* Header Strip */}
      <header className="relative z-10 mb-10 border-b border-[#b69872]/20 pb-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[10px] tracking-[0.22em] text-[#d8863c] uppercase">
              Full Bookshelf View · Hold Shift for Hover Preview Glass
            </p>
            <h1 className="font-display mt-1 text-3xl font-semibold text-[#f3e9d6] sm:text-4xl">
              All Books &amp; Spines
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#a69b89]">
              {visibleBooks.length} {visibleBooks.length === 1 ? "book" : "books"} matching your filters. Click any
              cover to open full details, ratings, and notes.
            </p>
          </div>

          {/* Fluid Organization & Presentation Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {onSwitchToStage && (
              <button
                type="button"
                onClick={onSwitchToStage}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d8863c]/70 bg-[#271811] px-3 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#f8ead2] uppercase transition-colors hover:border-[#f0c784]"
              >
                <SparklesIcon className="size-3.5 text-[#f0c784]" />
                <span>Back to 3D Stage</span>
              </button>
            )}
            <div className="inline-flex rounded border border-[#b69872]/25 bg-[#100e0f] p-0.5">
              <button
                type="button"
                onClick={() => setGrouping("chronicle")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  grouping === "chronicle"
                    ? "bg-[#251b14] text-[#e8be7d]"
                    : "text-[#9a8f7e] hover:text-[#ece3d2]"
                }`}
              >
                <CalendarIcon className="size-3" />
                Releases
              </button>
              <button
                type="button"
                onClick={() => setGrouping("genre")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  grouping === "genre"
                    ? "bg-[#251b14] text-[#e8be7d]"
                    : "text-[#9a8f7e] hover:text-[#ece3d2]"
                }`}
              >
                <LayersIcon className="size-3" />
                By Genre
              </button>
              <button
                type="button"
                onClick={() => setGrouping("author")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  grouping === "author"
                    ? "bg-[#251b14] text-[#e8be7d]"
                    : "text-[#9a8f7e] hover:text-[#ece3d2]"
                }`}
              >
                <UserIcon className="size-3" />
                By Author
              </button>
              <button
                type="button"
                onClick={() => setGrouping("wall")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  grouping === "wall"
                    ? "bg-[#251b14] text-[#e8be7d]"
                    : "text-[#9a8f7e] hover:text-[#ece3d2]"
                }`}
              >
                <Grid2x2Icon className="size-3" />
                Wall
              </button>
            </div>

            <div className="inline-flex rounded border border-[#b69872]/25 bg-[#100e0f] p-0.5">
              <button
                type="button"
                onClick={() => setShelfMode("covers")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  shelfMode === "covers"
                    ? "bg-[#8c1d28]/45 text-[#f4e6ce]"
                    : "text-[#9a8f7e] hover:text-[#ece3d2]"
                }`}
              >
                <LayoutGridIcon className="size-3" />
                Covers
              </button>
              <button
                type="button"
                onClick={() => setShelfMode("spines")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  shelfMode === "spines"
                    ? "bg-[#8c1d28]/45 text-[#f4e6ce]"
                    : "text-[#9a8f7e] hover:text-[#ece3d2]"
                }`}
              >
                <LibraryIcon className="size-3" />
                Spines
              </button>
            </div>

            {hasFollows && (
              <button
                type="button"
                onClick={() => setFollowedOnly((v) => !v)}
                aria-pressed={followedOnly}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  followedOnly
                    ? "border-[#cfa15a]/65 bg-[#261a12] text-[#f0c784]"
                    : "border-[#b69872]/25 bg-[#100e0f] text-[#9a8f7e] hover:text-[#ece3d2]"
                }`}
              >
                <UsersIcon className="size-3" />
                Followed
              </button>
            )}
          </div>
        </div>

        {/* Fluid Scope + Catalog-Derived Genre Filters */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "All" },
              { id: "upcoming", label: "Forthcoming" },
              { id: "sealed", label: "Wax-Sealed" },
              { id: "horizons", label: `<${horizonCut}% Horizons (${horizonCount})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScope(item.id)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 font-mono text-[10px] tracking-[0.08em] uppercase transition-colors ${
                scope === item.id
                  ? item.id === "horizons"
                    ? "border-[#b982d8]/80 bg-[#23152a] text-[#f2defc]"
                    : "border-[#d8863c]/70 bg-[#231812] text-[#f4e6ce]"
                  : item.id === "horizons"
                    ? "border-[#9a72b0]/40 bg-[#140e18]/75 text-[#d1b4e2] hover:border-[#b982d8]"
                    : "border-[#b69872]/18 bg-transparent text-[#8f8575] hover:border-[#b69872]/42 hover:text-[#dfd4c2]"
              }`}
            >
              {item.id === "horizons" && <CompassIcon className="size-3 text-[#c692e4]" />}
              <span>{item.label}</span>
            </button>
          ))}

          {catalogTags.length > 0 && <span className="mx-1 h-4 w-px bg-[#b69872]/20" aria-hidden="true" />}

          {catalogTags.map((tag, idx) => {
            const active = activeTag === tag.key
            const isFrontier = tag.horizonKind !== "core"
            const prevIsCore = idx > 0 && catalogTags[idx - 1].horizonKind === "core"
            return (
              <React.Fragment key={tag.key}>
                {isFrontier && prevIsCore && (
                  <span className="mx-0.5 rounded border border-[#9a72b0]/35 bg-[#1a1120] px-1.5 py-0.5 font-mono text-[8.5px] font-semibold tracking-[0.14em] text-[#cda2e6] uppercase">
                    Adjacent
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTag(active ? null : tag.key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[10px] tracking-[0.06em] transition-colors ${
                    active
                      ? "border-[#cfa15a]/75 bg-[#251a14] text-[#f4e6ce]"
                      : isFrontier
                        ? "border-dashed border-[#9a72b0]/35 bg-[#130e17]/70 text-[#cbb6d8] hover:border-[#c294de] hover:text-[#f4e6fc]"
                        : "border-[#b69872]/15 bg-transparent text-[#948a7a] hover:border-[#b69872]/38 hover:text-[#dfd4c2]"
                  }`}
                >
                  <span className="size-1.5 rounded-full" style={{ backgroundColor: tag.hex }} />
                  <span>{tag.label}</span>
                  <span className="opacity-65">{tag.count}</span>
                </button>
              </React.Fragment>
            )
          })}

          {activeThemeObj && onScoutTheme && (
            <button
              type="button"
              disabled={scoutingThemeKey !== null}
              onClick={() => onScoutTheme(activeThemeObj.key, activeThemeObj.label)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b982d8]/60 bg-[#201326] px-2.5 py-1 font-mono text-[10px] text-[#efd8fa] uppercase hover:border-[#d3a4ec] disabled:opacity-50"
            >
              {scoutingThemeKey === activeThemeObj.key ? (
                <Loader2Icon className="size-3 animate-spin" />
              ) : (
                <SparklesIcon className="size-3 text-[#cfa15a]" />
              )}
              <span>Scout Fresh {activeThemeObj.label.split(" ")[0]}</span>
            </button>
          )}
        </div>
      </header>

      {/* Fluid Bookshop Sections */}
      {groups.length === 0 ? (
        <div className="relative z-10 flex flex-col items-center justify-center rounded-md border border-[#b69872]/20 bg-[#100e0f]/90 px-8 py-20 text-center">
          <FeatherIcon className="size-8 text-[#9c7a4c]" />
          <h2 className="font-display mt-4 text-2xl font-semibold text-[#f3e8d6]">
            The Shelves Are Quiet
          </h2>
          <p className="mt-2 max-w-md text-sm text-[#a69b89]">
            {books.length === 0
              ? "Your archive currently holds no volumes. Pick up to 20 authors or load the curated showcase."
              : "No volumes match the current filter. Clear your filter to bring the shelves back into view."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {scope !== "all" || activeTag !== null || followedOnly ? (
              <button
                type="button"
                onClick={() => {
                  setScope("all")
                  setActiveTag(null)
                  setFollowedOnly(false)
                }}
                className="cursor-pointer rounded border border-[#cfa15a]/50 bg-[#231912] px-4 py-2 font-mono text-xs tracking-wider text-[#f3e8d6] uppercase hover:border-[#d8863c]"
              >
                Clear Filters
              </button>
            ) : null}
            <button
              type="button"
              onClick={onOpenInitiation}
              className="cursor-pointer rounded border border-[#8c1d28]/70 bg-[#2a1115] px-4 py-2 font-mono text-xs tracking-wider text-[#f4e6ce] uppercase hover:bg-[#3a161c]"
            >
              Choose 20 Authors
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 space-y-16">
          {groups.map((group) => (
            <section
              key={group.id}
              aria-labelledby={group.title ? `shelf-${group.id}` : undefined}
              style={{ "--house-accent": group.accent } as React.CSSProperties}
            >
              {group.title && (
                <div className="eg-alcove-header mb-8">
                  <div className="flex items-center gap-4">
                    {group.medallionSrc && (
                      <div className="neuro-socket size-11 shrink-0 overflow-hidden rounded-full border border-[#c49e6c]/35 p-0.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={group.medallionSrc}
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full rounded-full object-contain"
                        />
                      </div>
                    )}
                    <div>
                      <div className="flex items-baseline gap-2.5">
                        {group.numeral && (
                          <span className="font-display text-lg font-semibold tracking-[0.14em] text-[#cfa15a]">
                            {group.numeral} ·
                          </span>
                        )}
                        <h2
                          id={`shelf-${group.id}`}
                          className="font-display text-2xl font-semibold tracking-[0.02em] text-[#f3e8d6] sm:text-3xl"
                        >
                          {group.title}
                        </h2>
                      </div>
                      {group.subtitle && (
                        <p className="mt-0.5 text-xs text-[#9b907f]">{group.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <span className="font-mono text-[10.5px] tracking-[0.14em] text-[#8d8374] uppercase">
                    {group.books.length} {group.books.length === 1 ? "Volume" : "Volumes"}
                  </span>
                </div>
              )}

              {shelfMode === "covers" ? (
                /* Spacious Dark-Bookshop Face-Out Covers */
                <div className="grid grid-cols-1 gap-x-8 gap-y-11 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4">
                  {group.books.map((book) => {
                    const sealed = book.user_signal === "liked"
                    const badge = countdownBadge(book)
                    const tone = computeTonalProfile(book)
                    const primaryTag = book.matched_tags?.[0] ?? book.tags?.[0]
                    const tagLabel = primaryTag ? taste.tag_weights?.[primaryTag]?.label ?? primaryTag : tone.verdict

                    return (
                      <article
                        key={book.id}
                        className="eg-cover-card group"
                        onMouseEnter={() => onHoverBookId(book.id)}
                        onMouseLeave={() => onHoverBookId(null)}
                      >
                        <div className="eg-cover-frame">
                          <button
                            type="button"
                            onClick={() => onOpenBook(book)}
                            aria-label={`Open two-page dossier for ${book.title} by ${book.author}`}
                            className="block h-full w-full cursor-pointer text-left focus:outline-none"
                          >
                            {book.cover_url ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={book.cover_url}
                                alt={`${book.title} cover`}
                                className="eg-cover-img"
                                loading="lazy"
                              />
                            ) : (
                              <div className="relative h-full w-full bg-black">
                                <SpriteAnimation
                                  src={spritePath("tba-chained-folio.webp")}
                                  alt={`${book.title} chained leather folio`}
                                  frames={8}
                                  durationMs={2200}
                                  mode="loop"
                                  className="h-full w-full"
                                />
                                <div className="absolute inset-x-0 bottom-12 px-4 text-center">
                                  <span className="inline-block rounded border border-[#cfa15a]/40 bg-black/80 px-2 py-0.5 font-mono text-[9px] tracking-[0.2em] text-[#e4b672] uppercase">
                                    Edition Pending · TBA
                                  </span>
                                </div>
                              </div>
                            )}

                            <div aria-hidden="true" className="eg-cover-hearth-sheen" />

                            {/* Subtle top-left release badge */}
                            <span
                              className={`absolute top-2.5 left-2.5 z-10 rounded border px-2 py-0.5 font-mono text-[9.5px] tracking-[0.12em] uppercase backdrop-blur-[2px] ${
                                badge.urgent
                                  ? "border-[#d8863c]/70 bg-[#25150c]/90 text-[#f3c987]"
                                  : "border-[#b69872]/30 bg-[#0b0a0c]/82 text-[#c8bda9]"
                              }`}
                            >
                              {badge.text}
                            </span>

                            {book.match_score < horizonCut && book.tier === "discovered" && (
                              <span className="absolute top-2.5 right-2.5 z-10 rounded border border-[#b982d8]/55 bg-[#1d1124]/90 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold tracking-wider text-[#eccbfa] uppercase backdrop-blur-[2px]">
                                New Voice · {book.match_score}%
                              </span>
                            )}

                            {/* Bottom hover whisper on cover */}
                            <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between px-3 py-2.5">
                              <span className="font-mono text-[10px] font-medium text-[#ebd09c]/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                                {formatPrediction(book.prediction)}
                              </span>
                              {book.rating ? (
                                <span className="rounded bg-[#0d0c0e]/85 px-1.5 py-0.5 font-mono text-[9.5px] text-[#f0c784]">
                                  ★ {book.rating}
                                </span>
                              ) : (
                                <span className="font-mono text-[9px] tracking-[0.12em] text-[#c7bba6]/85 uppercase opacity-0 transition-opacity group-hover:opacity-100">
                                  Open →
                                </span>
                              )}
                            </div>
                          </button>

                          {/* Permanent Embossed Crimson Wax Seal when Must-Read */}
                          {sealed && (
                            <div
                              title="Wax-Sealed Must-Read"
                              aria-label="Wax-Sealed Must-Read"
                              className="eg-wax-stamp-badge"
                            >
                              <StampIcon className="size-4" />
                            </div>
                          )}

                          {/* Quiet quick-ritual hover controls (Wax Seal + Bronze Coin) */}
                          <div className="absolute right-2.5 bottom-10 z-20 flex items-center gap-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onToggleSeal(book.id)
                              }}
                              title={sealed ? "Remove Crimson Wax Seal" : "Stamp Crimson Wax Seal (Must-Read)"}
                              aria-label={sealed ? "Unseal book" : "Stamp Wax Seal"}
                              className={`flex size-7 cursor-pointer items-center justify-center rounded-full border shadow-lg transition-colors ${
                                sealed
                                  ? "border-[#e28c88]/70 bg-[#8c1d28] text-[#fae6dc]"
                                  : "border-[#cfa15a]/45 bg-[#120f10]/92 text-[#d9c3a0] hover:border-[#b83240] hover:bg-[#5c141c]"
                              }`}
                            >
                              <StampIcon className="size-3.5" />
                            </button>
                            <GuildCoin
                              compact
                              status={book.reading_status}
                              onChangeStatus={(next) => onChangeStatus(book.id, next)}
                            />
                          </div>
                        </div>

                        {/* Stark Poe Serif Caption Plate */}
                        <button
                          type="button"
                          onClick={() => onOpenBook(book)}
                          className="mt-3.5 flex cursor-pointer flex-col gap-0.5 text-left"
                        >
                          <h3 className="font-display line-clamp-2 text-[21px] leading-[1.15] font-semibold text-[#f2e8d5] transition-colors group-hover:text-[#e8be7d]">
                            {book.title}
                          </h3>
                          <p className="text-[12.5px] text-[#a59a88]">{book.author}</p>
                          <p className="mt-1 truncate font-mono text-[9.5px] tracking-[0.08em] text-[#7f7668] uppercase">
                            {tagLabel}
                            {book.series ? ` · ${book.series}` : ""}
                          </p>
                        </button>
                      </article>
                    )
                  })}
                </div>
              ) : (
                /* Proportional Standing Leather Spines on Blackened Oak Ledge */
                <div className="eg-oak-shelf" style={{ backgroundImage: oakUrl }}>
                  {group.books.map((book) => {
                    const { width, height } = spineDimensions(book)
                    const style = getPrimarySubgenre(book.tags).style
                    const sealed = book.user_signal === "liked"
                    return (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => onOpenBook(book)}
                        onMouseEnter={() => onHoverBookId(book.id)}
                        onMouseLeave={() => onHoverBookId(null)}
                        title={`${book.title} — ${book.author} (${formatPrediction(book.prediction)})`}
                        className="eg-leather-spine cursor-pointer"
                        style={
                          {
                            width: `${width}px`,
                            height: `${height}px`,
                            "--spine-color": `color-mix(in srgb, ${style.hex} 28%, #151112)`,
                          } as React.CSSProperties
                        }
                      >
                        <div className="flex flex-col items-center gap-1">
                          {sealed ? (
                            <span
                              title="Wax-Sealed"
                              className="size-2.5 rounded-full bg-[#b83240] shadow-[0_0_8px_rgba(184,50,64,0.8)]"
                            />
                          ) : (
                            <span className="h-[1px] w-4 bg-[#cfa15a]/45" />
                          )}
                          <span className="font-mono text-[8px] text-[#cfa15a]/80">
                            {book.series_number ? `#${book.series_number}` : "·"}
                          </span>
                        </div>

                        <span className="eg-spine-title my-2 line-clamp-1 max-h-[155px] overflow-hidden text-[15px] font-semibold">
                          {book.title}
                        </span>

                        <div className="flex flex-col items-center gap-1">
                          <span className="h-[1px] w-4 bg-[#cfa15a]/35" />
                          <span className="font-mono text-[8px] text-[#b4a792]">
                            {book.author.split(" ").slice(-1)[0]?.slice(0, 5).toUpperCase()}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
