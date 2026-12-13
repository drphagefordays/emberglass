"use client"

import * as React from "react"
import { ArrowRightIcon, CompassIcon, StampIcon } from "lucide-react"
import type { ScoredBook, TasteData } from "@/lib/types"
import { formatPrediction } from "@/lib/scoring"
import { spritePath, surfacePath } from "@/lib/assets"
import {
  buildAstrolabeSectors,
  computeRelatedLeads,
  computeTonalProfile,
  sectorIndexForBook,
} from "@/lib/tonal-profile"
import { SpriteAnimation } from "./sprite-animation"

export interface RunicAstrolabeProps {
  books: ScoredBook[]
  taste: TasteData
  onOpenBook: (book: ScoredBook) => void
  onHoverBookId: (bookId: string | null) => void
}

interface PositionedNode {
  book: ScoredBook
  sectorIdx: number
  /** Percentage coordinates (0..100) within the astrolabe plate */
  xPct: number
  yPct: number
}

function hashUnit(seed: string): number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 1000) / 1000
}

export function RunicAstrolabe({
  books,
  taste,
  onOpenBook,
  onHoverBookId,
}: RunicAstrolabeProps) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [hoveredId, setHoveredId] = React.useState<string | null>(null)
  const [sectorFilter, setSectorFilter] = React.useState<number | null>(null)
  const [sealedOnly, setSealedOnly] = React.useState(false)

  const visibleBooks = React.useMemo(() => {
    return books.filter((b) => {
      if (b.user_signal === "dismissed") return false
      if (sealedOnly && b.user_signal !== "liked") return false
      return true
    })
  }, [books, sealedOnly])

  const sectors = React.useMemo(
    () => buildAstrolabeSectors(visibleBooks, taste),
    [visibleBooks, taste]
  )

  // Deterministic polar arrangement on concentric oxidized-brass astrolabe rings
  const nodes = React.useMemo<PositionedNode[]>(() => {
    const sectorCount = Math.max(1, sectors.length)
    const buckets: ScoredBook[][] = Array.from({ length: sectorCount }, () => [])
    for (const b of visibleBooks) {
      const idx = sectorIndexForBook(b, sectors)
      buckets[idx].push(b)
    }

    const out: PositionedNode[] = []
    const sectorArc = (Math.PI * 2) / sectorCount

    buckets.forEach((list, sIdx) => {
      const sorted = [...list].sort((a, b) => b.match_score - a.match_score)
      const baseAngle = -Math.PI / 2 + sIdx * sectorArc
      const margin = 0.22
      const usableArc = Math.max(0.4, sectorArc - margin * 2)

      sorted.forEach((book, i) => {
        const frac = sorted.length === 1 ? 0.5 : i / (sorted.length - 1)
        // Spread radially by Bayesian fit (higher fit sits nearer the central hearth ring)
        const fitNorm = Math.max(0, Math.min(1, (book.match_score - 40) / 52))
        const stagger = (i % 2 === 0 ? -1 : 1) * 3.8 + (hashUnit(book.id) - 0.5) * 3.5
        const radiusPct = book.days_until_release === null
          ? 41
          : Math.max(15, Math.min(42, 39 - fitNorm * 21 + stagger))

        const angle = baseAngle + margin + frac * usableArc
        // Slight horizontal widening to match the 16:10 weathered slate table
        const xPct = 50 + Math.cos(angle) * radiusPct * 1.06
        const yPct = 50 + Math.sin(angle) * radiusPct * 0.92
        out.push({
          book,
          sectorIdx: sIdx,
          xPct: Math.max(8, Math.min(92, xPct)),
          yPct: Math.max(11, Math.min(89, yPct)),
        })
      })
    })
    return out
  }, [visibleBooks, sectors])

  const nodeById = React.useMemo(() => {
    const m = new Map<string, PositionedNode>()
    for (const n of nodes) m.set(n.book.id, n)
    return m
  }, [nodes])

  const activeId = hoveredId ?? selectedId ?? nodes[0]?.book.id ?? null
  const activeNode = activeId ? nodeById.get(activeId) ?? null : null

  const activeLeads = React.useMemo(() => {
    if (!activeNode) return []
    return computeRelatedLeads(activeNode.book, visibleBooks, taste, 4)
      .map((lead) => ({ lead, target: nodeById.get(lead.book.id) }))
      .filter((x): x is { lead: ReturnType<typeof computeRelatedLeads>[number]; target: PositionedNode } =>
        Boolean(x.target)
      )
  }, [activeNode, visibleBooks, taste, nodeById])

  const linkedIds = React.useMemo(() => {
    const s = new Set<string>()
    for (const x of activeLeads) s.add(x.target.book.id)
    return s
  }, [activeLeads])

  const tableUrl = `url(${surfacePath("evidence-table-plate.webp")})`
  const focusedTone = activeNode ? computeTonalProfile(activeNode.book) : null

  return (
    <div className="mx-auto flex w-full max-w-[1380px] flex-col gap-6 px-6 pt-10 pb-20 sm:px-10 lg:px-14">
      {/* Header Strip */}
      <header className="flex flex-col gap-4 border-b border-[#b69872]/20 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="font-mono text-[10px] tracking-[0.26em] text-[#cfa15a] uppercase">
            Chapter II · Engraved Brass Astrolabe
          </p>
          <h1 className="font-display mt-1 text-4xl font-semibold text-[#f3e9d6]">
            Runic Bond-Map
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#a69b89]">
            Books arranged across concentric brass rings by predicted fit (inner hearth) and fluid genre sectors.
            Hover or click any portrait to trace shared authors, series, and tonal bonds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSectorFilter(null)}
            className={`cursor-pointer rounded border px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
              sectorFilter === null
                ? "border-[#d8863c]/70 bg-[#231812] text-[#f4e6ce]"
                : "border-[#b69872]/20 text-[#948a7a] hover:text-[#ece3d2]"
            }`}
          >
            All Sectors
          </button>
          {sectors.map((sec, i) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSectorFilter(sectorFilter === i ? null : i)}
              className={`cursor-pointer rounded border px-2.5 py-1 font-mono text-[10px] tracking-wider transition-colors ${
                sectorFilter === i
                  ? "border-[#cfa15a]/75 bg-[#241a13] text-[#f4e6ce]"
                  : "border-[#b69872]/20 text-[#948a7a] hover:text-[#ece3d2]"
              }`}
            >
              {sec.numeral} · {sec.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSealedOnly((v) => !v)}
            aria-pressed={sealedOnly}
            className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
              sealedOnly
                ? "border-[#b83240]/75 bg-[#2d1216] text-[#f7dfd9]"
                : "border-[#b69872]/20 text-[#948a7a] hover:text-[#ece3d2]"
            }`}
          >
            <StampIcon className="size-3" />
            Sealed
          </button>
        </div>
      </header>

      {/* Weathered Slate & Oxidized Brass Astrolabe Stage */}
      <div
        className="eg-astrolabe-plate relative min-h-[620px] w-full"
        style={{ backgroundImage: tableUrl }}
      >
        {/* Subtle dark slate vignette so engraved brass & covers read cleanly */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(12,11,13,0.42),rgba(6,6,8,0.88)_86%)]"
        />

        {/* Engraved Brass Rings, Sector Dividers & Silver-Crimson Runic Bond Arcs */}
        <svg
          viewBox="0 0 1000 620"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {/* Concentric engraved oxidized-brass rings */}
          {[
            { rx: 135, ry: 112, label: "INNER HEARTH · HIGH FIT" },
            { rx: 265, ry: 215, label: "STUDY RING" },
            { rx: 405, ry: 282, label: "OUTER MIST · EXPLORATION & TBA" },
          ].map((ring, idx) => (
            <g key={idx}>
              <ellipse
                cx="500"
                cy="310"
                rx={ring.rx}
                ry={ring.ry}
                fill="none"
                stroke={idx === 0 ? "rgba(216, 134, 60, 0.34)" : "rgba(182, 152, 114, 0.22)"}
                strokeWidth={idx === 0 ? "1.3" : "1"}
                strokeDasharray={idx === 1 ? "4 5" : undefined}
              />
              <text
                x="500"
                y={310 - ring.ry - 6}
                textAnchor="middle"
                fill="rgba(182, 152, 114, 0.45)"
                fontSize="9"
                fontFamily="monospace"
                letterSpacing="2"
              >
                {ring.label}
              </text>
            </g>
          ))}

          {/* Dynamic Sector Spokes */}
          {sectors.map((sec, i) => {
            const angle = -Math.PI / 2 + (i * Math.PI * 2) / Math.max(1, sectors.length)
            const x2 = 500 + Math.cos(angle) * 440
            const y2 = 310 + Math.sin(angle) * 295
            return (
              <line
                key={sec.id}
                x1="500"
                y1="310"
                x2={x2}
                y2={y2}
                stroke="rgba(182, 152, 114, 0.16)"
                strokeWidth="1"
              />
            )
          })}

          {/* Center Brass Pivot */}
          <circle cx="500" cy="310" r="5" fill="#181310" stroke="#cfa15a" strokeWidth="1.4" />

          {/* Glowing Silver-Crimson Runic Bond Arcs for Focused Portrait */}
          {activeNode &&
            activeLeads.map(({ lead, target }, i) => {
              const x1 = (activeNode.xPct / 100) * 1000
              const y1 = (activeNode.yPct / 100) * 620
              const x2 = (target.xPct / 100) * 1000
              const y2 = (target.yPct / 100) * 620
              const mx = (x1 + x2) / 2
              const my = (y1 + y2) / 2
              // Curve subtly toward/away from center so bonds never collapse onto one line
              const cx = mx + (500 - mx) * 0.22 + (i % 2 === 0 ? 14 : -14)
              const cy = my + (310 - my) * 0.22
              const d = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`
              const labelX = 0.25 * x1 + 0.5 * cx + 0.25 * x2
              const labelY = 0.25 * y1 + 0.5 * cy + 0.25 * y2

              return (
                <g key={lead.book.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(185, 164, 188, 0.65)"
                    strokeWidth="1.6"
                    strokeDasharray="5 3"
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(216, 134, 60, 0.35)"
                    strokeWidth="3.5"
                    opacity="0.45"
                  />
                  <rect
                    x={labelX - 64}
                    y={labelY - 9}
                    width="128"
                    height="18"
                    rx="3"
                    fill="rgba(11, 10, 12, 0.9)"
                    stroke="rgba(185, 164, 188, 0.42)"
                    strokeWidth="0.8"
                  />
                  <text
                    x={labelX}
                    y={labelY + 3}
                    textAnchor="middle"
                    fill="#dfd1e2"
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    {lead.clueLabel.slice(0, 22)}
                  </text>
                </g>
              )
            })}
        </svg>

        {/* Sector Compass Headings */}
        {sectors.map((sec, i) => {
          const midAngle =
            -Math.PI / 2 + ((i + 0.5) * Math.PI * 2) / Math.max(1, sectors.length)
          const lx = 50 + Math.cos(midAngle) * 44
          const ly = 50 + Math.sin(midAngle) * 44
          return (
            <div
              key={sec.id}
              aria-hidden="true"
              style={{ left: `${lx}%`, top: `${ly}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded border border-[#b69872]/20 bg-[#0b0a0c]/80 px-2.5 py-0.5 font-mono text-[9px] tracking-[0.14em] text-[#cfa15a]/85 uppercase"
            >
              {sec.numeral} · {sec.label}
            </div>
          )
        })}

        {/* Miniature Bronze-Framed Cover Portraits */}
        {nodes.map((node) => {
          const isFocused = activeNode?.book.id === node.book.id
          const isLinked = linkedIds.has(node.book.id)
          const dimmedBySector = sectorFilter !== null && node.sectorIdx !== sectorFilter
          const dimmedByFocus = Boolean(activeNode && !isFocused && !isLinked && hoveredId !== null)
          const sealed = node.book.user_signal === "liked"

          return (
            <button
              key={node.book.id}
              type="button"
              style={{ left: `${node.xPct}%`, top: `${node.yPct}%` }}
              data-focused={isFocused ? "true" : undefined}
              data-linked={isLinked ? "true" : undefined}
              data-dimmed={dimmedBySector || dimmedByFocus ? "true" : undefined}
              onMouseEnter={() => {
                setHoveredId(node.book.id)
                onHoverBookId(node.book.id)
              }}
              onMouseLeave={() => {
                setHoveredId(null)
                onHoverBookId(null)
              }}
              onClick={() => {
                if (selectedId === node.book.id) {
                  onOpenBook(node.book)
                } else {
                  setSelectedId(node.book.id)
                }
              }}
              title={`${node.book.title} — ${node.book.author} (click again to open spread)`}
              className="eg-astrolabe-portrait h-[70px] w-[48px] cursor-pointer"
            >
              {node.book.cover_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={node.book.cover_url}
                  alt={node.book.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <SpriteAnimation
                  src={spritePath("tba-chained-folio.webp")}
                  alt={`${node.book.title} TBA`}
                  frames={8}
                  durationMs={2400}
                  mode="static"
                  frameIndex={2}
                  className="h-full w-full"
                />
              )}
              {sealed && (
                <span
                  aria-label="Wax-Sealed"
                  className="absolute top-0.5 right-0.5 size-2.5 rounded-full border border-[#f5d5c6]/50 bg-[#8c1d28]"
                />
              )}
            </button>
          )
        })}

        {/* Floating Dark-Vellum Specimen Plaque for Focused Book */}
        {activeNode && focusedTone && (
          <div className="absolute bottom-4 left-4 z-30 w-[min(92%,340px)] rounded border border-[#cfa15a]/35 bg-[#0e0c0d]/95 p-4 shadow-2xl backdrop-blur-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-mono text-[9px] tracking-[0.16em] text-[#cfa15a] uppercase">
                  <CompassIcon className="size-3" />
                  <span>{focusedTone.verdict}</span>
                </div>
                <h2 className="font-display mt-0.5 truncate text-xl font-semibold text-[#f3e8d6]">
                  {activeNode.book.title}
                </h2>
                <p className="text-xs text-[#a69b89]">{activeNode.book.author}</p>
              </div>
              <span className="shrink-0 rounded border border-[#cfa15a]/35 bg-[#1b1510] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#ebd09c]">
                {formatPrediction(activeNode.book.prediction)}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#b69872]/15 pt-2.5">
              <span className="font-mono text-[9.5px] text-[#b9a4bc]">
                {activeLeads.length} active runic {activeLeads.length === 1 ? "bond" : "bonds"}
              </span>
              <button
                type="button"
                onClick={() => onOpenBook(activeNode.book)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d8863c]/60 bg-[#251811] px-3 py-1 font-mono text-[10px] tracking-wider text-[#f4e6ce] uppercase transition-colors hover:bg-[#342116]"
              >
                <span>Open Spread</span>
                <ArrowRightIcon className="size-3" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
