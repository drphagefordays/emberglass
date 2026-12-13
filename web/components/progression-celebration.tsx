"use client"

import * as React from "react"
import {
  CheckCircle2Icon,
  CompassIcon,
  CrownIcon,
  FlameIcon,
  LockIcon,
  PlayIcon,
  SparklesIcon,
  TrophyIcon,
  XIcon,
} from "lucide-react"
import {
  type ArchivistRank,
  type EmberglassAnimationKind,
  type ProgressionCelebrationEvent,
  type ProgressionSummary,
} from "@/lib/progression"
import { patchSrcById } from "@/lib/assets"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"

export interface SanctumCelebrationPayload {
  id: number
  title: string
  subtitle: string
  badgeLabel: string
  accentHex: string
  animation: EmberglassAnimationKind
  points: number
  pointDelta?: number
}

export function eventToSanctumCelebration(
  ev: ProgressionCelebrationEvent,
  seq: number
): SanctumCelebrationPayload | null {
  if (ev.rankUp) {
    return {
      id: seq,
      title: ev.rankUp.title,
      subtitle: ev.rankUp.motto,
      badgeLabel: `Rank ${ev.rankUp.index + 1} Attained · ${ev.rankUp.animationLabel}`,
      accentHex: ev.rankUp.accentHex,
      animation: ev.rankUp.animation === "none" ? "hearth-burst" : ev.rankUp.animation,
      points: ev.totalPoints,
      pointDelta: ev.pointDelta,
    }
  }
  if (ev.milestoneBanner) {
    return {
      id: seq,
      title: ev.milestoneBanner.title,
      subtitle: ev.milestoneBanner.subtitle,
      badgeLabel: "Sanctum Commendation",
      accentHex: "#cfa15a",
      animation: ev.milestoneBanner.animation,
      points: ev.totalPoints,
      pointDelta: ev.pointDelta,
    }
  }
  if (ev.hundredStepCrossed) {
    return {
      id: seq,
      title: `${ev.hundredStepCrossed.toLocaleString()} Ember Renown Milestone`,
      subtitle: "Your candlelit archive burns brighter across the sanctum.",
      badgeLabel: "Threshold Reached",
      accentHex: "#d8863c",
      animation: "hearth-burst",
      points: ev.totalPoints,
      pointDelta: ev.pointDelta,
    }
  }
  return null
}

const LANTERN_MOTES = [
  { left: "16%", top: "24%", delay: "0ms", size: 8 },
  { left: "26%", top: "16%", delay: "120ms", size: 6 },
  { left: "38%", top: "28%", delay: "220ms", size: 9 },
  { left: "62%", top: "26%", delay: "160ms", size: 8 },
  { left: "73%", top: "17%", delay: "90ms", size: 7 },
  { left: "84%", top: "25%", delay: "260ms", size: 6 },
  { left: "48%", top: "14%", delay: "180ms", size: 10 },
  { left: "54%", top: "32%", delay: "300ms", size: 7 },
]

export function SanctumCelebrationOverlay({
  celebration,
  onDismiss,
  onOpenStandingDrawer,
}: {
  celebration: SanctumCelebrationPayload | null
  onDismiss: () => void
  onOpenStandingDrawer: () => void
}) {
  const reducedMotion = usePrefersReducedMotion()

  React.useEffect(() => {
    if (!celebration) return
    const timer = window.setTimeout(onDismiss, 4500)
    return () => window.clearTimeout(timer)
  }, [celebration, onDismiss])

  if (!celebration) return null
  const anim = celebration.animation

  return (
    <div
      key={celebration.id}
      className="pointer-events-none fixed inset-0 z-95 flex items-start justify-center overflow-hidden pt-20"
      aria-live="polite"
      role="status"
    >
      {/* Full-viewport Gothic Candlelit Celebration Stage */}
      {!reducedMotion && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
          {(anim === "hearth-burst" || anim === "dragonfire-stir" || anim === "grand-illumination") && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span
                className="eg-vortex-ring eg-vortex-ring-1"
                style={{ borderColor: celebration.accentHex }}
              />
              <span
                className="eg-vortex-ring eg-vortex-ring-2"
                style={{ borderColor: anim === "dragonfire-stir" ? "#b83240" : "#f0c784" }}
              />
            </div>
          )}

          {anim === "wax-seal-press" && (
            <div className="absolute top-28 left-1/2 -translate-x-1/2">
              <div
                className="eg-wax-stamp flex size-24 items-center justify-center rounded-full border-2 border-[#f0c784]/80 bg-gradient-to-br from-[#8c1d28] via-[#5e1119] to-[#34090e] shadow-[0_0_45px_rgba(184,50,64,0.65)]"
              >
                <CrownIcon className="size-9 text-[#f6d08a]" />
              </div>
            </div>
          )}

          {(anim === "alchemical-vortex" || anim === "astrolabe-alignment" || anim === "grand-illumination") && (
            <svg
              viewBox="0 0 420 420"
              className="eg-astrolabe-spin absolute top-8 left-1/2 size-[min(78vw,400px)] -translate-x-1/2 opacity-80"
            >
              <circle
                cx="210"
                cy="210"
                r="175"
                fill="none"
                stroke={celebration.accentHex}
                strokeWidth="1.5"
                strokeDasharray="10 8"
              />
              <circle
                cx="210"
                cy="210"
                r="132"
                fill="none"
                stroke="#f0c784"
                strokeOpacity="0.65"
                strokeWidth="1.2"
              />
              <circle
                cx="210"
                cy="210"
                r="88"
                fill="none"
                stroke={celebration.accentHex}
                strokeOpacity="0.55"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
              <polygon
                points="210,35 232,188 385,210 232,232 210,385 188,232 35,210 188,188"
                fill="none"
                stroke="#f6d08a"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
            </svg>
          )}

          {(anim === "lantern-bloom" || anim === "grand-illumination" || anim === "hearth-burst") && (
            <div className="absolute inset-0">
              {LANTERN_MOTES.map((m, idx) => (
                <span
                  key={idx}
                  className="eg-lantern-mote absolute rounded-full"
                  style={{
                    left: m.left,
                    top: m.top,
                    width: m.size,
                    height: m.size,
                    animationDelay: m.delay,
                    background: `radial-gradient(circle, #fff3d1 0%, ${celebration.accentHex} 55%, transparent 100%)`,
                    boxShadow: `0 0 18px 4px ${celebration.accentHex}88`,
                  }}
                />
              ))}
            </div>
          )}

          {(anim === "dragonfire-stir" || anim === "grand-illumination") && (
            <div
              className="eg-hearth-flare absolute top-20 left-1/2 size-72 -translate-x-1/2 rounded-full"
              style={{
                background: `radial-gradient(circle, ${celebration.accentHex}55 0%, rgba(140,29,40,0.28) 42%, transparent 74%)`,
              }}
            />
          )}
        </div>
      )}

      {/* Gothic Illuminated Rank Promotion Banner */}
      <div
        className="eg-rank-banner pointer-events-auto relative mx-4 flex w-full max-w-md items-center gap-3.5 rounded-lg border bg-[#130e0f]/97 px-4 py-3.5 shadow-[0_26px_70px_rgba(0,0,0,0.85)] backdrop-blur-md"
        style={{
          borderColor: `${celebration.accentHex}88`,
          boxShadow: `0 0 38px -8px ${celebration.accentHex}55, 0 26px 64px rgba(0,0,0,0.85)`,
        }}
      >
        <div
          className="flex size-11 shrink-0 items-center justify-center rounded-full border"
          style={{
            borderColor: `${celebration.accentHex}80`,
            background: `radial-gradient(circle, ${celebration.accentHex}2e, rgba(16,12,13,0.94))`,
            color: celebration.accentHex,
          }}
        >
          <FlameIcon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="font-mono text-[9.5px] font-semibold tracking-[0.16em] uppercase"
            style={{ color: celebration.accentHex }}
          >
            {celebration.badgeLabel}
          </div>
          <div className="font-display mt-0.5 truncate text-lg font-semibold text-[#f8ecd6]">
            {celebration.title}
          </div>
          <p className="mt-0.5 line-clamp-2 text-xs text-[#cfc3b0]">{celebration.subtitle}</p>
          <div className="mt-2 flex items-center gap-2.5">
            <span className="rounded-full border border-[#cfa15a]/45 bg-[#231810] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#f3d49c]">
              {celebration.points.toLocaleString()} ER
              {celebration.pointDelta && celebration.pointDelta > 0 ? ` (+${celebration.pointDelta})` : ""}
            </span>
            <button
              type="button"
              onClick={() => {
                onDismiss()
                onOpenStandingDrawer()
              }}
              className="cursor-pointer font-mono text-[10px] text-[#f0c784] hover:underline"
            >
              Inspect Standing →
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss promotion banner"
          className="shrink-0 cursor-pointer self-start rounded p-1 text-[#9b907f] hover:bg-white/10 hover:text-[#f8ecd6]"
        >
          <XIcon className="size-3.5" />
        </button>
      </div>
    </div>
  )
}

export function SanctumStandingDrawer({
  open,
  onOpenChange,
  summary,
  profileName,
  onPreviewRank,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  summary: ProgressionSummary
  profileName: string
  onPreviewRank: (rank: ArchivistRank) => void
}) {
  React.useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, onOpenChange])

  if (!open) return null

  const ringRadius = 32
  const ringCirc = 2 * Math.PI * ringRadius
  const dashOffset = ringCirc * (1 - summary.progressPct / 100)
  const displayName = profileName.trim() || "Archivist"

  return (
    <div className="fixed inset-0 z-80 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={() => onOpenChange(false)}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Archivist Standing and Ember Renown"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#cfa15a]/35 bg-[#0e0b0c] text-[#f5ebd8] shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[#b69872]/20 px-6 py-5">
          <div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-[#cfa15a] uppercase">
              <CrownIcon className="size-3.5" />
              <span>Illuminated Standing · {displayName}</span>
            </div>
            <h2 className="font-display mt-1 text-2xl font-semibold text-[#f8ecd6]">
              Archivist Rank &amp; Renown
            </h2>
            <p className="mt-0.5 text-xs text-[#9b907f]">
              Earned naturally from rating, inscribing authors, writing marginalia, and crafting Crucible brews. Synced
              inside your encrypted Cloudflare vault.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close standing ledger"
            className="cursor-pointer rounded border border-[#b69872]/25 px-2.5 py-1 font-mono text-[10px] text-[#cfc3b0] uppercase hover:border-[#cfa15a] hover:text-white"
          >
            Done
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Active Rank Hero Card */}
          <div
            className="relative overflow-hidden rounded-lg border p-4"
            style={{
              borderColor: `${summary.rank.accentHex}55`,
              background: `linear-gradient(135deg, ${summary.rank.accentHex}1c, rgba(14,11,12,0.96) 64%)`,
            }}
          >
            <div className="flex items-center gap-4">
              <div className="relative flex size-20 shrink-0 items-center justify-center">
                <svg viewBox="0 0 80 80" className="size-20 -rotate-90">
                  <circle cx="40" cy="40" r={ringRadius} fill="none" stroke="rgba(182,152,114,0.2)" strokeWidth="5" />
                  <circle
                    cx="40"
                    cy="40"
                    r={ringRadius}
                    fill="none"
                    stroke={summary.rank.accentHex}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-[9px] text-[#9b907f] uppercase">Rank</span>
                  <span className="font-display text-xl font-bold text-[#f8ecd6]">{summary.rank.index + 1}</span>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="font-mono text-[10px] font-semibold tracking-wider uppercase"
                  style={{ color: summary.rank.accentHex }}
                >
                  {summary.points.toLocaleString()} Ember Renown (ER)
                </div>
                <div className="font-display mt-0.5 text-xl font-semibold text-[#f8ecd6]">{summary.rank.title}</div>
                <p className="mt-0.5 text-xs text-[#cfc3b0]">{summary.rank.motto}</p>
                <p className="mt-2 font-mono text-[10.5px] text-[#9b907f]">
                  <span className="font-semibold text-[#f0c784]">{summary.pointsToNextRank.toLocaleString()} ER</span>{" "}
                  to <span className="text-[#f8ecd6]">{summary.nextRank.title}</span> ({summary.progressPct}%)
                </p>
              </div>
            </div>
          </div>

          {/* Gentle Next Ways to Earn */}
          {summary.nextActions.length > 0 && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-[#cfa15a] uppercase">
                <CompassIcon className="size-3.5" />
                <span>Next Ways to Earn Renown</span>
              </h3>
              <ul className="space-y-1.5">
                {summary.nextActions.map((act, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded border border-[#b69872]/20 bg-[#151112] px-3 py-2 text-xs"
                  >
                    <span className="text-[#e6dccb]">{act.label}</span>
                    <span className="shrink-0 font-mono text-[10px] font-semibold text-[#f0c784]">{act.reward}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Itemized Renown Ledger */}
          <section className="space-y-2">
            <h3 className="font-mono text-[10px] tracking-[0.16em] text-[#9b907f] uppercase">
              Renown Ledger Breakdown
            </h3>
            <div className="divide-y divide-[#b69872]/14 rounded border border-[#b69872]/22 bg-[#120e0f]">
              {summary.breakdown.map((row) => (
                <div key={row.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#f3e8d6]">
                      <span>{row.label}</span>
                      <span className="rounded bg-[#221a16] px-1.5 py-0.5 font-mono text-[9.5px] text-[#cfc3b0]">
                        {row.count}
                      </span>
                    </div>
                    <div className="truncate text-[10.5px] text-[#9b907f]">{row.hint}</div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[#f0c784]">
                    +{row.points.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Progressive & Endless Wax Crests & Sanctum Accolades */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-[#9b907f] uppercase">
              <SparklesIcon className="size-3.5 text-[#cfa15a]" />
              <span>
                Wax Crests &amp; Accolades ({summary.crests.filter((c) => c.unlocked).length}/{summary.crests.length})
              </span>
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {summary.crests.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center gap-3 rounded border p-2.5 ${
                    c.unlocked
                      ? "border-[#cfa15a]/45 bg-[#1a1310]"
                      : "border-[#b69872]/15 bg-[#110d0e] opacity-55"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={patchSrcById(c.patchId)}
                    alt={c.label}
                    className={`size-10 shrink-0 rounded-full border border-[#cfa15a]/30 object-cover ${
                      c.unlocked ? "" : "grayscale"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f8ecd6]">
                      <span className="truncate">{c.label}</span>
                      {c.unlocked && <CheckCircle2Icon className="size-3.5 shrink-0 text-[#6ec482]" />}
                      {c.tier === "endless" && (
                        <span className="shrink-0 rounded bg-[#cfa15a]/20 px-1 py-0.5 font-mono text-[8.5px] text-[#f6d08a] uppercase">
                          Endless
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#9b907f]">{c.criteria}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] font-semibold text-[#f0c784]">
                    +{c.bonusPoints} ER
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 12 Named Archivist Ranks + Boundless Sovereign Ascension Ladder */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-[#9b907f] uppercase">
                <TrophyIcon className="size-3.5 text-[#cfa15a]" />
                <span>Illuminated Order of Archivists</span>
              </h3>
              <span className="font-mono text-[9.5px] text-[#f0c784]/85">Expands infinitely</span>
            </div>
            <div className="space-y-1.5">
              {summary.ladder.map((r) => {
                const earned = summary.points >= r.minPoints
                const current = summary.rank.index === r.index
                return (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between gap-3 rounded border px-3 py-2 ${
                      current
                        ? "border-[#d8863c]/70 bg-[#241711]"
                        : earned
                          ? "border-[#b69872]/25 bg-[#151112]"
                          : "border-[#b69872]/12 bg-transparent opacity-55"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#f5ebd8]">
                        <span
                          className="inline-block size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: earned ? r.accentHex : "#5c5347" }}
                        />
                        <span className="truncate">
                          {r.index + 1}. {r.title}
                        </span>
                        {r.ascensionLevel > 0 && (
                          <span className="shrink-0 rounded bg-[#cfa15a]/25 px-1.5 py-0.5 font-mono text-[8.5px] text-[#f6d08a] uppercase">
                            Ascension
                          </span>
                        )}
                        {current && (
                          <span className="shrink-0 rounded bg-[#d8863c]/25 px-1.5 py-0.5 font-mono text-[9px] text-[#f6d08a] uppercase">
                            Current
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#9b907f]">
                        {r.minPoints.toLocaleString()} ER · {r.animationLabel}
                      </div>
                    </div>
                    {earned && r.animation !== "none" ? (
                      <button
                        type="button"
                        onClick={() => onPreviewRank(r)}
                        title={`Replay ${r.animationLabel}`}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/35 px-2 py-1 font-mono text-[9.5px] text-[#e8d9be] hover:border-[#f0c784] hover:text-white"
                      >
                        <PlayIcon className="size-2.5" />
                        <span>Replay</span>
                      </button>
                    ) : !earned ? (
                      <LockIcon className="size-3.5 shrink-0 text-[#6e6457]" />
                    ) : null}
                  </div>
                )
              })}
            </div>
            <p className="font-mono text-[10px] text-[#8c8172]">
              Beyond Rank 12, Sovereign of the Emberglass II, III, IV… continue expanding indefinitely with fresh
              Sanctum Illuminations and endless 25-tome &amp; 15-note streaks.
            </p>
          </section>
        </div>
      </aside>
    </div>
  )
}
