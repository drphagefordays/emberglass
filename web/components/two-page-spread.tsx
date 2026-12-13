"use client"

import * as React from "react"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  AwardIcon,
  BookmarkCheckIcon,
  BookmarkPlusIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FeatherIcon,
  FlaskConicalIcon,
  Link2Icon,
  StampIcon,
  StarIcon,
  XIcon,
} from "lucide-react"
import type { Author, ReadingStatus, ScoredBook, TasteData } from "@/lib/types"
import {
  type FollowState,
  authorIdOf,
  isFollowed,
  makeAuthorResolver,
} from "@/lib/follows"
import { seriesBooks, seriesKey, seriesOf } from "@/lib/series"
import { formatPrediction, formatRelativeDate } from "@/lib/scoring"
import { awardInfo, honorStageLabel, sortHonors } from "@/lib/honors"
import { spritePath, subgenreEmblemPath, surfacePath } from "@/lib/assets"
import { computeRelatedLeads, computeTonalProfile } from "@/lib/tonal-profile"
import { DecodedText } from "./decoded-text"
import { SpriteAnimation } from "./sprite-animation"
import { GuildCoin } from "./guild-coin"

export interface TwoPageSpreadProps {
  book: ScoredBook | null
  allBooks: ScoredBook[]
  authors: Author[]
  taste: TasteData
  follows: FollowState
  marginalia: Record<string, string>
  onClose: () => void
  onNavigateBook: (bookId: string) => void
  onToggleSeal: (bookId: string) => void
  onChangeStatus: (bookId: string, next: ReadingStatus | undefined) => void
  onRate: (bookId: string, rating: number) => void
  onSaveMarginalia: (bookId: string, text: string) => void
  onToggleFollowAuthor: (authorId: string) => void
  onToggleFollowSeries: (seriesName: string) => void
  onMixInCrucible?: (book: ScoredBook) => void
}

function FourPointCompass({
  gloom,
  magic,
  mystery,
  intrigue,
}: {
  gloom: number
  magic: number
  mystery: number
  intrigue: number
}) {
  const cx = 86
  const cy = 78
  const maxR = 50
  const scale = (v: number) => (Math.max(1, Math.min(5, v)) / 5) * maxR

  const nY = cy - scale(gloom)
  const eX = cx + scale(magic)
  const sY = cy + scale(mystery)
  const wX = cx - scale(intrigue)

  const polygon = `${cx},${nY} ${eX},${cy} ${cx},${sY} ${wX},${cy}`

  return (
    <div className="rounded border border-[#b69872]/20 bg-[#0d0b0c]/90 p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[9.5px] tracking-[0.18em] text-[#cfa15a] uppercase">
          Mood &amp; Tone Breakdown
        </span>
        <span className="font-mono text-[9px] text-[#8d8374]">Scale 1–5</span>
      </div>

      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <svg viewBox="0 0 172 156" className="h-[136px] w-[150px] shrink-0" aria-hidden="true">
          {/* Concentric etched brass rings */}
          {[1, 0.68, 0.36].map((r, i) => (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={maxR * r}
              fill="none"
              stroke="rgba(182, 152, 114, 0.2)"
              strokeDasharray={i === 1 ? "2 3" : undefined}
            />
          ))}
          {/* Cardinal reticle lines */}
          <line x1={cx} y1={cy - maxR - 4} x2={cx} y2={cy + maxR + 4} stroke="rgba(182, 152, 114, 0.22)" />
          <line x1={cx - maxR - 4} y1={cy} x2={cx + maxR + 4} y2={cy} stroke="rgba(182, 152, 114, 0.22)" />

          {/* Filled silver-crimson & ember diamond */}
          <polygon
            points={polygon}
            fill="rgba(166, 77, 104, 0.26)"
            stroke="#d8863c"
            strokeWidth="1.5"
          />

          {/* Vertex pins */}
          {[
            [cx, nY, "#ece3d2"],
            [eX, cy, "#d8863c"],
            [cx, sY, "#cfa15a"],
            [wX, cy, "#c596b3"],
          ].map(([x, y, fill], i) => (
            <circle key={i} cx={x as number} cy={y as number} r="3" fill={fill as string} />
          ))}

          {/* Axis Labels */}
          <text x={cx} y="14" textAnchor="middle" fill="#b5ab99" fontSize="8.5" fontFamily="monospace">
            DARK
          </text>
          <text x={cx} y="149" textAnchor="middle" fill="#cfa15a" fontSize="8.5" fontFamily="monospace">
            MYSTERY
          </text>
          <text x="166" y={cy + 3} textAnchor="end" fill="#d8863c" fontSize="8.5" fontFamily="monospace">
            MAGIC
          </text>
          <text x="6" y={cy + 3} textAnchor="start" fill="#c596b3" fontSize="8.5" fontFamily="monospace">
            ROMANCE
          </text>
        </svg>

        <div className="grid w-full flex-1 grid-cols-2 gap-2 font-mono text-[10.5px]">
          {[
            { label: "Darkness", val: gloom, color: "#ece3d2" },
            { label: "Magic", val: magic, color: "#d8863c" },
            { label: "Mystery", val: mystery, color: "#cfa15a" },
            { label: "Romance & Intrigue", val: intrigue, color: "#c596b3" },
          ].map((axis) => (
            <div key={axis.label} className="rounded border border-[#b69872]/15 bg-[#120f10] px-2.5 py-2">
              <div className="text-[9px] tracking-wider text-[#8e8476] uppercase">{axis.label}</div>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-semibold" style={{ color: axis.color }}>
                  {axis.val} / 5
                </span>
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((dot) => (
                    <span
                      key={dot}
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: dot <= axis.val ? axis.color : "rgba(182,152,114,0.18)",
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function TwoPageSpread({
  book,
  allBooks,
  authors,
  taste,
  follows,
  marginalia,
  onClose,
  onNavigateBook,
  onToggleSeal,
  onChangeStatus,
  onRate,
  onSaveMarginalia,
  onToggleFollowAuthor,
  onToggleFollowSeries,
  onMixInCrucible,
}: TwoPageSpreadProps) {
  const [stampAnimKey, setStampAnimKey] = React.useState(0)
  const [stampingBookId, setStampingBookId] = React.useState<string | null>(null)
  const [hoverStar, setHoverStar] = React.useState<number | null>(null)
  const [turnMeta, setTurnMeta] = React.useState<{ dir: "prev" | "next"; seq: number } | null>(null)

  const navigateWithTurn = React.useCallback(
    (targetId: string, dir: "prev" | "next") => {
      setTurnMeta((prev) => ({ dir, seq: (prev?.seq ?? 0) + 1 }))
      onNavigateBook(targetId)
    },
    [onNavigateBook]
  )

  const navigableBooks = React.useMemo(
    () => allBooks.filter((b) => b.user_signal !== "dismissed"),
    [allBooks]
  )
  const currentIdx = book ? navigableBooks.findIndex((b) => b.id === book.id) : -1
  const prevBook = currentIdx > 0 ? navigableBooks[currentIdx - 1] : null
  const nextBook =
    currentIdx >= 0 && currentIdx + 1 < navigableBooks.length ? navigableBooks[currentIdx + 1] : null

  React.useEffect(() => {
    if (!book) return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const typing =
        target?.tagName === "TEXTAREA" || target?.tagName === "INPUT" || target?.isContentEditable
      if (e.key === "Escape") {
        e.preventDefault()
        onClose()
      } else if (!typing && e.key === "ArrowLeft" && prevBook) {
        e.preventDefault()
        navigateWithTurn(prevBook.id, "prev")
      } else if (!typing && e.key === "ArrowRight" && nextBook) {
        e.preventDefault()
        navigateWithTurn(nextBook.id, "next")
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [book, prevBook, nextBook, onClose, navigateWithTurn])

  const authorResolver = React.useMemo(
    () => makeAuthorResolver(allBooks, authors),
    [allBooks, authors]
  )

  if (!book) return null

  const sealed = book.user_signal === "liked"
  const tone = computeTonalProfile(book)
  const honors = sortHonors(book.honors)
  const seriesInfo = seriesOf(book, allBooks)
  const chainBooks = seriesInfo ? seriesBooks(seriesInfo.name, allBooks) : []
  const relatedLeads = computeRelatedLeads(book, allBooks, taste, 4)
  const authorId = authorResolver(book) || authorIdOf(book)
  const authorFollowed = Boolean(follows.authors[authorId])
  const seriesFollowed = Boolean(seriesInfo && follows.series[seriesKey(seriesInfo.name)])
  const anyFollow = isFollowed(book, follows, authorResolver, allBooks)
  const noteText = marginalia[book.id] ?? book.user_note ?? ""

  const cornerUrl = `url(${surfacePath("iron-filigree-corner.webp")})`
  const showStampAnim = stampingBookId === book.id && stampAnimKey > 0

  const handleWaxSealClick = () => {
    const turningOn = !sealed
    onToggleSeal(book.id)
    if (turningOn) {
      setStampingBookId(book.id)
      setStampAnimKey((k) => k + 1)
      window.setTimeout(() => {
        setStampingBookId((cur) => (cur === book.id ? null : cur))
      }, 1150)
    }
  }

  const bd = book.breakdown
  const deductionRows = [
    { label: "Baseline & Author Tier", val: bd.tierBase },
    { label: "Genre & Theme Fit", val: bd.tagScore },
    { label: "Literary Honors & Pedigree", val: bd.awardScore },
    { label: "Imprint Track Record", val: bd.imprintScore },
    { label: "Series Momentum", val: bd.affinityBonus },
  ].filter((r) => r.val !== 0)

  const displayTags = [...new Set([...(book.tags ?? []), ...(book.matched_tags ?? [])])].slice(0, 5)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="spread-book-title"
      className="eg-spread-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="eg-codex-spread">
        {/* Wrought-Iron Corner Clasps */}
        <div className="iron-corner iron-corner--tl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--tr" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--bl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--br" style={{ backgroundImage: cornerUrl }} />

        {/* Leather Center Spine Gutter */}
        <div aria-hidden="true" className="eg-codex-gutter" />

        {/* ============================================================
            LEFT PAGE: ARCANE FRONTISPIECE, 4-POINT COMPASS & SERIES CHAIN
            ============================================================ */}
        <div
          key={`left-${turnMeta?.seq ?? 0}`}
          data-turn={turnMeta?.dir}
          className="eg-codex-page eg-codex-page--left flex flex-col gap-5"
        >
          {/* Top quiet foliation */}
          <div className="flex items-center justify-between font-mono text-[9.5px] tracking-[0.18em] text-[#8d8374] uppercase">
            <span>Book Details · {tone.verdict}</span>
            <span>{book.imprint || "Independent Edition"}</span>
          </div>

          {/* Giant Framed Cover Plate */}
          <div className="relative mx-auto w-full max-w-[270px]">
            <div className="relative aspect-[2/3] w-full overflow-hidden rounded border border-[#cfa15a]/35 bg-black shadow-[0_24px_56px_rgba(0,0,0,0.92)]">
              {book.cover_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={book.cover_url}
                  alt={`${book.title} cover`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <SpriteAnimation
                  src={spritePath("tba-chained-folio.webp")}
                  alt={`${book.title} chained antique folio`}
                  frames={8}
                  durationMs={2100}
                  mode="loop"
                  className="h-full w-full"
                />
              )}

              {/* Permanent Embossed Crimson Wax Seal */}
              {sealed && !showStampAnim && (
                <div className="eg-wax-stamp-badge" title="Wax-Sealed Must-Read">
                  <StampIcon className="size-4" />
                </div>
              )}

              {/* 8-Frame Molten Crimson Signet Stamp Overlay */}
              {showStampAnim && (
                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/45">
                  <div className="neuro-socket size-36 overflow-hidden rounded-full border border-[#b83240]/60">
                    <SpriteAnimation
                      src={spritePath("wax-seal-stamp.webp")}
                      alt="Crimson dragon-key wax seal pressing down"
                      frames={8}
                      durationMs={960}
                      mode="once"
                      playKey={stampAnimKey}
                      className="h-full w-full"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Riveted Bronze Subgenre Medallions */}
          {displayTags.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {displayTags.map((tag) => {
                const medSrc = subgenreEmblemPath(tag)
                const label = taste.tag_weights?.[tag]?.label ?? tag.replace(/-/g, " ")
                return (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#b69872]/25 bg-[#120f10] py-1 pr-2.5 pl-1.5 font-mono text-[10px] text-[#d9cebc]"
                  >
                    {medSrc && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={medSrc} alt="" aria-hidden="true" className="size-5 rounded-full object-contain" />
                    )}
                    <span>{label}</span>
                  </span>
                )
              })}
            </div>
          )}

          {/* Literary Honors */}
          {honors.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5">
              {honors.map((h, i) => (
                <span
                  key={`${h.award}-${i}`}
                  className="inline-flex items-center gap-1 rounded border border-[#cfa15a]/35 bg-[#201810] px-2 py-0.5 font-mono text-[9.5px] text-[#e8be7d]"
                >
                  <AwardIcon className="size-3" />
                  <span>
                    {awardInfo(h.award).short} {h.year ?? ""} · {honorStageLabel(h)}
                  </span>
                </span>
              ))}
            </div>
          )}

          {/* 4-Point Alchemical & Chemistry Compass */}
          <FourPointCompass
            gloom={tone.gloom}
            magic={tone.magic}
            mystery={tone.mystery}
            intrigue={tone.intrigue}
          />

          {/* Brass-Link Series Chain */}
          {seriesInfo && (
            <div className="rounded border border-[#b69872]/20 bg-[#0d0b0c]/90 p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Link2Icon className="size-3.5 text-[#cfa15a]" />
                  <span className="font-mono text-[9.5px] tracking-[0.16em] text-[#cfa15a] uppercase">
                    Series · {seriesInfo.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleFollowSeries(seriesInfo.name)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 font-mono text-[9px] tracking-wider uppercase transition-colors ${
                    seriesFollowed
                      ? "border-[#cfa15a]/65 bg-[#261a12] text-[#f0c784]"
                      : "border-[#b69872]/25 text-[#9b907f] hover:text-[#ece3d2]"
                  }`}
                >
                  {seriesFollowed ? <BookmarkCheckIcon className="size-3" /> : <BookmarkPlusIcon className="size-3" />}
                  {seriesFollowed ? "Following" : "Follow Series"}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {chainBooks.map((sb, idx) => {
                  const isCurrent = sb.id === book.id
                  const num = seriesOf(sb, allBooks)?.number
                  return (
                    <React.Fragment key={sb.id}>
                      {idx > 0 && <span className="h-[1px] w-3 bg-[#cfa15a]/45" aria-hidden="true" />}
                      <button
                        type="button"
                        onClick={() => {
                          if (!isCurrent) onNavigateBook(sb.id)
                        }}
                        className={`cursor-pointer rounded border px-2.5 py-1 text-left transition-colors ${
                          isCurrent
                            ? "border-[#d8863c]/75 bg-[#261911] text-[#f5e9d4]"
                            : "border-[#b69872]/20 bg-[#141112] text-[#b4a896] hover:border-[#cfa15a]/50 hover:text-[#f3e8d6]"
                        }`}
                      >
                        <div className="font-mono text-[8.5px] text-[#cfa15a]">
                          {num !== undefined ? `Book ${num}` : `Vol. ${idx + 1}`}
                        </div>
                        <div className="max-w-[140px] truncate text-[11px] font-medium">{sb.title}</div>
                      </button>
                    </React.Fragment>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* ============================================================
            RIGHT PAGE: 221B DEDUCTION DOSSIER, RITUALS & MARGINALIA
            ============================================================ */}
        <div
          key={`right-${turnMeta?.seq ?? 0}`}
          data-turn={turnMeta?.dir}
          className="eg-codex-page eg-codex-page--right flex flex-col gap-5"
        >
          {/* Top Navigation & Date Ribbon */}
          <div className="flex items-center justify-between gap-2 border-b border-[#b69872]/18 pb-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-[#a79c8a] uppercase">
              <span className="text-[#d8863c]">
                {formatRelativeDate(book.days_until_release, book.release_date)}
              </span>
              {book.pages ? <span>· {book.pages} pp.</span> : null}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!prevBook}
                onClick={() => prevBook && navigateWithTurn(prevBook.id, "prev")}
                title="Previous book (←)"
                aria-label="Previous book"
                className="flex size-7 cursor-pointer items-center justify-center rounded border border-[#b69872]/22 text-[#a79c8a] transition-colors hover:border-[#cfa15a]/50 hover:text-[#f3e8d6] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronLeftIcon className="size-4" />
              </button>
              <button
                type="button"
                disabled={!nextBook}
                onClick={() => nextBook && navigateWithTurn(nextBook.id, "next")}
                title="Next book (→)"
                aria-label="Next book"
                className="flex size-7 cursor-pointer items-center justify-center rounded border border-[#b69872]/22 text-[#a79c8a] transition-colors hover:border-[#cfa15a]/50 hover:text-[#f3e8d6] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronRightIcon className="size-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Close book (Esc)"
                aria-label="Close book"
                className="ml-1 flex size-7 cursor-pointer items-center justify-center rounded border border-[#b69872]/25 bg-[#191415] text-[#c7bba6] transition-colors hover:border-[#d8863c] hover:text-white"
              >
                <XIcon className="size-4" />
              </button>
            </div>
          </div>

          {/* Stark Poe Serif Title & Author Follow */}
          <div>
            <h2
              id="spread-book-title"
              className="font-display text-3xl leading-[1.1] font-semibold text-[#f5ebd8] sm:text-4xl"
            >
              <DecodedText text={book.title} triggerKey={book.id} durationMs={680} />
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-[#c5b9a6]">{book.author}</span>
              <button
                type="button"
                onClick={() => onToggleFollowAuthor(authorId)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 font-mono text-[9.5px] tracking-wider uppercase transition-colors ${
                  authorFollowed
                    ? "border-[#cfa15a]/65 bg-[#251a12] text-[#f0c784]"
                    : "border-[#b69872]/25 text-[#9a8f7e] hover:border-[#cfa15a]/45 hover:text-[#ece3d2]"
                }`}
              >
                {authorFollowed ? <BookmarkCheckIcon className="size-3" /> : <BookmarkPlusIcon className="size-3" />}
                {authorFollowed ? "Following Author" : anyFollow ? "Followed via Series" : "Follow Author"}
              </button>
            </div>
          </div>

          {/* Poe Drop-Cap Synopsis */}
          {book.synopsis && (
            <p className="eg-dropcap text-[14.5px] leading-[1.72] text-[#d6cbb7]">
              <DecodedText text={book.synopsis} triggerKey={book.id} durationMs={860} />
            </p>
          )}

          {/* Tactile Action Strip: Save to Read · Mix in Crucible · Status · Star Rating */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-[#b69872]/22 bg-[#0e0c0d]/95 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleWaxSealClick}
                className={`inline-flex cursor-pointer items-center gap-2 rounded border px-3.5 py-2 font-mono text-[10.5px] font-semibold tracking-[0.12em] uppercase transition-all ${
                  sealed
                    ? "border-[#d46972]/70 bg-gradient-to-b from-[#8c1d28] to-[#5e1119] text-[#fbece6] shadow-[0_6px_18px_rgba(140,29,40,0.45)]"
                    : "border-[#b69872]/35 bg-[#181314] text-[#e6dac4] hover:border-[#b83240] hover:bg-[#2b1316]"
                }`}
              >
                <StampIcon className="size-3.5" />
                <span>{sealed ? "Saved" : "Save to Read"}</span>
              </button>

              {onMixInCrucible && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onMixInCrucible(book)
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b9a4bc]/40 bg-[#1a131c] px-3 py-2 font-mono text-[10.5px] font-semibold tracking-[0.1em] text-[#ebdced] uppercase transition-colors hover:border-[#d8863c]"
                >
                  <FlaskConicalIcon className="size-3.5 text-[#d8863c]" />
                  <span>Mix in Crucible</span>
                </button>
              )}

              <GuildCoin
                status={book.reading_status}
                onChangeStatus={(next) => onChangeStatus(book.id, next)}
              />
            </div>

            {/* 1-5 Star Rating */}
            <div className="flex flex-col items-start sm:items-end">
              <span className="font-mono text-[9px] tracking-[0.14em] text-[#8d8374] uppercase">
                Your Rating {book.rating ? `· ${book.rating}★` : ""}
              </span>
              <div
                className="mt-1 flex items-center gap-1"
                onMouseLeave={() => setHoverStar(null)}
              >
                {[1, 2, 3, 4, 5].map((n) => {
                  const active = (hoverStar ?? book.rating ?? 0) >= n
                  return (
                    <button
                      key={n}
                      type="button"
                      onMouseEnter={() => setHoverStar(n)}
                      onClick={() => onRate(book.id, book.rating === n ? 0 : n)}
                      aria-label={`Rate ${n} stars`}
                      className="cursor-pointer p-0.5 transition-transform hover:scale-115"
                    >
                      <StarIcon
                        className={`size-4 ${
                          active ? "fill-[#d8863c] text-[#e8be7d]" : "text-[#574f45]"
                        }`}
                      />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* 221B Deductive Breakdown (μ ± σ) */}
          <div className="rounded border border-[#b69872]/20 bg-[#0e0c0d]/85 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-mono text-[9.5px] tracking-[0.18em] text-[#cfa15a] uppercase">
                Why This Book Matches You
              </span>
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="font-semibold text-[#f0c784]">
                  {formatPrediction(book.prediction)}
                </span>
                <span className="text-[#8e8476]">·</span>
                <span className="text-[#c7bba6]">{book.match_score}% match</span>
              </div>
            </div>

            {deductionRows.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {deductionRows.map((row) => {
                  const pct = Math.min(100, Math.abs(row.val) * 1.4)
                  const pos = row.val >= 0
                  return (
                    <div key={row.label} className="grid grid-cols-[155px_1fr_42px] items-center gap-2.5 text-[11px]">
                      <span className="truncate text-[#a79c8a]">{row.label}</span>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#1d191a]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pos ? "#d8863c" : "#9e2f3c",
                          }}
                        />
                      </div>
                      <span
                        className={`text-right font-mono text-[10.5px] ${
                          pos ? "text-[#e8be7d]" : "text-[#d98891]"
                        }`}
                      >
                        {pos ? `+${row.val}` : row.val}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Inline Archivist's Marginalia */}
          <div className="space-y-1.5">
            <label
              htmlFor="spread-marginalia"
              className="flex items-center gap-1.5 font-mono text-[9.5px] tracking-[0.18em] text-[#9c7a4c] uppercase"
            >
              <FeatherIcon className="size-3" />
              Personal Reading Notes
            </label>
            <textarea
              id="spread-marginalia"
              rows={3}
              value={noteText}
              onChange={(e) => onSaveMarginalia(book.id, e.target.value)}
              placeholder="Write a personal note, quote, theory, or why you want to read this book..."
              className="w-full resize-none rounded border border-[#b69872]/22 bg-[#0b0a0b] px-3 py-2.5 text-[13px] leading-relaxed text-[#e6dac4] outline-none placeholder:text-[#6f675b] focus:border-[#cfa15a]/60"
            />
          </div>

          {/* Silver-Crimson Related Leads */}
          {relatedLeads.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#b9a4bc] uppercase">
                Similar Books in Your Library
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {relatedLeads.map((lead) => (
                  <button
                    key={lead.book.id}
                    type="button"
                    onClick={() => onNavigateBook(lead.book.id)}
                    className="group flex cursor-pointer items-center gap-3 rounded border border-[#b69872]/18 bg-[#100d0e] p-2 text-left transition-colors hover:border-[#b9a4bc]/55 hover:bg-[#171215]"
                  >
                    <div className="h-12 w-8 shrink-0 overflow-hidden rounded-xs border border-[#b69872]/25 bg-black">
                      {lead.book.cover_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={lead.book.cover_url}
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-mono text-[7px] text-[#cfa15a]">
                          TBA
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display truncate text-[15px] font-semibold text-[#ece3d2] group-hover:text-[#f3d19a]">
                        {lead.book.title}
                      </div>
                      <div className="truncate font-mono text-[9.5px] text-[#b9a4bc]/90">
                        {lead.clueLabel}
                      </div>
                    </div>
                    <ArrowRightIcon className="size-3.5 shrink-0 text-[#7e7668] transition-transform group-hover:translate-x-0.5 group-hover:text-[#e8be7d]" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bottom Spread Footer */}
          <div className="mt-auto flex items-center justify-between border-t border-[#b69872]/15 pt-3 font-mono text-[9.5px] text-[#7f7668]">
            <span>Use ← / → keys to flip between books · Esc to close</span>
            {book.url && (
              <a
                href={book.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#cfa15a] hover:underline"
              >
                <ArrowLeftIcon className="size-3 rotate-135" />
                Publisher Listing
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
