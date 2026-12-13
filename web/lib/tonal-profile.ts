import type { ScoredBook, TasteData } from "./types"

export type GreatHouseId = "wyrms" | "forensic" | "thorns" | "hearth"
export type AtmosphereMode = "rain" | "embers" | "moonlight" | "still"
export type SanctumChapter = "alcoves" | "astrolabe" | "correspondence" | "ledger"

export interface TonalProfile {
  /** 1 = warm hearthlight, 5 = grim Poe & wet-stone gloom */
  gloom: number
  /** 1 = mundane sleuth, 5 = high dragons & elemental spellcraft */
  magic: number
  /** 1 = pure quest/romance, 5 = fair-play 221B forensic clue puzzle */
  mystery: number
  /** 1 = quiet hearth, 5 = barbed slow-burn vows & courtly/guild intrigue */
  intrigue: number
  /** Terse archival specimen verdict */
  verdict: string
}

export interface GreatHouseDef {
  id: GreatHouseId
  numeral: "I" | "II" | "III" | "IV"
  title: string
  specimenClass: string
  tagline: string
  accent: string
  medallionTag: string
  tags: string[]
}

export const GREAT_HOUSES: GreatHouseDef[] = [
  {
    id: "wyrms",
    numeral: "I",
    title: "House of Wyrms & High Magic",
    specimenClass: "Specimen Class I · Draconic & Elemental Arcana",
    tagline: "Ancient scales, perilous spellcraft, and storm-forged alchemy",
    accent: "#b84533",
    medallionTag: "dragons-mythic-beasts",
    tags: ["dragons-mythic-beasts", "elemental-spellcraft"],
  },
  {
    id: "forensic",
    numeral: "II",
    title: "221B Arcane & Forensic",
    specimenClass: "Specimen Class II · Imperial Forensics & Deductive Noir",
    tagline: "Botanical poisonings, rain-soaked cantons, and methodical deduction",
    accent: "#cf7b34",
    medallionTag: "arcane-mystery",
    tags: ["arcane-mystery", "atmospheric-noir", "historical-mystery"],
  },
  {
    id: "thorns",
    numeral: "III",
    title: "Thorns, Vows & Starlight",
    specimenClass: "Specimen Class III · Dark Romantasy & Courtly Intrigue",
    tagline: "Clandestine guilds, cursed magic cards, enchanted letters, and barbed vows",
    accent: "#a64d68",
    medallionTag: "dark-romantasy",
    tags: ["dark-romantasy", "gaslamp-manners"],
  },
  {
    id: "hearth",
    numeral: "IV",
    title: "Hearth, Folklore & Locked Rooms",
    specimenClass: "Specimen Class IV · Sanctuary Hearth, Folklore & Closed Chambers",
    tagline: "Candlelit bookshops, fae bargains, fair-play murders, and found family",
    accent: "#c9964c",
    medallionTag: "cozy-tavern-hearth",
    tags: ["cozy-tavern-hearth", "whimsical-folklore", "cozy-whodunit", "bibliomystery", "locked-room-puzzle"],
  },
]

export type MoodLens =
  | "all"
  | "upcoming"
  | "sealed"
  | "high-magic"
  | "forensic-mystery"
  | "dark-romantasy"
  | "hearth-folklore"

export const MOOD_LENSES: { id: MoodLens; label: string; blurb: string }[] = [
  { id: "all", label: "All Volumes", blurb: "Every volume in the archive" },
  { id: "upcoming", label: "Forthcoming", blurb: "Unreleased and TBA volumes" },
  { id: "sealed", label: "Wax-Sealed", blurb: "Volumes stamped with your crimson signet" },
  { id: "high-magic", label: "Wyrms & Magic", blurb: "Dragons, beasts & elemental spellcraft" },
  { id: "forensic-mystery", label: "221B & Clues", blurb: "Arcane sleuths, locked rooms & fair-play deduction" },
  { id: "dark-romantasy", label: "Thorns & Vows", blurb: "Dark romantasy, guild rivals & courtly intrigue" },
  { id: "hearth-folklore", label: "Hearth & Lore", blurb: "Candlelit sanctuary, taverns & eerie folklore" },
]

interface RawTagTone {
  gloom: number
  magic: number
  mystery: number
  intrigue: number
}

const TAG_TONES: Record<string, RawTagTone> = {
  "arcane-mystery": { gloom: 4.2, magic: 4.1, mystery: 4.9, intrigue: 3.1 },
  "dragons-mythic-beasts": { gloom: 3.2, magic: 5.0, mystery: 2.2, intrigue: 2.8 },
  "elemental-spellcraft": { gloom: 3.9, magic: 5.0, mystery: 2.6, intrigue: 3.4 },
  "locked-room-puzzle": { gloom: 3.7, magic: 1.2, mystery: 5.0, intrigue: 2.5 },
  "whimsical-folklore": { gloom: 3.0, magic: 4.2, mystery: 2.7, intrigue: 3.2 },
  "cozy-tavern-hearth": { gloom: 1.5, magic: 3.3, mystery: 1.8, intrigue: 2.2 },
  "cozy-whodunit": { gloom: 2.2, magic: 1.0, mystery: 4.7, intrigue: 2.1 },
  "dark-romantasy": { gloom: 4.3, magic: 4.5, mystery: 2.9, intrigue: 5.0 },
  bibliomystery: { gloom: 3.4, magic: 1.9, mystery: 4.7, intrigue: 3.3 },
  "gaslamp-manners": { gloom: 3.8, magic: 3.6, mystery: 3.4, intrigue: 4.4 },
  "historical-mystery": { gloom: 3.5, magic: 1.5, mystery: 4.4, intrigue: 3.3 },
  "atmospheric-noir": { gloom: 4.9, magic: 2.1, mystery: 4.3, intrigue: 3.8 },
}

export function computeTonalProfile(book: ScoredBook): TonalProfile {
  const tags = [...new Set([...(book.tags ?? []), ...(book.matched_tags ?? [])])]
  const hits = tags.map((t) => TAG_TONES[t]).filter((x): x is RawTagTone => Boolean(x))
  if (hits.length === 0) {
    return { gloom: 3, magic: 3, mystery: 3, intrigue: 3, verdict: "Unclassified Folio" }
  }
  const avg = (fn: (h: RawTagTone) => number) => {
    let num = 0
    let den = 0
    hits.forEach((h, i) => {
      const w = Math.pow(0.75, i)
      num += fn(h) * w
      den += w
    })
    return Math.max(1, Math.min(5, Math.round(num / Math.max(0.01, den))))
  }

  const gloom = avg((h) => h.gloom)
  const magic = avg((h) => h.magic)
  const mystery = avg((h) => h.mystery)
  const intrigue = avg((h) => h.intrigue)

  let verdict = "Candlelit Volume"
  if (intrigue >= 4 && magic >= 4 && gloom >= 4) verdict = "Dark Romantasy & Spellcraft"
  else if (intrigue >= 4 && mystery >= 4) verdict = "Courtly Cipher & Intrigue"
  else if (magic >= 4 && mystery >= 4) verdict = "Imperial Arcane Forensics"
  else if (magic >= 4 && gloom >= 4) verdict = "Grim High Sorcery"
  else if (magic >= 4 && gloom <= 2) verdict = "Hearth & Wonder"
  else if (magic >= 4) verdict = "Draconic & Elemental"
  else if (mystery >= 4 && gloom >= 4) verdict = "Shadowed Murder Dossier"
  else if (mystery >= 4 && gloom <= 2) verdict = "Parlor Whodunit"
  else if (mystery >= 4) verdict = "Fair-Play Closed Room"
  else if (intrigue >= 4) verdict = "Guild Vows & Intrigue"

  return { gloom, magic, mystery, intrigue, verdict }
}

export function houseForBook(book: ScoredBook): GreatHouseId {
  const tags = [...(book.tags ?? []), ...(book.matched_tags ?? [])]
  const lead = tags[0] ?? ""
  if (lead === "dark-romantasy" || lead === "gaslamp-manners") return "thorns"
  if (lead === "dragons-mythic-beasts" || lead === "elemental-spellcraft") return "wyrms"
  if (lead === "arcane-mystery" || lead === "atmospheric-noir" || lead === "historical-mystery") return "forensic"
  if (tags.includes("dark-romantasy")) return "thorns"
  if (tags.includes("dragons-mythic-beasts")) return "wyrms"
  if (tags.includes("arcane-mystery")) return "forensic"
  return "hearth"
}

export function matchesMoodLens(book: ScoredBook, lens: MoodLens): boolean {
  if (lens === "all") return true
  const tone = computeTonalProfile(book)
  const tags = new Set([...(book.tags ?? []), ...(book.matched_tags ?? [])])
  switch (lens) {
    case "upcoming":
      return book.days_until_release === null || book.days_until_release >= 0
    case "sealed":
      return book.user_signal === "liked"
    case "high-magic":
      return tone.magic >= 4 || tags.has("dragons-mythic-beasts") || tags.has("elemental-spellcraft")
    case "forensic-mystery":
      return (
        tone.mystery >= 4 ||
        tags.has("arcane-mystery") ||
        tags.has("locked-room-puzzle") ||
        tags.has("bibliomystery") ||
        tags.has("cozy-whodunit")
      )
    case "dark-romantasy":
      return tone.intrigue >= 4 || tags.has("dark-romantasy") || tags.has("gaslamp-manners")
    case "hearth-folklore":
      return tags.has("cozy-tavern-hearth") || tags.has("whimsical-folklore")
  }
}

export interface RelatedLead {
  book: ScoredBook
  score: number
  clueLabel: string
}

/**
 * Deterministic silver-crimson bond leads linking a book to its closest
 * counterparts across the archive (shared series, author, tags & tonal axis).
 */
export function computeRelatedLeads(
  book: ScoredBook,
  allBooks: ScoredBook[],
  taste: TasteData,
  limit = 4
): RelatedLead[] {
  const ownTags = new Set([...(book.tags ?? []), ...(book.matched_tags ?? [])])
  const ownTone = computeTonalProfile(book)
  const results: RelatedLead[] = []

  for (const other of allBooks) {
    if (other.id === book.id || other.user_signal === "dismissed") continue
    let score = 0
    let clueLabel = ""

    if (book.series && other.series && book.series.toLowerCase() === other.series.toLowerCase()) {
      score += 5.0
      clueLabel = `Series: ${book.series}`
    } else if (
      (book.author_id && other.author_id && book.author_id === other.author_id) ||
      book.author.toLowerCase() === other.author.toLowerCase()
    ) {
      score += 3.8
      clueLabel = `Same Author`
    }

    const otherTags = [...new Set([...(other.tags ?? []), ...(other.matched_tags ?? [])])]
    const shared = otherTags.filter((t) => ownTags.has(t))
    score += shared.length * 1.45

    if (!clueLabel && shared.length > 0) {
      const leadShared = shared[0]
      const label = taste.tag_weights?.[leadShared]?.label ?? leadShared
      clueLabel = `Shared: ${label}`
    }

    const otherTone = computeTonalProfile(other)
    const dist =
      Math.abs(ownTone.gloom - otherTone.gloom) +
      Math.abs(ownTone.magic - otherTone.magic) +
      Math.abs(ownTone.mystery - otherTone.mystery) +
      Math.abs(ownTone.intrigue - otherTone.intrigue)
    const tonalSim = Math.max(0, 1.4 - dist * 0.14)
    score += tonalSim

    if (!clueLabel) {
      clueLabel = otherTone.verdict
    }

    if (score > 0.6) {
      results.push({ book: other, score, clueLabel })
    }
  }

  return results
    .sort((a, b) => b.score - a.score || b.book.match_score - a.book.match_score)
    .slice(0, limit)
}
