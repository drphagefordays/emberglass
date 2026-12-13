"use client"

import * as React from "react"
import { CrosshairIcon, MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react"
import type { Author, ScoredBook } from "@/lib/types"
import type { DynamicTheme } from "@/lib/themes"
import { primaryThemeForBook } from "@/lib/themes"
import { describePrediction, formatPrediction, formatRelativeDate } from "@/lib/scoring"
import { bookVector, cosine, hash01, nearestNeighbours } from "@/lib/similarity"
import { spritePath, surfacePath } from "@/lib/assets"
import { SpriteAnimation } from "./sprite-animation"

const BEACON_R = 446

function terseCountdown(days: number | null): string {
  if (days === null) return "TBA"
  if (days === 0) return "TODAY"
  if (days > 0) return `T-${days}d`
  return `${-days}d ago`
}

interface StarCoord {
  book: ScoredBook
  x: number
  y: number
  themeKey: string
  color: string
  radius: number
  isImminent: boolean
  hasHonor: boolean
  wonHonor: boolean
}

interface OrbitalBridgeProps {
  books: ScoredBook[]
  authors: Author[]
  themes: DynamicTheme[]
  selectedBookId: string | null
  dossierOpen: boolean
  activeSector: string | null
  boostWave: { bookId: string; seq: number } | null
  onSelectBook: (bookId: string) => void
  onDismissDossier: () => void
  onToggleSector: (sectorKey: string | null) => void
  onHoverBook?: (book: ScoredBook | null) => void
  scryingActive?: boolean
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"]

/** Gravity-sagging detective twine catenary curve between two pinned cards. */
function catenaryYarn(x1: number, y1: number, x2: number, y2: number): string {
  const dist = Math.hypot(x2 - x1, y2 - y1)
  const sag = Math.min(46, Math.max(12, dist * 0.14))
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2 + sag
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`
}

/**
 * Dynamic Self-Expanding Theme Galaxy Lens:
 * Positions all active themes (core 3D Relics + emergent/custom discovered themes)
 * evenly around the 360° perimeter and clusters matching books by cosine similarity.
 */
export function OrbitalBridge({
  books,
  authors,
  themes,
  selectedBookId,
  dossierOpen,
  activeSector,
  boostWave,
  onSelectBook,
  onDismissDossier,
  onToggleSector,
  onHoverBook,
  scryingActive = false,
}: OrbitalBridgeProps) {
  const stageRef = React.useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = React.useState({ w: 1280, h: 720 })
  const [pan, setPan] = React.useState({ x: 0, y: 0 })
  const [zoom, setZoom] = React.useState(1)
  const [dragging, setDragging] = React.useState(false)
  const dragOrigin = React.useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null)
  const [hovered, setHovered] = React.useState<{
    book: ScoredBook
    clientX: number
    clientY: number
  } | null>(null)

  React.useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const update = () => setViewport({ w: el.clientWidth, h: el.clientHeight })
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const baseScale = React.useMemo(() => {
    const usableH = Math.max(380, viewport.h - 90)
    const usableW = Math.max(360, viewport.w - 48)
    return Math.min(1.04, Math.max(0.46, Math.min(usableW / 980, usableH / 980)))
  }, [viewport])

  const effectiveZoom = baseScale * zoom
  const dossierShiftX = dossierOpen && viewport.w >= 960 ? -195 : 0

  // Dynamic perimeter sectors: include every theme that currently has books (or top 8 fallback)
  const sectors = React.useMemo(() => {
    const active = themes.filter((t) => t.count > 0 || t.key === activeSector)
    const chosen = active.length > 0 ? active : themes.slice(0, 8)
    return chosen.map((t, i) => ({
      ...t,
      code: `WARD ${ROMAN[i] ?? i + 1}`,
      angleDeg: -90 + (360 * i) / Math.max(1, chosen.length),
    }))
  }, [themes, activeSector])

  const stars = React.useMemo<StarCoord[]>(() => {
    const sectorByKey = new Map(sectors.map((s) => [s.key, s]))
    const buckets = new Map<string, ScoredBook[]>()

    for (const book of books) {
      const theme = primaryThemeForBook(book, themes)
      const list = buckets.get(theme.key) ?? []
      list.push(book)
      buckets.set(theme.key, list)
    }

    const raw: StarCoord[] = []
    for (const book of books) {
      const theme = primaryThemeForBook(book, themes)
      const sector = sectorByKey.get(theme.key) ?? sectors[0]
      const siblings = buckets.get(theme.key) ?? [book]
      const idx = siblings.findIndex((x) => x.id === book.id)
      const count = siblings.length

      const anchorRad = ((sector?.angleDeg ?? -90) * Math.PI) / 180
      const cx = Math.cos(anchorRad) * 268
      const cy = Math.sin(anchorRad) * 268
      const golden = Math.PI * (3 - Math.sqrt(5))
      const localAngle = idx * golden + hash01(`${book.id}:ga`) * 0.9
      const localR = count === 1 ? 0 : 28 + Math.sqrt(idx + 0.5) * 32

      const scoreNorm = Math.max(0, Math.min(1, (book.match_score - 35) / 65))
      const radius = Math.round(8 + scoreNorm * 7)
      const isImminent =
        book.days_until_release !== null &&
        book.days_until_release >= 0 &&
        book.days_until_release <= 95
      const hasHonor = (book.honors?.length ?? 0) > 0
      const wonHonor = Boolean(book.honors?.some((h) => h.result === "won"))

      raw.push({
        book,
        x: cx + Math.cos(localAngle) * localR,
        y: cy + Math.sin(localAngle) * localR,
        themeKey: theme.key,
        color: theme.hex,
        radius,
        isImminent,
        hasHonor,
        wonHonor,
      })
    }

    const minDist = 56
    for (let pass = 0; pass < 18; pass++) {
      for (let i = 0; i < raw.length; i++) {
        for (let j = i + 1; j < raw.length; j++) {
          const dx = raw[j].x - raw[i].x
          const dy = raw[j].y - raw[i].y
          const dist = Math.hypot(dx, dy) || 0.01
          if (dist < minDist) {
            const push = (minDist - dist) * 0.44
            const nx = dx / dist
            const ny = dy / dist
            raw[i].x -= nx * push
            raw[i].y -= ny * push
            raw[j].x += nx * push
            raw[j].y += ny * push
          }
        }
        const r = Math.hypot(raw[i].x, raw[i].y) || 0.01
        if (r < 92) {
          raw[i].x = (raw[i].x / r) * 92
          raw[i].y = (raw[i].y / r) * 92
        } else if (r > BEACON_R - 58) {
          raw[i].x = (raw[i].x / r) * (BEACON_R - 58)
          raw[i].y = (raw[i].y / r) * (BEACON_R - 58)
        }
      }
    }

    return raw
  }, [books, themes, sectors])

  const starById = React.useMemo(() => new Map(stars.map((s) => [s.book.id, s])), [stars])

  const sectorLeadIds = React.useMemo(() => {
    const best = new Map<string, StarCoord>()
    for (const s of stars) {
      const cur = best.get(s.themeKey)
      const sp = (s.isImminent ? 200 : 0) + s.book.match_score
      const cp = cur ? (cur.isImminent ? 200 : 0) + cur.book.match_score : -1
      if (!cur || sp > cp) best.set(s.themeKey, s)
    }
    return new Set([...best.values()].map((s) => s.book.id))
  }, [stars])

  const ambientFilaments = React.useMemo(() => {
    const lines: { key: string; x1: number; y1: number; x2: number; y2: number; color: string }[] = []
    if (stars.length > 60) return lines
    const vecs = stars.map((s) => bookVector(s.book, authors))
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        const sameAuthor = stars[i].book.author_id === stars[j].book.author_id
        const sim = cosine(vecs[i], vecs[j])
        if (sameAuthor || sim >= 0.78) {
          lines.push({
            key: `${stars[i].book.id}-${stars[j].book.id}`,
            x1: stars[i].x,
            y1: stars[i].y,
            x2: stars[j].x,
            y2: stars[j].y,
            color: stars[i].color,
          })
        }
      }
    }
    return lines
  }, [stars, authors])

  const seriesTrails = React.useMemo(() => {
    const lines: { key: string; d: string }[] = []
    for (let i = 0; i < stars.length; i++) {
      const sa = stars[i].book.series?.trim().toLowerCase()
      if (!sa) continue
      for (let j = i + 1; j < stars.length; j++) {
        const sb = stars[j].book.series?.trim().toLowerCase()
        if (sb && sa === sb) {
          lines.push({
            key: `series:${stars[i].book.id}-${stars[j].book.id}`,
            d: catenaryYarn(stars[i].x, stars[i].y, stars[j].x, stars[j].y),
          })
        }
      }
    }
    return lines
  }, [stars])

  const focusBookId = hovered?.book.id ?? (dossierOpen ? selectedBookId : null)

  const focusFilaments = React.useMemo(() => {
    if (!focusBookId) return []
    const src = starById.get(focusBookId)
    if (!src) return []
    const neighbors = nearestNeighbours(src.book, books, authors, 5)
    return neighbors
      .map((n) => {
        const target = starById.get(n.book.id)
        if (!target) return null
        return {
          key: `${src.book.id}->${target.book.id}`,
          targetId: target.book.id,
          x1: src.x,
          y1: src.y,
          x2: target.x,
          y2: target.y,
          color: target.color,
        }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
  }, [focusBookId, starById, books, authors])

  const connectedIds = React.useMemo(() => {
    const set = new Set<string>()
    if (focusBookId) set.add(focusBookId)
    for (const f of focusFilaments) set.add(f.targetId)
    return set
  }, [focusBookId, focusFilaments])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return
    setDragging(true)
    dragOrigin.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const orig = dragOrigin.current
    if (!orig) return
    const dx = e.clientX - orig.x
    const dy = e.clientY - orig.y
    if (Math.hypot(dx, dy) > 4) orig.moved = true
    setPan({
      x: Math.max(-420, Math.min(420, orig.px + dx)),
      y: Math.max(-360, Math.min(360, orig.py + dy)),
    })
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const orig = dragOrigin.current
    dragOrigin.current = null
    setDragging(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (orig && !orig.moved && dossierOpen) {
      onDismissDossier()
    }
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const factor = e.deltaY > 0 ? 0.92 : 1.09
    setZoom((z) => Math.max(0.65, Math.min(2.2, Number((z * factor).toFixed(3)))))
  }

  const resetCamera = () => {
    setPan({ x: 0, y: 0 })
    setZoom(1)
    if (activeSector) onToggleSector(null)
  }

  const activeSectorObj = activeSector ? sectors.find((s) => s.key === activeSector) ?? null : null
  const sliceHalf = 180 / Math.max(1, sectors.length)
  const activeSectorPath = React.useMemo(() => {
    if (!activeSectorObj) return null
    const a1 = ((activeSectorObj.angleDeg - sliceHalf) * Math.PI) / 180
    const a2 = ((activeSectorObj.angleDeg + sliceHalf) * Math.PI) / 180
    const r = BEACON_R - 14
    return `M 0 0 L ${(Math.cos(a1) * r).toFixed(1)} ${(Math.sin(a1) * r).toFixed(1)} A ${r} ${r} 0 0 1 ${(Math.cos(a2) * r).toFixed(1)} ${(Math.sin(a2) * r).toFixed(1)} Z`
  }, [activeSectorObj, sliceHalf])

  const hoverCardPos = React.useMemo(() => {
    if (!hovered) return null
    const cardW = 284
    const cardH = 136
    const preferRight = hovered.clientX + 24 + cardW < viewport.w - (dossierOpen ? 490 : 16)
    const left = preferRight
      ? hovered.clientX + 20
      : Math.max(16, hovered.clientX - cardW - 20)
    const top = Math.max(114, Math.min(viewport.h - cardH - 16, hovered.clientY - cardH / 2))
    return { left, top }
  }, [hovered, viewport, dossierOpen])

  return (
    <div
      ref={stageRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      style={{ backgroundImage: `url(${surfacePath("evidence-table-plate.webp")})` }}
      className={`orbital-stage relative h-full w-full ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
      aria-label="Occult Detective's Evidence Table"
    >
      <div
        aria-hidden="true"
        className="orbital-stars-far"
        style={{ transform: `translate3d(${(pan.x * 0.08).toFixed(1)}px, ${(pan.y * 0.08).toFixed(1)}px, 0)` }}
      />
      <div
        aria-hidden="true"
        className="orbital-stars-near"
        style={{ transform: `translate3d(${(pan.x * 0.18).toFixed(1)}px, ${(pan.y * 0.18).toFixed(1)}px, 0)` }}
      />

      <div
        className="orbital-world"
        data-dragging={dragging || undefined}
        style={{
          transform: `translate3d(${(pan.x + dossierShiftX).toFixed(1)}px, ${pan.y.toFixed(1)}px, 0) scale(${effectiveZoom.toFixed(4)})`,
        }}
      >
        <div aria-hidden="true" className="orbital-sweep" />
        <div aria-hidden="true" className="perihelion-core-halo" />

        <svg
          viewBox="-520 -520 1040 1040"
          width={1040}
          height={1040}
          className="pointer-events-none absolute -top-[520px] -left-[520px] overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="galaxy-sector-spot" cx="0" cy="0" r={BEACON_R} gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={activeSectorObj?.hex ?? "#cf7b34"} stopOpacity="0.22" />
              <stop offset="70%" stopColor={activeSectorObj?.hex ?? "#cf7b34"} stopOpacity="0.05" />
              <stop offset="100%" stopColor={activeSectorObj?.hex ?? "#cf7b34"} stopOpacity="0" />
            </radialGradient>
          </defs>

          {activeSectorPath && (
            <path
              d={activeSectorPath}
              fill="url(#galaxy-sector-spot)"
              stroke={activeSectorObj?.hex ?? "#cf7b34"}
              strokeOpacity={0.35}
              strokeWidth={1}
            />
          )}

          {sectors.map((s) => {
            const rad = ((s.angleDeg - sliceHalf) * Math.PI) / 180
            return (
              <line
                key={s.key}
                x1={Math.cos(rad) * 74}
                y1={Math.sin(rad) * 74}
                x2={Math.cos(rad) * (BEACON_R - 18)}
                y2={Math.sin(rad) * (BEACON_R - 18)}
                stroke="rgba(196, 158, 108, 0.14)"
                strokeWidth={1}
                strokeDasharray="2 7"
              />
            )
          })}

          <circle cx={0} cy={0} r={BEACON_R - 26} fill="none" stroke="rgba(196, 158, 108, 0.24)" strokeWidth={1} />
          <circle cx={0} cy={0} r={268} fill="none" stroke="rgba(150, 43, 51, 0.24)" strokeWidth={1} strokeDasharray="3 8" />

          {/* Dotted iron-gall series trails linking volumes in the same series */}
          {seriesTrails.map((st) => (
            <path
              key={st.key}
              d={st.d}
              fill="none"
              stroke="#d8a75c"
              strokeOpacity={0.5}
              strokeWidth={1.25}
              strokeDasharray="2 5"
            />
          ))}

          {/* Faint ambient case-board yarn */}
          {ambientFilaments.map((f) => (
            <path
              key={f.key}
              d={catenaryYarn(f.x1, f.y1, f.x2, f.y2)}
              fill="none"
              stroke="#962b33"
              strokeOpacity={0.22}
              strokeWidth={1}
            />
          ))}

          {/* Live gravity-sagging crimson detective yarn + smoldering ember ley-line pulse */}
          {focusFilaments.map((f) => {
            const d = catenaryYarn(f.x1, f.y1, f.x2, f.y2)
            return (
              <g key={f.key}>
                <path d={d} fill="none" stroke="#962b33" strokeOpacity={0.34} strokeWidth={4.5} strokeLinecap="round" />
                <path d={d} fill="none" stroke="#b83b45" strokeOpacity={0.94} strokeWidth={1.65} strokeLinecap="round" />
                <path d={d} fill="none" stroke="#e4b672" strokeOpacity={0.82} strokeWidth={1.2} strokeLinecap="round" className="yarn-ember-pulse" />
              </g>
            )
          })}
        </svg>

        {/* Central Tarnished Bronze Dragon Astrolabe */}
        <button
          type="button"
          onClick={resetCamera}
          title="Recenter Evidence Table"
          className="group absolute top-0 left-0 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#cf7b34]"
        >
          <span className="neuro-socket relative flex size-[90px] items-center justify-center overflow-hidden rounded-full border-[#c49e6c]/55 p-1.5 shadow-[0_0_36px_rgba(207,123,52,0.34)] transition-transform duration-300 group-hover:scale-105">
            <SpriteAnimation
              src={spritePath("emberglass-crest.webp")}
              alt="Emberglass Bronze Dragon Astrolabe"
              frames={8}
              durationMs={1800}
              mode="loop"
              className="size-[76px] rounded-full"
            />
          </span>
          <span className="pointer-events-none absolute top-full left-1/2 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded border border-[#c49e6c]/25 bg-[#0f100f]/90 px-2 py-0.5 font-mono text-[8.5px] tracking-[0.18em] text-[#d8a75c] uppercase">
            {sectors.length} ARCHIVE WARDS
          </span>
        </button>

        {/* Dynamic Self-Expanding Theme Sector Beacons */}
        {sectors.map((s) => {
          const rad = (s.angleDeg * Math.PI) / 180
          const bx = Math.cos(rad) * BEACON_R
          const by = Math.sin(rad) * BEACON_R
          const selected = activeSector === s.key
          const dimmed = Boolean(activeSector && !selected)
          const SectorIcon = s.style.icon
          return (
            <div
              key={s.key}
              className="sector-beacon z-20"
              style={{
                transform: `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px) translate(-50%, -50%)`,
                opacity: dimmed ? 0.4 : 1,
              }}
            >
              <button
                type="button"
                data-selected={selected || undefined}
                onClick={() => onToggleSector(selected ? null : s.key)}
                style={{ "--sector-hex": s.hex } as React.CSSProperties}
                className="sector-beacon-btn"
                title={`Filter theme: ${s.label} (${s.count} books · ${s.weight.toFixed(1)}×)`}
              >
                <span className="sector-beacon-socket flex items-center justify-center">
                  {s.emblemSrc ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={s.emblemSrc}
                      alt={s.label}
                      draggable={false}
                      className="size-full rounded-full object-contain"
                    />
                  ) : (
                    <SectorIcon
                      className="size-5"
                      style={{ color: s.hex, filter: `drop-shadow(0 0 8px ${s.hex})` }}
                    />
                  )}
                  <span
                    className="absolute -right-1 -bottom-1 flex min-w-5 items-center justify-center rounded-full border border-slate-700/90 bg-[#080c15] px-1 font-mono text-[9px] font-semibold text-slate-200"
                    style={selected ? { borderColor: s.hex, color: s.hex } : undefined}
                  >
                    {s.count}
                  </span>
                </span>
                <span className="flex flex-col items-center leading-tight whitespace-nowrap">
                  <span className="font-mono text-[8px] tracking-[0.16em] text-slate-400">
                    {s.code} · {s.weight.toFixed(1)}×
                  </span>
                  <span
                    className="font-display text-[10.5px] font-semibold tracking-wider uppercase"
                    style={{ color: selected ? s.hex : "#dde5f2" }}
                  >
                    {s.label}
                  </span>
                </span>
              </button>
            </div>
          )
        })}

        {/* Hand-Pinned Archival Evidence Plates */}
        {stars.map((s) => {
          const isSelected = dossierOpen && selectedBookId === s.book.id
          const isHovered = hovered?.book.id === s.book.id
          const inSector =
            !activeSector ||
            s.book.matched_tags.includes(activeSector) ||
            (s.book.tags ?? []).includes(activeSector)
          const isConnected = connectedIds.has(s.book.id)
          const dimmed =
            !inSector || (Boolean(focusBookId) && !isConnected && !isSelected && !isHovered)
          const showLabel =
            isSelected ||
            isHovered ||
            isConnected ||
            (inSector && (Boolean(activeSector) || zoom >= 1.15 || sectorLeadIds.has(s.book.id)))
          const isBoosted = s.book.user_signal === "liked"
          const isRead = s.book.reading_status === "read"
          const tiltDeg = ((hash01(`tilt:${s.book.id}`) - 0.5) * 5.2).toFixed(2)

          return (
            <div
              key={s.book.id}
              className="star-node-wrap"
              style={{
                transform: `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%)`,
                opacity: dimmed ? 0.22 : 1,
                zIndex: isSelected || isHovered ? 34 : isConnected ? 24 : 15,
              }}
            >
              <button
                type="button"
                data-active={isSelected || undefined}
                aria-label={`${s.book.title} by ${s.book.author}, ${describePrediction(s.book.prediction)}`}
                onClick={(e) => {
                  e.stopPropagation()
                  setHovered(null)
                  onHoverBook?.(null)
                  onSelectBook(s.book.id)
                }}
                onPointerEnter={(e) => {
                  setHovered({ book: s.book, clientX: e.clientX, clientY: e.clientY })
                  onHoverBook?.(s.book)
                }}
                onPointerMove={(e) =>
                  setHovered({ book: s.book, clientX: e.clientX, clientY: e.clientY })
                }
                onPointerLeave={() => {
                  setHovered(null)
                  onHoverBook?.(null)
                }}
                className="evidence-pin-card"
                style={
                  {
                    "--pin-tilt": `${tiltDeg}deg`,
                    "--pin-hex": s.color,
                  } as React.CSSProperties
                }
              >
                <span aria-hidden="true" className="evidence-thumbtack" />
                {s.isImminent && <span aria-hidden="true" className="star-imminent-ring" />}
                {boostWave && boostWave.bookId === s.book.id && (
                  <span key={boostWave.seq} aria-hidden="true" className="star-boost-shockwave" />
                )}
                {isBoosted && (
                  <span aria-hidden="true" className="wax-seal-corner">
                    ✦
                  </span>
                )}
                <span className="neuro-socket relative block h-[52px] w-[36px] overflow-hidden rounded-[1px]">
                  {s.book.cover_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={s.book.cover_url} alt="" draggable={false} className="h-full w-full object-cover" />
                  ) : (
                    <SpriteAnimation
                      src={spritePath("tba-chained-folio.webp")}
                      alt="Chained folio cover pending"
                      frames={8}
                      durationMs={1800}
                      mode="loop"
                      className="h-full w-full"
                    />
                  )}
                  {s.hasHonor && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0.5 right-0.5 size-2 rounded-full bg-[#d8a75c] shadow-[0_0_6px_#cf7b34]"
                    />
                  )}
                  {isRead && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 bg-[#121912]/90 py-[1px] text-center font-mono text-[7px] text-[#8db486]"
                    >
                      READ
                    </span>
                  )}
                </span>
              </button>

              {showLabel && (
                <div className="pointer-events-none absolute top-full left-1/2 mt-1.5 -translate-x-1/2 text-center whitespace-nowrap">
                  <div className="max-w-[152px] truncate rounded border border-[#c49e6c]/22 bg-[#0e100f]/94 px-1.5 py-0.5 font-display text-[11.5px] font-semibold text-[#f1e7d6]">
                    {s.book.title}
                  </div>
                  <div className="font-mono text-[8.5px] tracking-wider text-[#9e9381]">
                    {terseCountdown(s.book.days_until_release)} · {formatPrediction(s.book.prediction)}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Bottom-Left Zoom Controls */}
      <div className="pointer-events-auto fixed bottom-20 left-4 z-30 flex flex-col gap-1.5 sm:bottom-5">
        <div className="bridge-cluster flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z * 1.18).toFixed(3))))}
            aria-label="Zoom in"
            className="flex size-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800/80 hover:text-cyan-300"
          >
            <PlusIcon className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z * 0.85).toFixed(3))))}
            aria-label="Zoom out"
            className="flex size-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800/80 hover:text-cyan-300"
          >
            <MinusIcon className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={resetCamera}
            aria-label="Reset galaxy view"
            className="flex size-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800/80 hover:text-amber-300"
          >
            <RotateCcwIcon className="size-3.5" />
          </button>
        </div>

        {activeSectorObj && (
          <button
            type="button"
            onClick={() => onToggleSector(null)}
            className="inline-flex items-center gap-1.5 rounded border border-cyan-400/40 bg-[#080d18]/90 px-2.5 py-1 font-mono text-[10px] tracking-wider text-cyan-300 uppercase"
          >
            <CrosshairIcon className="size-3" />
            {activeSectorObj.label} ×
          </button>
        )}
      </div>

      {/* Hover Archival Preview Slip (suppressed while Scrying Loupe is active) */}
      {!scryingActive && hovered && hoverCardPos && (
        <div
          className="holo-hover-card p-3"
          style={{ left: hoverCardPos.left, top: hoverCardPos.top }}
        >
          <div className="flex items-start gap-3">
            <div className="neuro-socket relative h-[84px] w-[58px] shrink-0 overflow-hidden rounded-[2px]">
              {hovered.book.cover_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={hovered.book.cover_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <SpriteAnimation
                  src={spritePath("tba-chained-folio.webp")}
                  alt="Chained antique folio cover pending"
                  frames={8}
                  durationMs={1800}
                  mode="loop"
                  className="h-full w-full"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5 font-mono text-[9.5px] tracking-wider uppercase">
                <span style={{ color: primaryThemeForBook(hovered.book, themes).hex }}>
                  {primaryThemeForBook(hovered.book, themes).label}
                </span>
                <span className="rounded border border-[#c49e6c]/35 bg-[#cf7b34]/15 px-1.5 py-0.5 font-semibold text-[#e4b672]">
                  {formatPrediction(hovered.book.prediction)}
                </span>
              </div>
              <div className="font-display mt-1 line-clamp-2 text-base leading-snug font-semibold text-[#f3e8d6]">
                {hovered.book.title}
              </div>
              <div className="mt-0.5 truncate text-xs text-[#9e9381]">{hovered.book.author}</div>
              <div className="mt-2 flex items-center justify-between border-t border-[#c49e6c]/20 pt-1.5 font-mono text-[10px] text-[#cf7b34]">
                <span>
                  {formatRelativeDate(hovered.book.days_until_release, hovered.book.release_date)}
                </span>
                <span className="text-[#9e9381]">OPEN →</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
