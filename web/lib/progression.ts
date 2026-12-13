/*
 * Emberglass — Ember Renown (ER) & Illuminated Order of Archivists Rank System.
 *
 * Points and ranks are computed deterministically from the reader's live
 * sanctum state (inscribed authors, rated volumes, written marginalia/notes,
 * reading milestones, Taste Quiz duels, pinned Crucible brews, house/subgenre
 * breadth, and the 6 Ex Libris Wax Crests), while a compact, CRDT-mergeable
 * `ProgressionRecord` is persisted inside `localStorage`, local `.json` memory
 * files, and the E2E-encrypted Cloudflare Workers sync vault
 * (`MemoryFileEnvelope.progression`).
 *
 * Never mutates or distorts the Bayesian recommendation model (`lib/model/`).
 */
import type { Author, BookRecord, TasteData } from "./types"
import type { FollowState } from "./follows"
import type { SavedCrucibleBrew } from "./local-memory"
import { AUTHOR_GOAL_MIN } from "./expansion"

export type EmberglassAnimationKind =
  | "none"
  | "hearth-burst"
  | "wax-seal-press"
  | "alchemical-vortex"
  | "lantern-bloom"
  | "dragonfire-stir"
  | "astrolabe-alignment"
  | "grand-illumination"

export interface ArchivistRank {
  index: number
  id: string
  title: string
  shortTitle: string
  minPoints: number
  motto: string
  accentHex: string
  animation: EmberglassAnimationKind
  animationLabel: string
}

export const ARCHIVIST_RANKS: readonly ArchivistRank[] = [
  {
    index: 0,
    id: "candlelight-novice",
    title: "Candlelight Novice",
    shortTitle: "Novice",
    minPoints: 0,
    motto: "First taper lit beneath the iron-bound arches.",
    accentHex: "#b69872",
    animation: "none",
    animationLabel: "First Candle Lit",
  },
  {
    index: 1,
    id: "lantern-keeper",
    title: "Lantern Keeper",
    shortTitle: "Lantern",
    minPoints: 150,
    motto: "Tending the warm amber watch over newly inscribed voices.",
    accentHex: "#d8863c",
    animation: "hearth-burst",
    animationLabel: "Hearth Ember Burst",
  },
  {
    index: 2,
    id: "marginalia-scribe",
    title: "Ink & Marginalia Scribe",
    shortTitle: "Scribe",
    minPoints: 350,
    motto: "Pressing crimson wax seals and annotations into the ledger.",
    accentHex: "#cfa15a",
    animation: "wax-seal-press",
    animationLabel: "Crimson Wax Seal Stamp",
  },
  {
    index: 3,
    id: "crucible-apprentice",
    title: "Crucible Apprentice",
    shortTitle: "Apprentice",
    minPoints: 650,
    motto: "Distilling moods, folklore, and mysteries in the brass vessel.",
    accentHex: "#c96f86",
    animation: "alchemical-vortex",
    animationLabel: "Alchemical Crucible Vortex",
  },
  {
    index: 4,
    id: "keeper-of-alcoves",
    title: "Keeper of the Alcoves",
    shortTitle: "Keeper",
    minPoints: 1100,
    motto: "Navigating dark halls and sunlit houses by lanternlight.",
    accentHex: "#6ec482",
    animation: "lantern-bloom",
    animationLabel: "Firefly Lantern Bloom",
  },
  {
    index: 5,
    id: "lore-master-of-embers",
    title: "Lore-Master of Embers",
    shortTitle: "Lore-Master",
    minPoints: 1750,
    motto: "Even the brooding library wyrm stirs at your footstep.",
    accentHex: "#e05a47",
    animation: "dragonfire-stir",
    animationLabel: "Wyrm Awakening & Dragonfire",
  },
  {
    index: 6,
    id: "arch-curator",
    title: "Arch-Curator of the Sanctum",
    shortTitle: "Arch-Curator",
    minPoints: 2600,
    motto: "Aligning the brass astrolabe across every speculative house.",
    accentHex: "#e8b86c",
    animation: "astrolabe-alignment",
    animationLabel: "Brass Astrolabe Alignment",
  },
  {
    index: 7,
    id: "sovereign-of-emberglass",
    title: "Sovereign of the Emberglass",
    shortTitle: "Sovereign",
    minPoints: 3800,
    motto: "Master curator of the candlelit fantasy & mystery sanctum.",
    accentHex: "#f6d08a",
    animation: "grand-illumination",
    animationLabel: "Grand Sanctum Illumination",
  },
] as const

export interface ProgressionBreakdownItem {
  id: string
  label: string
  count: number
  points: number
  hint: string
}

export interface CrestCommendation {
  id: string
  patchId: string
  label: string
  criteria: string
  bonusPoints: number
  unlocked: boolean
}

export interface ProgressionSummary {
  points: number
  rank: ArchivistRank
  nextRank: ArchivistRank | null
  pointsIntoRank: number
  pointsToNextRank: number
  progressPct: number
  breakdown: ProgressionBreakdownItem[]
  crests: CrestCommendation[]
  milestonesReached: string[]
  nextActions: { label: string; reward: string }[]
}

/**
 * Persisted progression snapshot saved inside `localStorage`, local `.json`
 * memory files, and the E2E-encrypted Cloudflare Workers sync vault.
 */
export interface ProgressionRecord {
  points: number
  rank_index: number
  rank_id: string
  rank_title: string
  highest_rank_celebrated: number
  highest_points_celebrated: number
  celebrated_milestones: string[]
  updated_at: string
}

export interface ProgressionCelebrationEvent {
  pointDelta: number
  totalPoints: number
  rankUp: ArchivistRank | null
  newCrests: CrestCommendation[]
  milestoneBanner: { id: string; title: string; subtitle: string; animation: EmberglassAnimationKind } | null
  hundredStepCrossed: number | null
  stirWyrm: boolean
}

const CALIBRATION_ACTIONS = new Set([
  "matchup",
  "pair",
  "calibrate-must",
  "calibrate-maybe",
  "calibrate-pass",
  "triage",
])

/**
 * Deterministic computation of Emberglass Ember Renown (ER), Archivist Rank,
 * Ex Libris Wax Crest unlocks, and breakdown from live profile state.
 */
export function computeEmberglassProgression(input: {
  authors: readonly Author[]
  books: readonly BookRecord[]
  taste: TasteData
  follows?: FollowState | null
  marginalia?: Record<string, string>
  customBrews?: readonly SavedCrucibleBrew[]
}): ProgressionSummary {
  const activeAuthors = input.authors.filter((a) => a.tier !== "muted")
  const authorCount = activeAuthors.length
  const authorPoints =
    Math.min(authorCount, 25) * 15 + Math.max(0, authorCount - 25) * 10
  const rosterGoalMet = authorCount >= AUTHOR_GOAL_MIN
  const rosterGoalPoints = rosterGoalMet ? 75 : 0

  const ratedBooks = input.books.filter((b) => (b.rating ?? 0) > 0)
  const ratedPoints = ratedBooks.length * 30

  // Combine marginalia map and any inline book.user_note without double-counting the same book
  const noteLengthsByBook = new Map<string, number>()
  for (const b of input.books) {
    const len = (b.user_note ?? "").trim().length
    if (len > 0) noteLengthsByBook.set(b.id, len)
  }
  for (const [bookId, text] of Object.entries(input.marginalia ?? {})) {
    const len = (text ?? "").trim().length
    if (len > (noteLengthsByBook.get(bookId) ?? 0)) {
      noteLengthsByBook.set(bookId, len)
    }
  }

  let anyNoteCount = 0
  let reviewCount = 0
  let deepReviewCount = 0
  for (const len of noteLengthsByBook.values()) {
    if (len > 0) anyNoteCount++
    if (len >= 12) {
      reviewCount++
      if (len >= 120) deepReviewCount++
    }
  }
  const reviewPoints = reviewCount * 35 + deepReviewCount * 15

  const readBooks = input.books.filter((b) => b.reading_status === "read")
  const readingBooks = input.books.filter((b) => b.reading_status === "reading")
  const sealedBooks = input.books.filter((b) => b.user_signal === "liked")
  const savedBooks = input.books.filter(
    (b) => b.reading_status === "want" || (b.user_signal === "liked" && b.reading_status !== "read")
  )
  const readingPoints = readBooks.length * 40 + readingBooks.length * 10 + savedBooks.length * 5

  const duelCount = (input.taste.feedback_history ?? []).filter((f) =>
    CALIBRATION_ACTIONS.has(f.action)
  ).length
  const duelPoints = Math.min(duelCount, 30) * 15 + Math.max(0, duelCount - 30) * 5

  const brewCount = (input.customBrews ?? []).length
  const brewPoints = Math.min(brewCount, 12) * 25

  const knownTags = new Set(Object.keys(input.taste.tag_weights ?? {}))
  const exploredHouses = new Set<string>()
  for (const b of input.books) {
    if ((b.rating ?? 0) > 0 || b.reading_status === "read") {
      for (const t of b.tags ?? []) {
        if (knownTags.size === 0 || knownTags.has(t)) exploredHouses.add(t)
      }
    }
  }
  const housePoints = exploredHouses.size * 25

  const followedCount = Object.keys(input.follows?.authors ?? {}).length

  // Exact 6 Ex Libris Wax Crests from ArchiveLedger (+50 ER each)
  const crests: CrestCommendation[] = [
    {
      id: "crest-patch-1",
      patchId: "patch-1",
      label: "Blood Wyrm Seal",
      criteria: "Save your first book to your reading list",
      bonusPoints: 50,
      unlocked: sealedBooks.length >= 1,
    },
    {
      id: "crest-patch-2",
      patchId: "patch-2",
      label: "Cinder Drake",
      criteria: "Rate any book 1–5 stars",
      bonusPoints: 50,
      unlocked: ratedBooks.length >= 1,
    },
    {
      id: "crest-patch-3",
      patchId: "patch-3",
      label: "The Iron Key",
      criteria: "Complete a pick in the Taste Quiz",
      bonusPoints: 50,
      unlocked: duelCount >= 1,
    },
    {
      id: "crest-patch-4",
      patchId: "patch-4",
      label: "Death's-Head Moth",
      criteria: "Write personal reading notes on a book",
      bonusPoints: 50,
      unlocked: anyNoteCount >= 1,
    },
    {
      id: "crest-patch-5",
      patchId: "patch-5",
      label: "Arcane Loupe",
      criteria: "Follow at least 3 authors",
      bonusPoints: 50,
      unlocked: followedCount >= 3,
    },
    {
      id: "crest-patch-6",
      patchId: "patch-6",
      label: "Ember Astrolabe",
      criteria: "Mark 2 books as Read",
      bonusPoints: 50,
      unlocked: readBooks.length >= 2,
    },
  ]

  const crestPoints = crests.reduce((sum, c) => sum + (c.unlocked ? c.bonusPoints : 0), 0)

  const breakdown: ProgressionBreakdownItem[] = [
    {
      id: "authors",
      label: "Authors Inscribed",
      count: authorCount,
      points: authorPoints + rosterGoalPoints,
      hint: rosterGoalMet
        ? "+15 ER (first 25), +10 ER beyond · +75 ER 20-author bonus earned"
        : `+15 ER per author · +75 ER bonus at ${AUTHOR_GOAL_MIN} authors`,
    },
    {
      id: "ratings",
      label: "Volumes Rated",
      count: ratedBooks.length,
      points: ratedPoints,
      hint: "+30 ER per rated volume",
    },
    {
      id: "marginalia",
      label: "Marginalia & Reviews",
      count: reviewCount,
      points: reviewPoints,
      hint: "+35 ER per note (12+ chars) · +15 ER depth bonus at 120+ chars",
    },
    {
      id: "reading",
      label: "Reading & Wax Seals",
      count: readBooks.length,
      points: readingPoints,
      hint: "+40 ER Read · +10 ER Reading · +5 ER Saved/Sealed",
    },
    {
      id: "duels",
      label: "Taste Quiz Duels",
      count: duelCount,
      points: duelPoints,
      hint: "+15 ER per duel (first 30), +5 ER after",
    },
    {
      id: "brews",
      label: "Crucible Brews Pinned",
      count: brewCount,
      points: brewPoints,
      hint: "+25 ER per custom Crucible mix (up to 12)",
    },
    {
      id: "houses",
      label: "Subgenre Houses Explored",
      count: exploredHouses.size,
      points: housePoints,
      hint: "+25 ER per distinct subgenre rated or finished",
    },
    {
      id: "crests",
      label: "Ex Libris Wax Crests",
      count: crests.filter((c) => c.unlocked).length,
      points: crestPoints,
      hint: "+50 ER per forged wax crest",
    },
  ]

  const points = breakdown.reduce((sum, row) => sum + row.points, 0)

  let rank = ARCHIVIST_RANKS[0]
  for (const r of ARCHIVIST_RANKS) {
    if (points >= r.minPoints) rank = r
  }
  const nextRank = ARCHIVIST_RANKS[rank.index + 1] ?? null
  const pointsIntoRank = points - rank.minPoints
  const span = nextRank ? Math.max(1, nextRank.minPoints - rank.minPoints) : 1
  const pointsToNextRank = nextRank ? Math.max(0, nextRank.minPoints - points) : 0
  const progressPct = nextRank
    ? Math.max(0, Math.min(100, Math.round((pointsIntoRank / span) * 100)))
    : 100

  const milestonesReached: string[] = []
  if (rosterGoalMet) milestonesReached.push("roster-20")
  for (const c of crests) {
    if (c.unlocked) milestonesReached.push(c.id)
  }

  const nextActions: { label: string; reward: string }[] = []
  if (!rosterGoalMet) {
    nextActions.push({
      label: `Inscribe ${AUTHOR_GOAL_MIN - authorCount} more ${AUTHOR_GOAL_MIN - authorCount === 1 ? "author" : "authors"} to reach the 20+ circle`,
      reward: "+15 ER each & +75 ER bonus",
    })
  }
  if (reviewCount < Math.max(3, ratedBooks.length)) {
    nextActions.push({
      label: "Inscribe marginalia or a review inside any book's reading spread",
      reward: "+35 ER (+15 ER for 120+ chars)",
    })
  }
  nextActions.push({
    label: "Rate a fantasy or mystery volume in your sanctum",
    reward: "+30 ER (+40 ER if marked Read)",
  })
  if (brewCount < 3) {
    nextActions.push({
      label: "Pin a custom mood mix in the Scrying Crucible",
      reward: "+25 ER per brew",
    })
  }

  return {
    points,
    rank,
    nextRank,
    pointsIntoRank,
    pointsToNextRank,
    progressPct,
    breakdown,
    crests,
    milestonesReached,
    nextActions: nextActions.slice(0, 3),
  }
}

export function createBaselineProgressionRecord(summary: ProgressionSummary): ProgressionRecord {
  return {
    points: summary.points,
    rank_index: summary.rank.index,
    rank_id: summary.rank.id,
    rank_title: summary.rank.title,
    highest_rank_celebrated: summary.rank.index,
    highest_points_celebrated: Math.floor(summary.points / 100) * 100,
    celebrated_milestones: [...summary.milestonesReached],
    updated_at: new Date().toISOString(),
  }
}

export function syncProgressionRecord(
  existing: ProgressionRecord | null | undefined,
  summary: ProgressionSummary
): ProgressionRecord {
  if (!existing) return createBaselineProgressionRecord(summary)
  const mergedMilestones = Array.from(
    new Set([...(existing.celebrated_milestones ?? []), ...summary.milestonesReached])
  )
  return {
    points: summary.points,
    rank_index: summary.rank.index,
    rank_id: summary.rank.id,
    rank_title: summary.rank.title,
    highest_rank_celebrated: Math.max(existing.highest_rank_celebrated, summary.rank.index),
    highest_points_celebrated: Math.max(
      existing.highest_points_celebrated,
      Math.floor(summary.points / 100) * 100
    ),
    celebrated_milestones: mergedMilestones,
    updated_at: new Date().toISOString(),
  }
}

/**
 * Pure transition detector: fires each rank promotion, wax crest unlock, and
 * 100-ER threshold at most once per profile (never replaying on reload).
 */
export function detectProgressionEvents(
  prevPoints: number,
  next: ProgressionSummary,
  celebrated: ProgressionRecord
): ProgressionCelebrationEvent | null {
  const pointDelta = next.points - prevPoints
  const rankUp =
    next.rank.index > celebrated.highest_rank_celebrated ? next.rank : null

  const seenMilestones = new Set(celebrated.celebrated_milestones ?? [])
  const newCrests = next.crests.filter((c) => c.unlocked && !seenMilestones.has(c.id))

  let milestoneBanner: ProgressionCelebrationEvent["milestoneBanner"] = null
  if (!rankUp && next.milestonesReached.includes("roster-20") && !seenMilestones.has("roster-20")) {
    milestoneBanner = {
      id: "roster-20",
      title: "Circle Assembled · 20+ Authors",
      subtitle: "Goal minimum reached · +75 ER bonus renown inscribed",
      animation: "hearth-burst",
    }
  } else if (!rankUp && newCrests.length > 0) {
    const first = newCrests[0]
    milestoneBanner = {
      id: first.id,
      title: `Ex Libris Forged · ${first.label}`,
      subtitle: `${first.criteria} (+${first.bonusPoints} ER)`,
      animation: "wax-seal-press",
    }
  }

  const nextHundred = Math.floor(next.points / 100) * 100
  const hundredStepCrossed =
    nextHundred > 0 && nextHundred > celebrated.highest_points_celebrated
      ? nextHundred
      : null

  if (pointDelta <= 0 && !rankUp && !milestoneBanner && !hundredStepCrossed) {
    return null
  }

  return {
    pointDelta: Math.max(0, pointDelta),
    totalPoints: next.points,
    rankUp,
    newCrests,
    milestoneBanner,
    hundredStepCrossed,
    stirWyrm: Boolean(rankUp && rankUp.index >= 4),
  }
}

/**
 * Monotonic CRDT merge for Cloudflare Workers 409 conflict resolution and
 * cross-device profile merges.
 */
export function mergeProgressionRecords(
  local?: ProgressionRecord,
  remote?: ProgressionRecord
): ProgressionRecord | undefined {
  if (!local && !remote) return undefined
  if (!local) return remote
  if (!remote) return local
  const bestPoints = Math.max(local.points, remote.points)
  const bestRankIndex = Math.max(local.rank_index, remote.rank_index)
  const rank = ARCHIVIST_RANKS[Math.min(bestRankIndex, ARCHIVIST_RANKS.length - 1)] ?? ARCHIVIST_RANKS[0]
  return {
    points: bestPoints,
    rank_index: rank.index,
    rank_id: rank.id,
    rank_title: rank.title,
    highest_rank_celebrated: Math.max(local.highest_rank_celebrated, remote.highest_rank_celebrated),
    highest_points_celebrated: Math.max(
      local.highest_points_celebrated,
      remote.highest_points_celebrated
    ),
    celebrated_milestones: Array.from(
      new Set([...(remote.celebrated_milestones ?? []), ...(local.celebrated_milestones ?? [])])
    ),
    updated_at:
      (local.updated_at ?? "") >= (remote.updated_at ?? "") ? local.updated_at : remote.updated_at,
  }
}

export function normalizeProgressionRecord(raw: unknown): ProgressionRecord | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined
  const o = raw as Record<string, unknown>
  const points = typeof o.points === "number" && Number.isFinite(o.points) && o.points >= 0 ? Math.floor(o.points) : 0
  const rankIndexRaw =
    typeof o.rank_index === "number" && Number.isInteger(o.rank_index) && o.rank_index >= 0
      ? Math.min(o.rank_index, ARCHIVIST_RANKS.length - 1)
      : 0
  const rank = ARCHIVIST_RANKS[rankIndexRaw] ?? ARCHIVIST_RANKS[0]
  const highestRank =
    typeof o.highest_rank_celebrated === "number" && Number.isInteger(o.highest_rank_celebrated)
      ? Math.max(0, Math.min(o.highest_rank_celebrated, ARCHIVIST_RANKS.length - 1))
      : rank.index
  const highestPoints =
    typeof o.highest_points_celebrated === "number" && Number.isFinite(o.highest_points_celebrated)
      ? Math.max(0, Math.floor(o.highest_points_celebrated))
      : Math.floor(points / 100) * 100
  const milestones = Array.isArray(o.celebrated_milestones)
    ? o.celebrated_milestones.filter((x): x is string => typeof x === "string")
    : []
  return {
    points,
    rank_index: rank.index,
    rank_id: typeof o.rank_id === "string" && o.rank_id ? o.rank_id : rank.id,
    rank_title: typeof o.rank_title === "string" && o.rank_title ? o.rank_title : rank.title,
    highest_rank_celebrated: highestRank,
    highest_points_celebrated: highestPoints,
    celebrated_milestones: Array.from(new Set(milestones)),
    updated_at: typeof o.updated_at === "string" ? o.updated_at : new Date().toISOString(),
  }
}

export const EMBERGLASS_PROGRESSION_KEY = "emberglass_progression_v1"

export function loadProgressionRecord(): ProgressionRecord | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(EMBERGLASS_PROGRESSION_KEY)
    if (!raw) return null
    return normalizeProgressionRecord(JSON.parse(raw)) ?? null
  } catch {
    return null
  }
}

export function saveProgressionRecord(record: ProgressionRecord): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(EMBERGLASS_PROGRESSION_KEY, JSON.stringify(record))
  } catch {
    // Ignore storage quota errors
  }
}
