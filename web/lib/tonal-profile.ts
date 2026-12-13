import type { ScoredBook } from "./types"

export interface TonalProfile {
  /** 1 = warm hearthlight, 5 = grim & shadowed */
  gloom: number
  /** 1 = mundane sleuth, 5 = high dragons & elemental sorcery */
  arcana: number
  /** 1 = quest & wonder, 5 = fair-play clue puzzle */
  mystery: number
  /** Short poetic archival classification */
  verdict: string
}

export type MoodLens = "all" | "grim-arcane" | "dragons-magic" | "sharp-puzzle" | "hearth-folklore"

export const MOOD_LENSES: { id: MoodLens; label: string; blurb: string }[] = [
  { id: "all", label: "All Shelves", blurb: "Every volume in the archive" },
  { id: "grim-arcane", label: "Grim & Arcane", blurb: "Shadowed magic, cursed courts & dark sleuths" },
  { id: "dragons-magic", label: "Dragons & Sorcery", blurb: "Beasts, elemental vigor & high wonder" },
  { id: "sharp-puzzle", label: "Clue & Whodunit", blurb: "Locked rooms, bookshop murders & fair-play deduction" },
  { id: "hearth-folklore", label: "Hearth & Folklore", blurb: "Candlelit sanctuary, fae bargains & found family" },
]

const TAG_TONES: Record<string, { gloom: number; arcana: number; mystery: number }> = {
  "arcane-mystery": { gloom: 4.1, arcana: 4.2, mystery: 4.8 },
  "dragons-mythic-beasts": { gloom: 3.1, arcana: 5.0, mystery: 2.2 },
  "elemental-spellcraft": { gloom: 3.8, arcana: 4.9, mystery: 2.5 },
  "locked-room-puzzle": { gloom: 3.6, arcana: 1.2, mystery: 5.0 },
  "whimsical-folklore": { gloom: 2.9, arcana: 4.1, mystery: 2.6 },
  "cozy-tavern-hearth": { gloom: 1.5, arcana: 3.4, mystery: 1.8 },
  "cozy-whodunit": { gloom: 2.2, arcana: 1.0, mystery: 4.6 },
  bibliomystery: { gloom: 3.3, arcana: 1.7, mystery: 4.7 },
  "gaslamp-manners": { gloom: 3.7, arcana: 3.6, mystery: 3.4 },
  "historical-mystery": { gloom: 3.4, arcana: 1.4, mystery: 4.4 },
  "atmospheric-noir": { gloom: 4.9, arcana: 1.8, mystery: 4.3 },
}

export function computeTonalProfile(book: ScoredBook): TonalProfile {
  const tags = [...new Set([...(book.tags ?? []), ...(book.matched_tags ?? [])])]
  const hits = tags.map((t) => TAG_TONES[t]).filter((x): x is NonNullable<typeof x> => Boolean(x))
  if (hits.length === 0) {
    return { gloom: 3, arcana: 3, mystery: 3, verdict: "Unclassified Volume" }
  }
  const avg = (fn: (h: { gloom: number; arcana: number; mystery: number }) => number) => {
    // Weight the book's leading tags more strongly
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
  const arcana = avg((h) => h.arcana)
  const mystery = avg((h) => h.mystery)

  let verdict = "Candlelit Volume"
  if (arcana >= 4 && mystery >= 4) verdict = "Arcane Investigation"
  else if (arcana >= 4 && gloom >= 4) verdict = "Grim Sorcery"
  else if (arcana >= 4 && gloom <= 2) verdict = "Hearth & Wonder"
  else if (arcana >= 4) verdict = "Draconic & Elemental"
  else if (mystery >= 4 && gloom >= 4) verdict = "Shadowed Murder"
  else if (mystery >= 4 && gloom <= 2) verdict = "Parlor Whodunit"
  else if (mystery >= 4) verdict = "Fair-Play Puzzle"

  return { gloom, arcana, mystery, verdict }
}

export function matchesMoodLens(book: ScoredBook, lens: MoodLens): boolean {
  if (lens === "all") return true
  const tone = computeTonalProfile(book)
  const tags = new Set([...(book.tags ?? []), ...(book.matched_tags ?? [])])
  switch (lens) {
    case "grim-arcane":
      return (tone.gloom >= 4 && (tone.arcana >= 3 || tone.mystery >= 4)) || tags.has("arcane-mystery") || tags.has("atmospheric-noir")
    case "dragons-magic":
      return tone.arcana >= 4 || tags.has("dragons-mythic-beasts") || tags.has("elemental-spellcraft")
    case "sharp-puzzle":
      return tone.mystery >= 4 || tags.has("locked-room-puzzle") || tags.has("bibliomystery") || tags.has("cozy-whodunit")
    case "hearth-folklore":
      return tone.gloom <= 3 && (tags.has("cozy-tavern-hearth") || tags.has("whimsical-folklore") || tags.has("gaslamp-manners"))
  }
}

export type CaseboardQuadrant = "dragons" | "arcane" | "folklore" | "mystery"

export const CASEBOARD_QUADRANTS: {
  id: CaseboardQuadrant
  numeral: string
  title: string
  subtitle: string
  accent: string
}[] = [
  {
    id: "dragons",
    numeral: "I",
    title: "Dragons & Elemental Vigor",
    subtitle: "Beasts, storms, alchemy & wild fire",
    accent: "#b84533",
  },
  {
    id: "arcane",
    numeral: "II",
    title: "Arcane Sleuths & Cursed Courts",
    subtitle: "Magical forensics, gaslamp sorcery & intrigue",
    accent: "#cf7b34",
  },
  {
    id: "folklore",
    numeral: "III",
    title: "Dark Folklore & Hearth",
    subtitle: "Fae bargains, sanctuary & candlelit taverns",
    accent: "#6d8c68",
  },
  {
    id: "mystery",
    numeral: "IV",
    title: "Locked Rooms & Whodunits",
    subtitle: "Fair-play puzzles, bookshops & period murder",
    accent: "#9e2f3c",
  },
]

export function quadrantForBook(book: ScoredBook): CaseboardQuadrant {
  const lead = book.tags?.[0] ?? book.matched_tags?.[0] ?? ""
  if (lead === "dragons-mythic-beasts" || lead === "elemental-spellcraft") return "dragons"
  if (lead === "arcane-mystery" || lead === "gaslamp-manners") return "arcane"
  if (lead === "whimsical-folklore" || lead === "cozy-tavern-hearth") return "folklore"
  return "mystery"
}
