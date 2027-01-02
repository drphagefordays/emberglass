/*
 * Emberglass — Ember Renown (ER) & Illuminated Order of Archivists (v2).
 *
 * Continuously expansive progression designed for months and years of reading:
 *  - 12 named Archivist Ranks (0 ER → 11,000 ER) where Lore-Master of Embers
 *    (3,800 ER) and Arch-Curator of the Sanctum (5,100 ER) represent genuine
 *    multi-month reading depth.
 *  - Boundless Sovereign Ascension Tiers beyond Rank 12 (`Sovereign of the
 *    Emberglass II`, `III`, `IV`, …) with smoothly widening intervals and
 *    endless reading, marginalia, and roster milestones — never hitting a ceiling.
 *  - Deterministic computation from live sanctum state + CRDT-mergeable
 *    `ProgressionRecord` (scale_version = 2) persisted in localStorage, local
 *    `.json` memory files, and the E2E-encrypted Cloudflare Workers sync vault.
 *
 * Never mutates or distorts the Bayesian recommendation model (`lib/model/`).
 */
import type { Author, BookRecord, TasteData } from "./types"
import type { FollowState } from "./follows"
import type { SavedCrucibleBrew } from "./local-memory"
import { AUTHOR_GOAL_MIN, computeAuthorEngagement } from "./expansion"

export const PROGRESSION_SCALE_VERSION = 2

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
  /** 0 for named Ranks 1–12; 1+ for boundless Sovereign Ascension tiers (II, III, IV...). */
  ascensionLevel: number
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
    ascensionLevel: 0,
  },
  {
    index: 1,
    id: "tallow-apprentice",
    title: "Tallow Apprentice",
    shortTitle: "Apprentice",
    minPoints: 175,
    motto: "Trimming wicks and logging first favorite volumes.",
    accentHex: "#c99663",
    animation: "hearth-burst",
    animationLabel: "Hearth Ember Burst",
    ascensionLevel: 0,
  },
  {
    index: 2,
    id: "lantern-keeper",
    title: "Lantern Keeper",
    shortTitle: "Lantern",
    minPoints: 400,
    motto: "Tending the warm amber watch over newly inscribed voices.",
    accentHex: "#d8863c",
    animation: "wax-seal-press",
    animationLabel: "Crimson Wax Seal Stamp",
    ascensionLevel: 0,
  },
  {
    index: 3,
    id: "marginalia-scribe",
    title: "Ink & Marginalia Scribe",
    shortTitle: "Scribe",
    minPoints: 750,
    motto: "Pressing crimson wax seals and annotations into the ledger.",
    accentHex: "#cfa15a",
    animation: "alchemical-vortex",
    animationLabel: "Alchemical Crucible Vortex",
    ascensionLevel: 0,
  },
  {
    index: 4,
    id: "crucible-adept",
    title: "Crucible Adept",
    shortTitle: "Adept",
    minPoints: 1250,
    motto: "Distilling moods, folklore, and mysteries in the brass vessel.",
    accentHex: "#c96f86",
    animation: "lantern-bloom",
    animationLabel: "Firefly Lantern Bloom",
    ascensionLevel: 0,
  },
  {
    index: 5,
    id: "keeper-of-alcoves",
    title: "Keeper of the Alcoves",
    shortTitle: "Keeper",
    minPoints: 1900,
    motto: "Navigating dark halls and sunlit houses by lanternlight.",
    accentHex: "#6ec482",
    animation: "wax-seal-press",
    animationLabel: "Alcove Charter Seal",
    ascensionLevel: 0,
  },
  {
    index: 6,
    id: "warden-of-folio",
    title: "Warden of the Folio",
    shortTitle: "Warden",
    minPoints: 2750,
    motto: "Curating seasoned shelves of dragons, riddles, and folklore.",
    accentHex: "#5ea8a7",
    animation: "alchemical-vortex",
    animationLabel: "Folio Constellation Spin",
    ascensionLevel: 0,
  },
  {
    index: 7,
    id: "lore-master-of-embers",
    title: "Lore-Master of Embers",
    shortTitle: "Lore-Master",
    minPoints: 3800,
    motto: "Even the brooding library wyrm stirs at your footstep.",
    accentHex: "#e05a47",
    animation: "dragonfire-stir",
    animationLabel: "Wyrm Awakening & Dragonfire",
    ascensionLevel: 0,
  },
  {
    index: 8,
    id: "arch-curator",
    title: "Arch-Curator of the Sanctum",
    shortTitle: "Arch-Curator",
    minPoints: 5100,
    motto: "Aligning the brass astrolabe across every speculative house.",
    accentHex: "#e8b86c",
    animation: "astrolabe-alignment",
    animationLabel: "Brass Astrolabe Alignment",
    ascensionLevel: 0,
  },
  {
    index: 9,
    id: "high-alchemist",
    title: "High Alchemist of Wax",
    shortTitle: "Alchemist",
    minPoints: 6700,
    motto: "Transmuting seasons of reading into razor-sharp taste.",
    accentHex: "#d97757",
    animation: "dragonfire-stir",
    animationLabel: "Crucible Dragonfire Surge",
    ascensionLevel: 0,
  },
  {
    index: 10,
    id: "grand-chronicler",
    title: "Grand Chronicler",
    shortTitle: "Chronicler",
    minPoints: 8600,
    motto: "Keeper of deep marginalia across entire lineages of authors.",
    accentHex: "#f0c784",
    animation: "astrolabe-alignment",
    animationLabel: "Grand Astrolabe Illumination",
    ascensionLevel: 0,
  },
  {
    index: 11,
    id: "sovereign-of-emberglass",
    title: "Sovereign of the Emberglass",
    shortTitle: "Sovereign",
    minPoints: 11000,
    motto: "Master curator of the candlelit fantasy & mystery sanctum.",
    accentHex: "#f6d08a",
    animation: "grand-illumination",
    animationLabel: "Grand Sanctum Illumination",
    ascensionLevel: 0,
  },
] as const

const ASCENSION_BASE_POINTS = ARCHIVIST_RANKS[ARCHIVIST_RANKS.length - 1].minPoints // 11,000
const ASCENSION_FIRST_STEP = 2800
const ASCENSION_STEP_GROWTH = 400

export function toRomanNumeral(num: number): string {
  const n = Math.max(1, Math.floor(num))
  const pairs: [number, string][] = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ]
  let rem = n
  let out = ""
  for (const [val, sym] of pairs) {
    while (rem >= val) {
      out += sym
      rem -= val
    }
  }
  return out
}

/**
 * Return any ArchivistRank by 0-based index, seamlessly generating boundless
 * Sovereign Ascension Tiers (`Sovereign of the Emberglass II`, `III`, `IV`, …)
 * for index >= 12.
 */
export function getArchivistRankByIndex(index: number): ArchivistRank {
  const safe = Math.max(0, Math.floor(index))
  if (safe < ARCHIVIST_RANKS.length) {
    return ARCHIVIST_RANKS[safe]
  }
  const ascensionLevel = safe - (ARCHIVIST_RANKS.length - 1) // 1 => II, 2 => III, ...
  const extra =
    ascensionLevel * ASCENSION_FIRST_STEP +
    ((ascensionLevel * (ascensionLevel - 1)) / 2) * ASCENSION_STEP_GROWTH
  const roman = toRomanNumeral(ascensionLevel + 1)
  return {
    index: safe,
    id: `sovereign-of-emberglass-${ascensionLevel + 1}`,
    title: `Sovereign of the Emberglass ${roman}`,
    shortTitle: `Sovereign ${roman}`,
    minPoints: ASCENSION_BASE_POINTS + extra,
    motto: `Ascension Tier ${roman} — boundless mastery across the illuminated sanctum.`,
    accentHex: ascensionLevel % 2 === 1 ? "#f8d89a" : "#e89b5a",
    animation: "grand-illumination",
    animationLabel: `Sovereign Illumination ${roman}`,
    ascensionLevel,
  }
}

export function resolveArchivistRank(points: number): ArchivistRank {
  const safePts = Math.max(0, Math.floor(points))
  if (safePts < ASCENSION_BASE_POINTS) {
    let rank = ARCHIVIST_RANKS[0]
    for (const r of ARCHIVIST_RANKS) {
      if (safePts >= r.minPoints) rank = r
    }
    return rank
  }
  let idx = ARCHIVIST_RANKS.length - 1
  while (getArchivistRankByIndex(idx + 1).minPoints <= safePts) {
    idx++
  }
  return getArchivistRankByIndex(idx)
}

export function buildArchivistLadder(currentRankIndex: number): ArchivistRank[] {
  const maxIndex = Math.max(ARCHIVIST_RANKS.length, currentRankIndex + 2)
  const out: ArchivistRank[] = []
  for (let i = 0; i <= maxIndex; i++) {
    out.push(getArchivistRankByIndex(i))
  }
  return out
}

export function currentMilestoneFloor(points: number): number {
  const p = Math.max(0, Math.floor(points))
  if (p < 1000) return Math.floor(p / 100) * 100
  if (p < 4000) return 1000 + Math.floor((p - 1000) / 250) * 250
  return 4000 + Math.floor((p - 4000) / 500) * 500
}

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
  tier: "initiate" | "veteran" | "master" | "endless"
}

export interface ProgressionSummary {
  points: number
  rank: ArchivistRank
  nextRank: ArchivistRank
  pointsIntoRank: number
  pointsToNextRank: number
  progressPct: number
  ladder: ArchivistRank[]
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
  scale_version: number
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
 * Deterministic computation of Emberglass Ember Renown (ER), Archivist Rank
 * (12 named ranks + boundless Sovereign Ascension tiers), Ex Libris Wax Crests,
 * Sanctum Accolades, and endless reading/marginalia/roster streaks.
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
    Math.min(authorCount, 25) * 4 +
    Math.min(Math.max(0, authorCount - 25), 35) * 3 +
    Math.max(0, authorCount - 60) * 2
  const rosterGoalMet = authorCount >= AUTHOR_GOAL_MIN
  const rosterGoalPoints = rosterGoalMet ? 25 : 0

  const ratedBooks = input.books.filter((b) => (b.rating ?? 0) > 0)
  const ratedPoints = ratedBooks.length * 20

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
  let essayReviewCount = 0
  for (const len of noteLengthsByBook.values()) {
    if (len > 0) anyNoteCount++
    if (len >= 20) {
      reviewCount++
      if (len >= 140) deepReviewCount++
      if (len >= 350) essayReviewCount++
    }
  }
  const reviewPoints = reviewCount * 30 + deepReviewCount * 20 + essayReviewCount * 25

  const readBooks = input.books.filter((b) => b.reading_status === "read")
  const readingBooks = input.books.filter((b) => b.reading_status === "reading")
  const sealedBooks = input.books.filter((b) => b.user_signal === "liked")
  const savedBooks = input.books.filter(
    (b) => b.reading_status === "want" || (b.user_signal === "liked" && b.reading_status !== "read")
  )
  const readingPoints = readBooks.length * 35 + readingBooks.length * 8 + savedBooks.length * 3

  const duelCount = (input.taste.feedback_history ?? []).filter((f) =>
    CALIBRATION_ACTIONS.has(f.action)
  ).length
  const duelPoints =
    Math.min(duelCount, 25) * 8 +
    Math.min(Math.max(0, duelCount - 25), 50) * 4 +
    Math.max(0, duelCount - 75) * 2

  const brewCount = (input.customBrews ?? []).length
  const brewPoints = Math.min(brewCount, 12) * 20 + Math.max(0, brewCount - 12) * 10

  const knownTags = new Set(Object.keys(input.taste.tag_weights ?? {}))
  const houseBookCounts = new Map<string, number>()
  for (const b of input.books) {
    if ((b.rating ?? 0) > 0 || b.reading_status === "read") {
      for (const t of b.tags ?? []) {
        if (knownTags.size === 0 || knownTags.has(t)) {
          houseBookCounts.set(t, (houseBookCounts.get(t) ?? 0) + 1)
        }
      }
    }
  }
  const exploredHouses = houseBookCounts.size
  let masteredHouses = 0
  for (const count of houseBookCounts.values()) {
    if (count >= 5) masteredHouses++
  }
  const housePoints = exploredHouses * 15 + masteredHouses * 25

  const followedAuthorsCount = Object.keys(input.follows?.authors ?? {}).length
  const followedTotal =
    followedAuthorsCount + Object.keys(input.follows?.series ?? {}).length
  const followPoints = Math.min(followedTotal, 40) * 2 + Math.max(0, followedTotal - 40)

  const engagementByAuthor = computeAuthorEngagement(activeAuthors, input.books, input.marginalia)
  let engagedAuthorsCount = 0
  let devotedAuthorsCount = 0
  for (const st of engagementByAuthor.values()) {
    if (st.engaged) engagedAuthorsCount++
    if (st.devoted) devotedAuthorsCount++
  }
  const authorDepthPoints = engagedAuthorsCount * 10 + devotedAuthorsCount * 25

  // 6 Original Ex Libris Wax Crests + 6 Progressive Sanctum Accolades
  const crests: CrestCommendation[] = [
    {
      id: "crest-patch-1",
      patchId: "patch-1",
      label: "Blood Wyrm Seal",
      criteria: "Save your first book to your reading list",
      bonusPoints: 25,
      unlocked: sealedBooks.length >= 1,
      tier: "initiate",
    },
    {
      id: "crest-patch-2",
      patchId: "patch-2",
      label: "Cinder Drake",
      criteria: "Rate any book 1–5 stars",
      bonusPoints: 25,
      unlocked: ratedBooks.length >= 1,
      tier: "initiate",
    },
    {
      id: "crest-patch-3",
      patchId: "patch-3",
      label: "The Iron Key",
      criteria: "Complete a pick in the Taste Quiz",
      bonusPoints: 25,
      unlocked: duelCount >= 1,
      tier: "initiate",
    },
    {
      id: "crest-patch-4",
      patchId: "patch-4",
      label: "Death's-Head Moth",
      criteria: "Write personal reading notes on a book",
      bonusPoints: 25,
      unlocked: anyNoteCount >= 1,
      tier: "initiate",
    },
    {
      id: "crest-patch-5",
      patchId: "patch-5",
      label: "Arcane Loupe",
      criteria: "Follow at least 3 authors",
      bonusPoints: 30,
      unlocked: followedAuthorsCount >= 3,
      tier: "initiate",
    },
    {
      id: "crest-patch-6",
      patchId: "patch-6",
      label: "Ember Astrolabe",
      criteria: "Mark 2 books as Read",
      bonusPoints: 35,
      unlocked: readBooks.length >= 2,
      tier: "initiate",
    },
    {
      id: "crest-circle-20",
      patchId: "patch-5",
      label: "Circle of Twenty",
      criteria: `Inscribe ${AUTHOR_GOAL_MIN}+ active authors in your sanctum`,
      bonusPoints: 40,
      unlocked: rosterGoalMet,
      tier: "veteran",
    },
    {
      id: "crest-reader-10",
      patchId: "patch-6",
      label: "Devoted Chronicler",
      criteria: "Mark 10 volumes as Read",
      bonusPoints: 65,
      unlocked: readBooks.length >= 10,
      tier: "veteran",
    },
    {
      id: "crest-marginalia-10",
      patchId: "patch-4",
      label: "Master of Marginalia",
      criteria: "Inscribe 10 reviews or reading notes (20+ chars)",
      bonusPoints: 75,
      unlocked: reviewCount >= 10,
      tier: "veteran",
    },
    {
      id: "crest-crucible-5",
      patchId: "patch-3",
      label: "Crucible Distiller",
      criteria: "Pin 5 custom mood mixes in the Scrying Crucible",
      bonusPoints: 65,
      unlocked: brewCount >= 5,
      tier: "veteran",
    },
    {
      id: "crest-reader-30",
      patchId: "patch-1",
      label: "Keeper of Thirty Tomes",
      criteria: "Mark 30 volumes as Read",
      bonusPoints: 120,
      unlocked: readBooks.length >= 30,
      tier: "master",
    },
    {
      id: "crest-houses-3",
      patchId: "patch-2",
      label: "Grand House Patron",
      criteria: "Master 3+ subgenre houses (5+ rated/read volumes each)",
      bonusPoints: 120,
      unlocked: masteredHouses >= 3,
      tier: "master",
    },
    {
      id: "crest-engaged-voices-5",
      patchId: "patch-5",
      label: "Five Voices Read",
      criteria: "Read, rate, or seal volumes across 5+ different authors",
      bonusPoints: 45,
      unlocked: engagedAuthorsCount >= 5,
      tier: "veteran",
    },
    {
      id: "crest-patron-authors-3",
      patchId: "patch-1",
      label: "Patron of Authors",
      criteria: "Finish or highly rate 2+ volumes each from 3+ authors",
      bonusPoints: 90,
      unlocked: devotedAuthorsCount >= 3,
      tier: "master",
    },
  ]

  // Endless Sanctum Milestones so veteran archivists always have new goals ahead
  const readTierCount = readBooks.length >= 50 ? Math.floor((readBooks.length - 25) / 25) : 0
  for (let i = 1; i <= readTierCount; i++) {
    const target = 25 + i * 25 // 50, 75, 100...
    crests.push({
      id: `crest-endless-read-${target}`,
      patchId: "patch-6",
      label: `Chronicler of ${target} Tomes`,
      criteria: `Mark ${target} volumes as Read`,
      bonusPoints: 100,
      unlocked: true,
      tier: "endless",
    })
  }
  const nextEndlessRead = readBooks.length >= 30 ? Math.max(50, Math.floor(readBooks.length / 25) * 25 + 25) : null
  if (nextEndlessRead !== null) {
    crests.push({
      id: `crest-endless-read-${nextEndlessRead}`,
      patchId: "patch-6",
      label: `Chronicler of ${nextEndlessRead} Tomes`,
      criteria: `Mark ${nextEndlessRead} volumes as Read`,
      bonusPoints: 100,
      unlocked: false,
      tier: "endless",
    })
  }

  const reviewTierCount = reviewCount >= 25 ? Math.floor((reviewCount - 10) / 15) : 0
  for (let i = 1; i <= reviewTierCount; i++) {
    const target = 10 + i * 15 // 25, 40, 55...
    crests.push({
      id: `crest-endless-review-${target}`,
      patchId: "patch-4",
      label: `Illuminated Scribe · ${target} Notes`,
      criteria: `Inscribe ${target} book reviews or marginalia (20+ chars)`,
      bonusPoints: 75,
      unlocked: true,
      tier: "endless",
    })
  }
  const nextEndlessReview = reviewCount >= 10 ? Math.max(25, Math.floor((reviewCount - 10) / 15) * 15 + 25) : null
  if (nextEndlessReview !== null) {
    crests.push({
      id: `crest-endless-review-${nextEndlessReview}`,
      patchId: "patch-4",
      label: `Illuminated Scribe · ${nextEndlessReview} Notes`,
      criteria: `Inscribe ${nextEndlessReview} book reviews or marginalia (20+ chars)`,
      bonusPoints: 75,
      unlocked: false,
      tier: "endless",
    })
  }

  const authorTierCount = authorCount >= 75 ? Math.floor((authorCount - 50) / 25) : 0
  for (let i = 1; i <= authorTierCount; i++) {
    const target = 50 + i * 25
    crests.push({
      id: `crest-endless-authors-${target}`,
      patchId: "patch-5",
      label: `Grand Circle · ${target} Authors`,
      criteria: `Inscribe ${target}+ active authors`,
      bonusPoints: 60,
      unlocked: true,
      tier: "endless",
    })
  }

  const crestPoints = crests.reduce((sum, c) => sum + (c.unlocked ? c.bonusPoints : 0), 0)

  const breakdown: ProgressionBreakdownItem[] = [
    {
      id: "reading",
      label: "Volumes Finished & Wax Seals",
      count: readBooks.length,
      points: readingPoints,
      hint: "+35 ER Read · +8 ER Reading · +3 ER Saved/Sealed",
    },
    {
      id: "marginalia",
      label: "Marginalia & Reviews",
      count: reviewCount,
      points: reviewPoints,
      hint: "+30 ER (20+ chars) · +20 ER depth (140+) · +25 ER essay (350+)",
    },
    {
      id: "ratings",
      label: "Volumes Rated",
      count: ratedBooks.length,
      points: ratedPoints,
      hint: "+20 ER per rated volume",
    },
    {
      id: "authors",
      label: "Authors Inscribed",
      count: authorCount,
      points: authorPoints + rosterGoalPoints,
      hint: rosterGoalMet
        ? "+4/+3/+2 ER per author · +25 ER 20-author goal earned"
        : `+4 ER per author · +25 ER bonus at ${AUTHOR_GOAL_MIN} authors`,
    },
    {
      id: "author-depth",
      label: "Author Engagement & Patronage",
      count: engagedAuthorsCount,
      points: authorDepthPoints,
      hint:
        devotedAuthorsCount > 0
          ? `+10 ER per engaged author · +25 ER each for ${devotedAuthorsCount} devoted (2+ volumes)`
          : "+10 ER per author whose volumes you read/save · +25 ER at 2+ volumes",
    },
    {
      id: "houses",
      label: "Subgenre Houses & Mastery",
      count: exploredHouses,
      points: housePoints,
      hint:
        masteredHouses > 0
          ? `+15 ER per house · +25 ER each for ${masteredHouses} mastered (5+ volumes)`
          : "+15 ER per house · +25 ER mastery bonus at 5+ volumes",
    },
    {
      id: "duels",
      label: "Taste Quiz Duels",
      count: duelCount,
      points: duelPoints,
      hint: "+8 ER (first 25), +4 ER (26–75), +2 ER beyond",
    },
    {
      id: "brews",
      label: "Crucible Brews Pinned",
      count: brewCount,
      points: brewPoints,
      hint: "+20 ER per custom mix (+10 ER after 12)",
    },
    {
      id: "follows",
      label: "Followed Authors & Series",
      count: followedTotal,
      points: followPoints,
      hint: "+2 ER each (first 40), +1 ER beyond",
    },
    {
      id: "crests",
      label: "Wax Crests & Sanctum Milestones",
      count: crests.filter((c) => c.unlocked).length,
      points: crestPoints,
      hint: "Ex Libris crests + endless 25-tome & 15-note streaks",
    },
  ]

  const points = breakdown.reduce((sum, row) => sum + row.points, 0)

  const rank = resolveArchivistRank(points)
  const nextRank = getArchivistRankByIndex(rank.index + 1)
  const pointsIntoRank = points - rank.minPoints
  const span = Math.max(1, nextRank.minPoints - rank.minPoints)
  const pointsToNextRank = Math.max(0, nextRank.minPoints - points)
  const progressPct = Math.max(0, Math.min(100, Math.round((pointsIntoRank / span) * 100)))
  const ladder = buildArchivistLadder(rank.index)

  const milestonesReached: string[] = []
  if (rosterGoalMet) milestonesReached.push("roster-20")
  for (const c of crests) {
    if (c.unlocked) milestonesReached.push(c.id)
  }

  const nextActions: { label: string; reward: string }[] = []
  if (!rosterGoalMet) {
    nextActions.push({
      label: `Inscribe ${AUTHOR_GOAL_MIN - authorCount} more ${AUTHOR_GOAL_MIN - authorCount === 1 ? "author" : "authors"} to reach the 20+ circle`,
      reward: "+4 ER each & +25 ER bonus",
    })
  }
  if (reviewCount < Math.max(3, ratedBooks.length)) {
    nextActions.push({
      label: "Inscribe marginalia or a review inside any volume's spread (20+ chars)",
      reward: "+30 ER (+20 depth · +25 essay)",
    })
  }
  nextActions.push({
    label: "Finish & rate a fantasy or mystery volume in your sanctum",
    reward: "+55 ER (+35 Read · +20 Rating)",
  })
  if (brewCount < 5) {
    nextActions.push({
      label: "Pin a custom mood mix in the Scrying Crucible",
      reward: "+20 ER per brew",
    })
  }

  return {
    points,
    rank,
    nextRank,
    pointsIntoRank,
    pointsToNextRank,
    progressPct,
    ladder,
    breakdown,
    crests,
    milestonesReached,
    nextActions: nextActions.slice(0, 3),
  }
}

export function createBaselineProgressionRecord(summary: ProgressionSummary): ProgressionRecord {
  return {
    scale_version: PROGRESSION_SCALE_VERSION,
    points: summary.points,
    rank_index: summary.rank.index,
    rank_id: summary.rank.id,
    rank_title: summary.rank.title,
    highest_rank_celebrated: summary.rank.index,
    highest_points_celebrated: currentMilestoneFloor(summary.points),
    celebrated_milestones: [...summary.milestonesReached],
    updated_at: new Date().toISOString(),
  }
}

export function syncProgressionRecord(
  existing: ProgressionRecord | null | undefined,
  summary: ProgressionSummary
): ProgressionRecord {
  // Re-baseline cleanly if missing or migrating from legacy v1 point scale
  if (!existing || (existing.scale_version ?? 1) < PROGRESSION_SCALE_VERSION) {
    return createBaselineProgressionRecord(summary)
  }
  const mergedMilestones = Array.from(
    new Set([...(existing.celebrated_milestones ?? []), ...summary.milestonesReached])
  )
  return {
    scale_version: PROGRESSION_SCALE_VERSION,
    points: summary.points,
    rank_index: summary.rank.index,
    rank_id: summary.rank.id,
    rank_title: summary.rank.title,
    highest_rank_celebrated: Math.max(existing.highest_rank_celebrated, summary.rank.index),
    highest_points_celebrated: Math.max(
      existing.highest_points_celebrated,
      currentMilestoneFloor(summary.points)
    ),
    celebrated_milestones: mergedMilestones,
    updated_at: new Date().toISOString(),
  }
}

/**
 * Pure transition detector: fires each rank promotion, wax crest unlock, and
 * scaled ER threshold at most once per profile (never replaying on reload).
 */
export function detectProgressionEvents(
  prevPoints: number,
  next: ProgressionSummary,
  celebrated: ProgressionRecord
): ProgressionCelebrationEvent | null {
  const effectiveCelebrated =
    (celebrated.scale_version ?? 1) < PROGRESSION_SCALE_VERSION
      ? createBaselineProgressionRecord(next)
      : celebrated
  const pointDelta = next.points - prevPoints
  const rankUp =
    next.rank.index > effectiveCelebrated.highest_rank_celebrated ? next.rank : null

  const seenMilestones = new Set(effectiveCelebrated.celebrated_milestones ?? [])
  const newCrests = next.crests.filter((c) => c.unlocked && !seenMilestones.has(c.id))

  let milestoneBanner: ProgressionCelebrationEvent["milestoneBanner"] = null
  if (!rankUp && next.milestonesReached.includes("roster-20") && !seenMilestones.has("roster-20")) {
    milestoneBanner = {
      id: "roster-20",
      title: "Circle Assembled · 20+ Authors",
      subtitle: "Goal minimum reached · +25 ER bonus renown inscribed",
      animation: "hearth-burst",
    }
  } else if (!rankUp && newCrests.length > 0) {
    const first = newCrests[0]
    milestoneBanner = {
      id: first.id,
      title: `Ex Libris Forged · ${first.label}`,
      subtitle: `${first.criteria} (+${first.bonusPoints} ER)`,
      animation: first.tier === "endless" ? "grand-illumination" : "wax-seal-press",
    }
  }

  const nextFloor = currentMilestoneFloor(next.points)
  const hundredStepCrossed =
    nextFloor > 0 && nextFloor > effectiveCelebrated.highest_points_celebrated
      ? nextFloor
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
    stirWyrm: Boolean(rankUp && rankUp.index >= 7),
  }
}

/**
 * Monotonic CRDT merge for Cloudflare Workers 409 conflict resolution and
 * cross-device profile merges. Prefers newer `scale_version` records so legacy
 * inflated v1 vaults never overwrite rebalanced v2 profiles.
 */
export function mergeProgressionRecords(
  local?: ProgressionRecord,
  remote?: ProgressionRecord
): ProgressionRecord | undefined {
  if (!local && !remote) return undefined
  if (!local) return remote
  if (!remote) return local

  const localVer = local.scale_version ?? 1
  const remoteVer = remote.scale_version ?? 1
  if (localVer > remoteVer) return local
  if (remoteVer > localVer) return remote

  const bestPoints = Math.max(local.points, remote.points)
  const bestRankIndex = Math.max(local.rank_index, remote.rank_index)
  const rank = getArchivistRankByIndex(bestRankIndex)
  return {
    scale_version: localVer,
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
  const scaleVersion =
    typeof o.scale_version === "number" && Number.isInteger(o.scale_version) && o.scale_version >= 1
      ? o.scale_version
      : 1
  const points = typeof o.points === "number" && Number.isFinite(o.points) && o.points >= 0 ? Math.floor(o.points) : 0
  const rankIndexRaw =
    typeof o.rank_index === "number" && Number.isInteger(o.rank_index) && o.rank_index >= 0
      ? Math.min(o.rank_index, 999)
      : 0
  const rank = getArchivistRankByIndex(rankIndexRaw)
  const highestRank =
    typeof o.highest_rank_celebrated === "number" && Number.isInteger(o.highest_rank_celebrated)
      ? Math.max(0, Math.min(o.highest_rank_celebrated, 999))
      : rank.index
  const highestPoints =
    typeof o.highest_points_celebrated === "number" && Number.isFinite(o.highest_points_celebrated)
      ? Math.max(0, Math.floor(o.highest_points_celebrated))
      : currentMilestoneFloor(points)
  const milestones = Array.isArray(o.celebrated_milestones)
    ? o.celebrated_milestones.filter((x): x is string => typeof x === "string")
    : []
  return {
    scale_version: scaleVersion,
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

export function progressionStorageKey(profileId = "default"): string {
  return profileId && profileId !== "default"
    ? `emberglass_progression_${profileId}_v1`
    : EMBERGLASS_PROGRESSION_KEY
}

export function loadProgressionRecord(profileId = "default"): ProgressionRecord | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(progressionStorageKey(profileId))
    if (!raw) return null
    return normalizeProgressionRecord(JSON.parse(raw)) ?? null
  } catch {
    return null
  }
}

export function saveProgressionRecord(record: ProgressionRecord, profileId = "default"): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(progressionStorageKey(profileId), JSON.stringify(record))
  } catch {
    // Ignore storage quota errors
  }
}
