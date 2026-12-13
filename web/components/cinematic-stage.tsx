"use client"

import * as React from "react"
import {
  ArrowRightIcon,
  BookOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CompassIcon,
  DicesIcon,
  FeatherIcon,
  FlaskConicalIcon,
  LayoutGridIcon,
  Loader2Icon,
  MoveHorizontalIcon,
  RotateCwIcon,
  SparklesIcon,
  StampIcon,
  StarIcon,
  UsersIcon,
} from "lucide-react"
import type { ReadingStatus, ScoredBook, TasteData } from "@/lib/types"
import type { AuthorResolver, FollowState } from "@/lib/follows"
import { isFollowed } from "@/lib/follows"
import { formatPrediction, formatRelativeDate } from "@/lib/scoring"
import { getPrimarySubgenre } from "@/lib/subgenres"
import { horizonCutoff, type DynamicTheme } from "@/lib/themes"
import { spritePath, subgenreEmblemPath } from "@/lib/assets"
import { computeRelatedLeads, computeTonalProfile } from "@/lib/tonal-profile"
import { DecodedText } from "./decoded-text"
import { SpriteAnimation } from "./sprite-animation"
import { GuildCoin } from "./guild-coin"

export interface CinematicStageProps {
  books: ScoredBook[]
  taste: TasteData
  follows: FollowState
  authorResolver: AuthorResolver
  dynamicThemes?: DynamicTheme[]
  scoutingThemeKey?: string | null
  wyrmStirKey: number
  onSpotlightChange: (book: ScoredBook | null) => void
  onOpenBook: (book: ScoredBook) => void
  onHoverBookId: (bookId: string | null) => void
  onToggleSeal: (bookId: string) => void
  onChangeStatus: (bookId: string, next: ReadingStatus | undefined) => void
  onRate: (bookId: string, rating: number) => void
  onMixInCrucible: (book: ScoredBook) => void
  onScoutTheme?: (themeKey: string, label: string) => void
  onTriggerBurst: () => void
  onSwitchToGrid: () => void
  onOpenInitiation: () => void
}

type StageScope = "all" | "upcoming" | "saved" | "horizons"

export function CinematicStage({
  books,
  taste,
  follows,
  authorResolver,
  dynamicThemes = [],
  scoutingThemeKey = null,
  wyrmStirKey,
  onSpotlightChange,
  onOpenBook,
  onHoverBookId,
  onToggleSeal,
  onChangeStatus,
  onRate,
  onMixInCrucible,
  onScoutTheme,
  onTriggerBurst,
  onSwitchToGrid,
  onOpenInitiation,
}: CinematicStageProps) {
  const [scope, setScope] = React.useState<StageScope>("all")
  const [activeTag, setActiveTag] = React.useState<string | null>(null)
  const [followedOnly, setFollowedOnly] = React.useState(false)
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [pinnedBookId, setPinnedBookId] = React.useState<string | null>(null)
  const [spinning, setSpinning] = React.useState(false)
  const [hoverStar, setHoverStar] = React.useState<number | null>(null)
  const [stampKey, setStampKey] = React.useState(0)
  const [stampingId, setStampingId] = React.useState<string | null>(null)
  const [wyrmSettledKey, setWyrmSettledKey] = React.useState(0)
  const [localWyrmKey, setLocalWyrmKey] = React.useState(0)
  const [flippedBookId, setFlippedBookId] = React.useState<string | null>(null)

  const combinedWyrmKey = wyrmStirKey + localWyrmKey
  const wyrmFlaring = combinedWyrmKey > 0 && wyrmSettledKey !== combinedWyrmKey

  React.useEffect(() => {
    if (combinedWyrmKey <= 0) return
    const timer = window.setTimeout(() => setWyrmSettledKey(combinedWyrmKey), 2300)
    return () => window.clearTimeout(timer)
  }, [combinedWyrmKey])

  // Fluid genre pills derived from dynamicThemes (separating core vs <75% frontier themes)
  // Stretch-lane cut-off (lib/themes.ts horizonCutoff): 75, raised only when
  // fewer than a fifth of the unread books sit under 75%.
  const horizonCut = React.useMemo(() => horizonCutoff(books), [books])
  const horizonCount = React.useMemo(
    () => books.filter((b) => b.user_signal !== "dismissed" && b.match_score < horizonCut).length,
    [books, horizonCut]
  )
  const catalogTags = React.useMemo(() => {
    if (dynamicThemes.length > 0) {
      return dynamicThemes.filter((t) => t.count > 0 || t.key === activeTag)
    }
    const counts = new Map<string, number>()
    for (const b of books) {
      if (b.user_signal === "dismissed") continue
      const unique = new Set([...(b.tags ?? []), ...(b.matched_tags ?? [])])
      for (const t of unique) counts.set(t, (counts.get(t) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([key, count]) => ({
        key,
        label: taste.tag_weights?.[key]?.label ?? key.replace(/-/g, " "),
        count,
        horizonKind: "core" as const,
        hex: "#cfa15a",
        frontierCount: 0,
      }))
  }, [dynamicThemes, books, taste, activeTag])

  const activeThemeObj = React.useMemo(
    () => (activeTag ? catalogTags.find((t) => t.key === activeTag) ?? null : null),
    [activeTag, catalogTags]
  )

  const deck = React.useMemo(() => {
    return books
      .filter((b) => {
        if (b.user_signal === "dismissed") return false
        if (scope === "upcoming" && b.days_until_release !== null && b.days_until_release < 0) return false
        if (scope === "saved" && b.user_signal !== "liked") return false
        if (scope === "horizons" && b.match_score >= horizonCut) return false
        if (activeTag) {
          const set = new Set([...(b.tags ?? []), ...(b.matched_tags ?? [])])
          if (!set.has(activeTag)) return false
        }
        if (followedOnly && !isFollowed(b, follows, authorResolver, books)) return false
        return true
      })
      .sort((a, b) => {
        if (scope === "horizons") {
          const discDiff = (b.tier === "discovered" ? 1 : 0) - (a.tier === "discovered" ? 1 : 0)
          if (discDiff !== 0) return discDiff
          return b.match_score - a.match_score
        }
        const savedDiff = (b.user_signal === "liked" ? 1 : 0) - (a.user_signal === "liked" ? 1 : 0)
        if (savedDiff !== 0) return savedDiff
        return b.match_score - a.match_score
      })
  }, [books, scope, activeTag, followedOnly, follows, authorResolver, horizonCut])

  const pinnedIdx = pinnedBookId ? deck.findIndex((b) => b.id === pinnedBookId) : -1
  const clampedIndex =
    pinnedIdx >= 0
      ? pinnedIdx
      : deck.length > 0
        ? ((activeIndex % deck.length) + deck.length) % deck.length
        : 0
  const spotlight = deck[clampedIndex] ?? null

  const stepIndex = React.useCallback(
    (delta: number) => {
      setPinnedBookId(null)
      setActiveIndex((cur) => {
        const base = pinnedIdx >= 0 ? pinnedIdx : cur
        return base + delta
      })
    },
    [pinnedIdx]
  )

  React.useEffect(() => {
    onSpotlightChange(spotlight)
  }, [spotlight, onSpotlightChange])

  // Keyboard arrow stepping through the 3D curved deck when no modal/input is focused
  React.useEffect(() => {
    if (deck.length <= 1) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable ||
        document.querySelector('[role="dialog"]')
      ) {
        return
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault()
        stepIndex(-1)
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        stepIndex(1)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [deck.length, stepIndex])

  // Interactive 3D Hero Book rotation (hover tilt + grab-to-spin 360°)
  const heroBodyRef = React.useRef<HTMLDivElement>(null)
  const bookDragRef = React.useRef<{
    active: boolean
    moved: boolean
    startX: number
    startY: number
    baseRy: number
    baseRx: number
    curRy: number
    curRx: number
  }>({ active: false, moved: false, startX: 0, startY: 0, baseRy: -18, baseRx: 3, curRy: -18, curRx: 3 })

  React.useEffect(() => {
    const body = heroBodyRef.current
    if (!body) return
    bookDragRef.current.curRy = -18
    bookDragRef.current.curRx = 3
    body.style.setProperty("--ry", "-18deg")
    body.style.setProperty("--rx", "3deg")
  }, [spotlight?.id])

  const onBookPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const body = heroBodyRef.current
    if (!body) return
    e.currentTarget.setPointerCapture(e.pointerId)
    bookDragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      baseRy: bookDragRef.current.curRy,
      baseRx: bookDragRef.current.curRx,
      curRy: bookDragRef.current.curRy,
      curRx: bookDragRef.current.curRx,
    }
    body.dataset.dragging = "true"
  }

  const onBookPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const body = heroBodyRef.current
    if (!body) return
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width
    const ny = (e.clientY - rect.top) / rect.height
    body.style.setProperty("--gx", `${Math.round(nx * 100)}%`)
    body.style.setProperty("--gy", `${Math.round(ny * 100)}%`)

    if (bookDragRef.current.active) {
      const dx = e.clientX - bookDragRef.current.startX
      const dy = e.clientY - bookDragRef.current.startY
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) bookDragRef.current.moved = true
      const ry = bookDragRef.current.baseRy + dx * 0.72
      const rx = Math.max(-28, Math.min(28, bookDragRef.current.baseRx - dy * 0.35))
      bookDragRef.current.curRy = ry
      bookDragRef.current.curRx = rx
      body.style.setProperty("--ry", `${ry.toFixed(1)}deg`)
      body.style.setProperty("--rx", `${rx.toFixed(1)}deg`)
      return
    }

    if (e.pointerType !== "touch") {
      body.dataset.tracking = "true"
      const ry = -16 + (nx - 0.5) * 44
      const rx = (0.5 - ny) * 20
      bookDragRef.current.curRy = ry
      bookDragRef.current.curRx = rx
      body.style.setProperty("--ry", `${ry.toFixed(1)}deg`)
      body.style.setProperty("--rx", `${rx.toFixed(1)}deg`)
    }
  }

  const onBookPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const body = heroBodyRef.current
    const wasMoved = bookDragRef.current.moved
    bookDragRef.current.active = false
    if (body) delete body.dataset.dragging
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (!wasMoved && spotlight) {
      onOpenBook(spotlight)
    }
  }

  const onBookPointerLeave = () => {
    if (bookDragRef.current.active) return
    const body = heroBodyRef.current
    if (!body) return
    delete body.dataset.tracking
    const showingBack = spotlight !== null && flippedBookId === spotlight.id
    const restRy = showingBack ? 168 : -18
    bookDragRef.current.curRy = restRy
    bookDragRef.current.curRx = 3
    body.style.setProperty("--ry", `${restRy}deg`)
    body.style.setProperty("--rx", "3deg")
  }

  const handleFlipCover = () => {
    if (!spotlight) return
    const body = heroBodyRef.current
    const nextFlipped = flippedBookId === spotlight.id ? null : spotlight.id
    setFlippedBookId(nextFlipped)
    if (body) {
      delete body.dataset.tracking
      const targetRy = nextFlipped ? 168 : -18
      bookDragRef.current.curRy = targetRy
      bookDragRef.current.curRx = 3
      body.style.setProperty("--ry", `${targetRy}deg`)
      body.style.setProperty("--rx", "3deg")
    }
  }

  // Curved 3D Riffling Deck drag & wheel physics
  const deckDragRef = React.useRef<{ active: boolean; startX: number; acc: number }>({
    active: false,
    startX: 0,
    acc: 0,
  })
  const wheelCooldownRef = React.useRef<number>(0)

  const handleDeckWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (deck.length <= 1) return
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (Math.abs(delta) < 12) return
    const now = performance.now()
    if (now - wheelCooldownRef.current < 130) return
    wheelCooldownRef.current = now
    stepIndex(delta > 0 ? 1 : -1)
  }

  const handleDeckPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    deckDragRef.current = { active: true, startX: e.clientX, acc: 0 }
  }

  const handleDeckPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!deckDragRef.current.active || deck.length <= 1) return
    const dx = e.clientX - deckDragRef.current.startX
    deckDragRef.current.startX = e.clientX
    deckDragRef.current.acc += dx
    if (Math.abs(deckDragRef.current.acc) >= 72) {
      const steps = deckDragRef.current.acc > 0 ? -1 : 1
      deckDragRef.current.acc = 0
      stepIndex(steps)
    }
  }

  const handleDeckPointerUp = () => {
    deckDragRef.current.active = false
  }

  // "Random Pick" animated deck spin
  const handleRandomPick = () => {
    if (spinning || deck.length <= 1) return
    setSpinning(true)
    setLocalWyrmKey((k) => k + 1)
    const totalTicks = 7 + Math.floor(Math.random() * 6)
    let tick = 0
    const step = () => {
      tick += 1
      setPinnedBookId(null)
      setActiveIndex((i) => i + 1)
      if (tick < totalTicks) {
        const delay = 55 + tick * tick * 9
        window.setTimeout(step, delay)
      } else {
        setSpinning(false)
        onTriggerBurst()
      }
    }
    step()
  }

  const handleStageSave = () => {
    if (!spotlight) return
    setPinnedBookId(spotlight.id)
    const turningOn = spotlight.user_signal !== "liked"
    onToggleSeal(spotlight.id)
    if (turningOn) {
      setStampingId(spotlight.id)
      setStampKey((k) => k + 1)
      setLocalWyrmKey((k) => k + 1)
      onTriggerBurst()
      window.setTimeout(() => {
        setStampingId((cur) => (cur === spotlight.id ? null : cur))
      }, 1100)
    }
  }

  const handleStageRate = (stars: number) => {
    if (!spotlight) return
    const next = spotlight.rating === stars ? 0 : stars
    onRate(spotlight.id, next)
    if (next >= 4.5) {
      setLocalWyrmKey((k) => k + 1)
      onTriggerBurst()
    }
  }

  const style = getPrimarySubgenre(spotlight?.tags).style
  const tone = spotlight ? computeTonalProfile(spotlight) : null
  const leads = React.useMemo(
    () => (spotlight ? computeRelatedLeads(spotlight, books, taste, 2) : []),
    [spotlight, books, taste]
  )
  const hasFollows = Object.keys(follows.authors).length > 0 || Object.keys(follows.series).length > 0
  const showStampAnim = spotlight !== null && stampingId === spotlight.id && stampKey > 0

  return (
    <div className="eg-stage-viewport mx-auto w-full max-w-[1440px] px-5 pt-2 pb-5 sm:px-9 lg:px-12">
      {/* Slim Stage Filter & View Controls */}
      <div className="relative z-20 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] tracking-[0.14em] text-[#9b907f] uppercase">
              {deck.length > 0 ? `${clampedIndex + 1} of ${deck.length}` : "0 books"}
            </span>

            {(
              [
                { id: "all", label: "All Books" },
                { id: "upcoming", label: "Upcoming" },
                { id: "saved", label: "Saved to Read" },
                { id: "horizons", label: `<${horizonCut}% Horizons (${horizonCount})` },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setScope(s.id)
                  setPinnedBookId(null)
                  setActiveIndex(0)
                }}
                className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  scope === s.id
                    ? s.id === "horizons"
                      ? "border-[#b982d8]/80 bg-[#23152a] text-[#f2defc]"
                      : "border-[#d8863c]/75 bg-[#251811] text-[#f5ebd8]"
                    : s.id === "horizons"
                      ? "border-[#9a72b0]/40 bg-[#140e18]/80 text-[#d1b4e2] hover:border-[#b982d8]"
                      : "border-[#b69872]/20 bg-[#0d0b0c]/75 text-[#9d9383] hover:text-[#ece3d2]"
                }`}
              >
                {s.id === "horizons" && <CompassIcon className="size-3 text-[#c692e4]" />}
                <span>{s.label}</span>
              </button>
            ))}

            {hasFollows && (
              <button
                type="button"
                onClick={() => {
                  setFollowedOnly((v) => !v)
                  setPinnedBookId(null)
                  setActiveIndex(0)
                }}
                aria-pressed={followedOnly}
                className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                  followedOnly
                    ? "border-[#cfa15a]/70 bg-[#251912] text-[#f0c784]"
                    : "border-[#b69872]/20 bg-[#0d0b0c]/65 text-[#9d9383] hover:text-[#ece3d2]"
                }`}
              >
                <UsersIcon className="size-3" />
                Followed
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeThemeObj && onScoutTheme && (
              <button
                type="button"
                disabled={scoutingThemeKey !== null}
                onClick={() => onScoutTheme(activeThemeObj.key, activeThemeObj.label)}
                title={`Scout fresh external books & new authors for ${activeThemeObj.label}`}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b982d8]/55 bg-[#201326]/90 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#efd8fa] uppercase transition-colors hover:border-[#d3a4ec] disabled:opacity-50"
              >
                {scoutingThemeKey === activeThemeObj.key ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <SparklesIcon className="size-3.5 text-[#cfa15a]" />
                )}
                <span>{scoutingThemeKey === activeThemeObj.key ? "Scouting..." : `Scout ${activeThemeObj.label.split(" ")[0]}`}</span>
              </button>
            )}
            <button
              type="button"
              disabled={spinning || deck.length <= 1}
              onClick={handleRandomPick}
              title="Spin the 3D deck to pick a random book"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/45 bg-[#1b1410]/90 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#f0ce91] uppercase transition-colors hover:border-[#d8863c] hover:bg-[#2a1c12] disabled:opacity-45"
            >
              <DicesIcon className={`size-3.5 ${spinning ? "animate-spin" : ""}`} />
              <span>{spinning ? "Picking..." : "Random Pick"}</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToGrid}
              title="Switch to full grid & bookshelf spines view"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b69872]/28 bg-[#110e0f]/90 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#cfc3b0] uppercase transition-colors hover:border-[#cfa15a] hover:text-[#f5ebd8]"
            >
              <LayoutGridIcon className="size-3.5" />
              <span>Grid &amp; Spines</span>
            </button>
          </div>
        </div>

        {/* Scrollable Core & Frontier Theme Ribbon */}
        {catalogTags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {catalogTags.map((tag, idx) => {
              const active = activeTag === tag.key
              const isFrontier = tag.horizonKind !== "core"
              const prevIsCore = idx > 0 && catalogTags[idx - 1].horizonKind === "core"
              return (
                <React.Fragment key={tag.key}>
                  {isFrontier && prevIsCore && (
                    <span className="mx-1 shrink-0 rounded border border-[#9a72b0]/35 bg-[#1a1120] px-1.5 py-0.5 font-mono text-[8.5px] font-semibold tracking-[0.14em] text-[#cda2e6] uppercase">
                      Adjacent
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTag(active ? null : tag.key)
                      setPinnedBookId(null)
                      setActiveIndex(0)
                    }}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded border px-2.5 py-0.5 font-mono text-[10px] transition-colors ${
                      active
                        ? "border-[#cfa15a]/75 bg-[#241913] text-[#f5ebd8]"
                        : isFrontier
                          ? "border-dashed border-[#9a72b0]/35 bg-[#120d15]/70 text-[#c9b4d6] hover:border-[#c294de] hover:text-[#f4e6fc]"
                          : "border-[#b69872]/18 bg-[#0d0b0c]/60 text-[#968c7b] hover:text-[#dfd4c2]"
                    }`}
                  >
                    <span
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: tag.hex }}
                    />
                    <span>{tag.label}</span>
                    <span className="opacity-65">{tag.count}</span>
                  </button>
                </React.Fragment>
              )
            })}
          </div>
        )}
      </div>

      {/* ============================================================
          CENTERPIECE: GIANT 3D HARDCOVER + DETAILS + DRAGON COMPANION
          ============================================================ */}
      {!spotlight || !tone ? (
        <div className="relative z-10 my-auto flex flex-col items-center justify-center rounded-lg border border-[#b69872]/22 bg-[#100e0f]/88 px-8 py-16 text-center">
          <FeatherIcon className="size-8 text-[#9c7a4c]" />
          <h2 className="font-display mt-3 text-3xl font-semibold text-[#f3e8d6]">No Books Match This Filter</h2>
          <p className="mt-1.5 max-w-md text-sm text-[#a69b89]">
            {books.length === 0
              ? "Pick up to 20 favorite authors worldwide to pull in their covers and upcoming releases."
              : "Clear your active filter to bring your 3D book deck back onto the stage."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {(scope !== "all" || activeTag !== null || followedOnly) && (
              <button
                type="button"
                onClick={() => {
                  setScope("all")
                  setActiveTag(null)
                  setFollowedOnly(false)
                }}
                className="cursor-pointer rounded border border-[#cfa15a]/55 bg-[#231811] px-4 py-2 font-mono text-xs text-[#f4e6ce] uppercase"
              >
                Show All Books
              </button>
            )}
            <button
              type="button"
              onClick={onOpenInitiation}
              className="cursor-pointer rounded border border-[#8c1d28]/75 bg-[#2c1116] px-4 py-2 font-mono text-xs text-[#f6e8e0] uppercase"
            >
              Pick 20 Authors
            </button>
          </div>
        </div>
      ) : (
        <section
          aria-label="Featured 3D Book"
          className="relative z-10 my-auto grid grid-cols-1 items-center gap-8 py-4 lg:grid-cols-[minmax(320px,0.92fr)_minmax(400px,1.18fr)] lg:gap-12"
          style={{ "--book-accent": style.hex } as React.CSSProperties}
        >
          {/* LEFT: Giant 6-Face Interactive 3D Hardcover & Orbiting Engraved Brass Halo */}
          <div className="relative flex flex-col items-center justify-center py-5">
            <svg viewBox="0 0 460 460" className="eg-spotlight-halo" aria-hidden="true">
              <g className="eg-halo-spin-slow">
                <circle
                  cx="230"
                  cy="230"
                  r="196"
                  fill="none"
                  stroke="rgba(207, 161, 90, 0.22)"
                  strokeWidth="1"
                  strokeDasharray="6 8"
                />
                <circle
                  cx="230"
                  cy="230"
                  r="176"
                  fill="none"
                  stroke={style.hex}
                  strokeOpacity="0.3"
                  strokeWidth="1.2"
                />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                  const rad = (deg * Math.PI) / 180
                  const x1 = 230 + Math.cos(rad) * 184
                  const y1 = 230 + Math.sin(rad) * 184
                  const x2 = 230 + Math.cos(rad) * 204
                  const y2 = 230 + Math.sin(rad) * 204
                  return (
                    <line
                      key={deg}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="rgba(207, 161, 90, 0.42)"
                      strokeWidth="1.2"
                    />
                  )
                })}
              </g>
              <g className="eg-halo-spin-rev">
                <circle
                  cx="230"
                  cy="230"
                  r="142"
                  fill="none"
                  stroke="rgba(185, 164, 188, 0.2)"
                  strokeWidth="1"
                  strokeDasharray="2 10"
                />
                <circle cx="230" cy="88" r="3.5" fill="#d8863c" opacity="0.8" />
                <circle cx="230" cy="372" r="3" fill="#b9a4bc" opacity="0.7" />
              </g>
            </svg>

            <div
              className="eg-hero-book3d relative z-10 cursor-grab active:cursor-grabbing"
              onPointerDown={onBookPointerDown}
              onPointerMove={onBookPointerMove}
              onPointerUp={onBookPointerUp}
              onPointerLeave={() => {
                onBookPointerLeave()
                onHoverBookId(null)
              }}
              onMouseEnter={() => onHoverBookId(spotlight.id)}
              title="Drag to spin in 3D · Click to open full book details"
            >
              <div ref={heroBodyRef} className="eg-hero-book3d-body">
                {/* Back Cover */}
                <div className="eg-hero-face eg-hero-back">
                  <span className="font-mono text-[9px] tracking-[0.24em] text-[#cfa15a] uppercase">
                    {spotlight.imprint || "Hardcover Edition"}
                  </span>
                  <p className="font-display mt-3 line-clamp-5 text-sm leading-relaxed italic text-[#e5dac6]">
                    {spotlight.synopsis || `${spotlight.title} by ${spotlight.author}.`}
                  </p>
                  <span className="mt-4 font-mono text-[9px] tracking-[0.18em] text-[#9b907f] uppercase">
                    {formatPrediction(spotlight.prediction)} · {spotlight.match_score}% match
                  </span>
                </div>

                {/* Textured Page Block */}
                <div className="eg-hero-pages" aria-hidden="true" />
                <div className="eg-hero-top-pages" aria-hidden="true" />

                {/* Thick Embossed Spine */}
                <div className="eg-hero-spine" aria-hidden="true">
                  <span className="eg-spine-title max-h-[280px] truncate text-[12px] font-semibold opacity-90">
                    {spotlight.title}
                  </span>
                </div>

                {/* Front Cover */}
                <div className="eg-hero-face eg-hero-front">
                  {spotlight.cover_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={spotlight.cover_url}
                      alt={`${spotlight.title} cover`}
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <SpriteAnimation
                      src={spritePath("tba-chained-folio.webp")}
                      alt={`${spotlight.title} placeholder cover`}
                      frames={8}
                      durationMs={2100}
                      mode="loop"
                      className="h-full w-full"
                    />
                  )}
                  <div className="eg-hero-glare" aria-hidden="true" />

                  {spotlight.user_signal === "liked" && !showStampAnim && (
                    <div className="eg-wax-stamp-badge" title="Saved to Read">
                      <StampIcon className="size-4" />
                    </div>
                  )}

                  {showStampAnim && (
                    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/45">
                      <div className="neuro-socket size-36 overflow-hidden rounded-full border border-[#b83240]/65">
                        <SpriteAnimation
                          src={spritePath("wax-seal-stamp.webp")}
                          alt="Crimson wax seal stamping cover"
                          frames={8}
                          durationMs={960}
                          mode="once"
                          playKey={stampKey}
                          className="h-full w-full"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="eg-hero-floor-shadow" aria-hidden="true" />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 font-mono text-[9.5px] tracking-[0.14em] text-[#948a7a] uppercase">
              <span className="inline-flex items-center gap-1.5">
                <MoveHorizontalIcon className="size-3 text-[#cfa15a]" />
                <span>Drag to rotate · Click to open</span>
              </span>
              <button
                type="button"
                onClick={handleFlipCover}
                title="Flip the 3D hardcover to inspect the back cover blurb"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#b69872]/30 bg-[#120e10]/90 px-2.5 py-0.5 font-mono text-[9px] text-[#dfd4c2] uppercase transition-colors hover:border-[#cfa15a] hover:text-[#f8eedb]"
              >
                <RotateCwIcon className="size-2.5 text-[#d8863c]" />
                <span>{flippedBookId === spotlight.id ? "Front Cover" : "Flip Cover"}</span>
              </button>
            </div>
          </div>

          {/* RIGHT: Book Info, Clickable Dragon Companion, Plain Actions & Similar Books */}
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] tracking-[0.14em] uppercase">
                  <span style={{ color: style.hex }} className="font-semibold">
                    {formatRelativeDate(spotlight.days_until_release, spotlight.release_date)}
                  </span>
                  <span className="text-[#786f62]">·</span>
                  <span className="text-[#cfa15a]">{formatPrediction(spotlight.prediction)} predicted</span>
                  <span className="text-[#786f62]">·</span>
                  <span className="text-[#a69b89]">{spotlight.match_score}% match</span>
                  {spotlight.match_score < horizonCut && (
                    <span className="rounded border border-[#b982d8]/45 bg-[#201326] px-1.5 py-0.5 text-[9px] font-semibold text-[#e6c4fa]">
                      {spotlight.tier === "discovered" ? `New Voice · <${horizonCut}% Horizon` : `<${horizonCut}% Horizon Stretch`}
                    </span>
                  )}
                </div>

                <h1 className="font-display text-4xl leading-[1.06] font-semibold text-[#f5ebd8] sm:text-5xl">
                  <DecodedText text={spotlight.title} triggerKey={spotlight.id} durationMs={660} />
                </h1>

                <div className="flex flex-wrap items-center gap-2 text-sm text-[#c5b9a6]">
                  <span className="font-medium text-[#ece3d2]">{spotlight.author}</span>
                  {spotlight.series && (
                    <span className="font-mono text-[10.5px] text-[#b9a4bc]">
                      · {spotlight.series}
                      {spotlight.series_number ? ` #${spotlight.series_number}` : ""}
                    </span>
                  )}
                </div>
              </div>

              {/* Clickable Perched Library Wyrm Companion */}
              <button
                type="button"
                data-flaring={wyrmFlaring ? "true" : undefined}
                onClick={() => {
                  setLocalWyrmKey((k) => k + 1)
                  onTriggerBurst()
                }}
                title="Click to stir the dragon companion"
                aria-label="Stir the library dragon companion"
                className="eg-stage-wyrm-perch hidden h-[116px] w-[156px] shrink-0 cursor-pointer text-left sm:block"
              >
                <SpriteAnimation
                  src={spritePath("hearth-wyrm.webp")}
                  alt="Library dragon perched beside the book"
                  frames={8}
                  durationMs={wyrmFlaring ? 920 : 3400}
                  mode="loop"
                  className="h-full w-full"
                />
                <span className="pointer-events-none absolute right-2 bottom-1.5 font-mono text-[8px] tracking-[0.16em] text-[#cfa15a]/75 uppercase">
                  {wyrmFlaring ? "Embers Stirred" : "Stir Embers"}
                </span>
              </button>
            </div>

            {spotlight.synopsis && (
              <p className="line-clamp-3 max-w-2xl text-[14.5px] leading-relaxed text-[#cfc4b0]">
                {spotlight.synopsis}
              </p>
            )}

            {/* Genre Medallions + Plain-English Vibe Meter */}
            <div className="flex flex-wrap items-center gap-2">
              {(spotlight.tags ?? []).slice(0, 3).map((tag) => {
                const med = subgenreEmblemPath(tag)
                return (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#b69872]/25 bg-[#120f10]/90 py-0.5 pr-2.5 pl-1 font-mono text-[10px] text-[#dfd4c2]"
                  >
                    {med && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={med} alt="" aria-hidden="true" className="size-5 rounded-full object-contain" />
                    )}
                    {taste.tag_weights?.[tag]?.label ?? tag.replace(/-/g, " ")}
                  </span>
                )
              })}

              <div className="flex flex-wrap items-center gap-2.5 rounded-full border border-[#b69872]/18 bg-[#0e0c0d]/85 px-3 py-1 font-mono text-[9.5px] text-[#9b907f]">
                <span>Dark <strong className="text-[#ece3d2]">{tone.gloom}/5</strong></span>
                <span>Magic <strong className="text-[#d8863c]">{tone.magic}/5</strong></span>
                <span>Mystery <strong className="text-[#cfa15a]">{tone.mystery}/5</strong></span>
                <span>Romance <strong className="text-[#c596b3]">{tone.intrigue}/5</strong></span>
              </div>
            </div>

            {/* Plain, Unmistakable Action Bar */}
            <div className="flex flex-wrap items-center gap-2.5 rounded-md border border-[#b69872]/24 bg-[#100d0e]/92 p-3.5 shadow-xl backdrop-blur-xs">
              <button
                type="button"
                onClick={() => onOpenBook(spotlight)}
                className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#cfa15a]/65 bg-gradient-to-b from-[#2b1e14] to-[#19120d] px-4 py-2 font-mono text-[10.5px] font-semibold tracking-[0.1em] text-[#f6ebd8] uppercase transition-all hover:border-[#e6b669] hover:shadow-[0_0_20px_rgba(216,134,60,0.28)]"
              >
                <BookOpenIcon className="size-3.5 text-[#e8be7d]" />
                <span>Open Book</span>
              </button>

              <button
                type="button"
                onClick={handleStageSave}
                className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono text-[10.5px] font-semibold tracking-[0.1em] uppercase transition-all ${
                  spotlight.user_signal === "liked"
                    ? "border-[#e07d85]/75 bg-gradient-to-b from-[#8c1d28] to-[#5a1018] text-[#fcebe6] shadow-[0_6px_18px_rgba(140,29,40,0.48)]"
                    : "border-[#b69872]/30 bg-[#181314] text-[#e5dac6] hover:border-[#b83240] hover:bg-[#2c1216]"
                }`}
              >
                <StampIcon className="size-3.5" />
                <span>{spotlight.user_signal === "liked" ? "Saved" : "Save to Read"}</span>
              </button>

              <button
                type="button"
                onClick={() => onMixInCrucible(spotlight)}
                title="Drop this book into the Discovery Crucible to find similar reads"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b9a4bc]/40 bg-[#1a131c] px-3.5 py-2 font-mono text-[10.5px] font-semibold tracking-[0.1em] text-[#ebdced] uppercase transition-all hover:border-[#d8863c] hover:bg-[#271821]"
              >
                <FlaskConicalIcon className="size-3.5 text-[#d8863c]" />
                <span>Mix in Crucible</span>
              </button>

              <GuildCoin
                status={spotlight.reading_status}
                onChangeStatus={(next) => onChangeStatus(spotlight.id, next)}
              />

              {/* Direct 1-5 Star Rating */}
              <div
                className="ml-auto flex items-center gap-0.5 pl-1"
                onMouseLeave={() => setHoverStar(null)}
                title="Rate this book (1–5 stars)"
              >
                {[1, 2, 3, 4, 5].map((n) => {
                  const active = (hoverStar ?? spotlight.rating ?? 0) >= n
                  return (
                    <button
                      key={n}
                      type="button"
                      onMouseEnter={() => setHoverStar(n)}
                      onClick={() => handleStageRate(n)}
                      aria-label={`Rate ${n} stars`}
                      className="cursor-pointer p-0.5 transition-transform hover:scale-125"
                    >
                      <StarIcon
                        className={`size-4 ${
                          active ? "fill-[#d8863c] text-[#f0c784]" : "text-[#585046]"
                        }`}
                      />
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Similar Books Quick Jump */}
            {leads.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="font-mono text-[9.5px] tracking-[0.14em] text-[#b9a4bc] uppercase">
                  Similar in Library:
                </span>
                {leads.map((lead) => (
                  <button
                    key={lead.book.id}
                    type="button"
                    onClick={() => {
                      const idx = deck.findIndex((b) => b.id === lead.book.id)
                      if (idx !== -1) {
                        setPinnedBookId(lead.book.id)
                        setActiveIndex(idx)
                      } else onOpenBook(lead.book)
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b9a4bc]/28 bg-[#130f14]/85 px-2.5 py-1 text-xs text-[#dfd2e3] transition-colors hover:border-[#cfa15a]/60 hover:text-[#f6ebd8]"
                  >
                    <span className="font-display text-sm font-semibold">{lead.book.title}</span>
                    <span className="font-mono text-[9px] text-[#9b907f]">({lead.clueLabel})</span>
                    <ArrowRightIcon className="size-3 text-[#cfa15a]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ============================================================
          BOTTOM: CURVED 3D BOOK DECK (Drag, Scroll, or Arrow Keys)
          ============================================================ */}
      {deck.length > 0 && (
        <section aria-label="Curved 3D Book Deck" className="relative z-20 mt-1">
          <div className="mb-1 flex items-center justify-between font-mono text-[9.5px] tracking-[0.14em] text-[#948a7a] uppercase">
            <span>Browse Deck · Drag, Scroll, or Use ← / → Keys</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepIndex(-1)}
                aria-label="Previous book"
                className="flex size-7 cursor-pointer items-center justify-center rounded border border-[#b69872]/25 bg-[#110e0f] text-[#c7bba6] hover:border-[#cfa15a] hover:text-white"
              >
                <ChevronLeftIcon className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => stepIndex(1)}
                aria-label="Next book"
                className="flex size-7 cursor-pointer items-center justify-center rounded border border-[#b69872]/25 bg-[#110e0f] text-[#c7bba6] hover:border-[#cfa15a] hover:text-white"
              >
                <ChevronRightIcon className="size-4" />
              </button>
            </div>
          </div>

          <div
            className="eg-riffle-stage"
            onWheel={handleDeckWheel}
            onPointerDown={handleDeckPointerDown}
            onPointerMove={handleDeckPointerMove}
            onPointerUp={handleDeckPointerUp}
            onPointerLeave={handleDeckPointerUp}
          >
            {deck.map((book, idx) => {
              const n = deck.length
              let d = idx - clampedIndex
              if (n > 2) {
                if (d > n / 2) d -= n
                if (d < -n / 2) d += n
              }
              const absD = Math.abs(d)
              if (absD > 5) return null

              const tx = d * 124
              const ty = absD * absD * 6.5 - (absD === 0 ? 14 : 0)
              const tz = -absD * 58 + (absD === 0 ? 36 : 0)
              const ry = d * -14
              const scale = absD === 0 ? 1.12 : Math.max(0.74, 1 - absD * 0.065)
              const opacity = Math.max(0.28, 1 - absD * 0.16)
              const cardAccent = getPrimarySubgenre(book.tags).style.hex

              return (
                <button
                  key={book.id}
                  type="button"
                  data-active={absD === 0 ? "true" : undefined}
                  onMouseEnter={() => onHoverBookId(book.id)}
                  onMouseLeave={() => onHoverBookId(null)}
                  onClick={() => {
                    if (absD === 0) onOpenBook(book)
                    else {
                      setPinnedBookId(book.id)
                      setActiveIndex(idx)
                    }
                  }}
                  title={`${book.title} — ${book.author}`}
                  className="eg-riffle-card cursor-pointer"
                  style={
                    {
                      "--card-accent": cardAccent,
                      zIndex: 20 - absD,
                      opacity,
                      transform: `translate3d(${tx}px, ${ty}px, ${tz}px) rotateY(${ry}deg) scale(${scale})`,
                    } as React.CSSProperties
                  }
                >
                  {book.cover_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={book.cover_url}
                      alt={book.title}
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <SpriteAnimation
                      src={spritePath("tba-chained-folio.webp")}
                      alt={`${book.title} upcoming`}
                      frames={8}
                      durationMs={2200}
                      mode="static"
                      frameIndex={1}
                      className="h-full w-full"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/92 via-black/45 to-transparent"
                  />
                  <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 text-left">
                    <div className="font-display line-clamp-1 text-[11.5px] font-semibold text-[#f3e8d6]">
                      {book.title}
                    </div>
                  </div>
                  {book.user_signal === "liked" && (
                    <span
                      aria-label="Saved to Read"
                      className="absolute top-1.5 right-1.5 size-3 rounded-full border border-[#f5d5c6]/50 bg-[#8c1d28] shadow"
                    />
                  )}
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
