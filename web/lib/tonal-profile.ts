import type { ScoredBook, TasteData } from "./types"
import { subgenreEmblemPath } from "./assets"
import { getSubgenreStyle } from "./subgenres"

export type AtmosphereMode = "auto" | "rain" | "embers" | "moonlight" | "still"
export type WeatherPreset = "dragonfire" | "rain" | "hearth" | "moonlight" | "crucible"
export type SanctumChapter = "library" | "crucible" | "quiz" | "authors"
export type ShelfGrouping = "chronicle" | "genre" | "author" | "wall"

/**
 * Derive the live atmospheric weather preset from the currently spotlighted book
 * when weather is in Dynamic ("auto") mode.
 */
export function deriveWeatherForBook(book: ScoredBook | null): WeatherPreset {
  if (!book) return "hearth"
  const tags = new Set([...(book.tags ?? []), ...(book.matched_tags ?? [])])
  const tone = computeTonalProfile(book)

  if (tags.has("dark-romantasy") || tags.has("whimsical-folklore") || tone.intrigue >= 4) {
    return "moonlight"
  }
  if (tags.has("dragons-mythic-beasts") || tags.has("elemental-spellcraft") || (tone.magic >= 4 && tone.gloom >= 3)) {
    return "dragonfire"
  }
  if (tags.has("cozy-tavern-hearth") || tone.gloom <= 2) {
    return "hearth"
  }
  return "rain"
}

export interface TonalProfile {
  /** 1 = warm & light, 5 = grim & shadowed */
  gloom: number
  /** 1 = grounded/mundane, 5 = high magic & mythic beasts */
  magic: number
  /** 1 = low mystery, 5 = fair-play puzzle & forensic deduction */
  mystery: number
  /** 1 = low romance/intrigue, 5 = slow-burn romance & courtly intrigue */
  intrigue: number
  /** Short, grounded editorial note */
  verdict: string
}

export interface FluidShelfGroup {
  id: string
  numeral: string
  title: string
  subtitle: string
  accent: string
  medallionSrc: string | null
  books: ScoredBook[]
}

export interface DynamicSector {
  id: string
  numeral: string
  label: string
  accent: string
  medallionSrc: string | null
  tagKeys: string[]
}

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
  "mythic-retelling": { gloom: 3.4, magic: 4.4, mystery: 2.5, intrigue: 3.8 },
  "epic-political-fantasy": { gloom: 3.9, magic: 4.1, mystery: 2.8, intrigue: 4.8 },
  "arcane-heist-noir": { gloom: 3.7, magic: 3.5, mystery: 4.2, intrigue: 4.4 },
  "historical-speculative": { gloom: 3.8, magic: 3.4, mystery: 3.9, intrigue: 3.6 },
  "weird-surreal": { gloom: 4.3, magic: 4.6, mystery: 4.1, intrigue: 2.9 },
  "folk-horror-haunting": { gloom: 5.0, magic: 3.6, mystery: 4.0, intrigue: 2.8 },
}

const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]

export function toRoman(index: number): string {
  return ROMAN_NUMERALS[index] ?? String(index + 1)
}

export function computeTonalProfile(book: ScoredBook): TonalProfile {
  const tags = [...new Set([...(book.tags ?? []), ...(book.matched_tags ?? [])])]
  const hits = tags.map((t) => TAG_TONES[t]).filter((x): x is RawTagTone => Boolean(x))
  if (hits.length === 0) {
    return { gloom: 3, magic: 3, mystery: 3, intrigue: 3, verdict: "Unclassified" }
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

  let verdict = "General Fiction"
  if (intrigue >= 4 && magic >= 4) verdict = "Dark Romantasy & Magic"
  else if (magic >= 4 && mystery >= 4) verdict = "Arcane Forensics"
  else if (magic >= 4 && gloom >= 4) verdict = "Dark High Magic"
  else if (magic >= 4 && gloom <= 2) verdict = "Cozy Fantasy"
  else if (magic >= 4) verdict = "Mythic & Elemental"
  else if (mystery >= 4 && gloom >= 4) verdict = "Atmospheric Mystery"
  else if (mystery >= 4 && gloom <= 2) verdict = "Cozy Whodunit"
  else if (mystery >= 4) verdict = "Fair-Play Mystery"
  else if (intrigue >= 4) verdict = "Courtly Intrigue"

  return { gloom, magic, mystery, intrigue, verdict }
}

/**
 * Dynamically groups the reader's books according to their active view choice
 * (Release Chronicle, Active Genres, Authors, or a Single Uninterrupted Wall).
 * Adapts automatically to whatever authors and tags exist in the catalog.
 */
export function buildFluidShelves(
  books: ScoredBook[],
  grouping: ShelfGrouping,
  taste: TasteData
): FluidShelfGroup[] {
  const rankSort = (a: ScoredBook, b: ScoredBook) => {
    const sealedDiff = (b.user_signal === "liked" ? 1 : 0) - (a.user_signal === "liked" ? 1 : 0)
    if (sealedDiff !== 0) return sealedDiff
    return b.match_score - a.match_score
  }

  if (grouping === "wall") {
    if (books.length === 0) return []
    return [
      {
        id: "wall-all",
        numeral: "",
        title: "",
        subtitle: "",
        accent: "#d8863c",
        medallionSrc: null,
        books: [...books].sort(rankSort),
      },
    ]
  }

  if (grouping === "chronicle") {
    const arrivingSoon = books
      .filter((b) => b.days_until_release !== null && b.days_until_release >= 0 && b.days_until_release <= 45)
      .sort((a, b) => (a.days_until_release ?? 999) - (b.days_until_release ?? 999))
    const forthcoming = books
      .filter((b) => b.days_until_release !== null && b.days_until_release > 45)
      .sort((a, b) => (a.days_until_release ?? 999) - (b.days_until_release ?? 999))
    const published = books
      .filter((b) => b.days_until_release !== null && b.days_until_release < 0)
      .sort((a, b) => (b.days_until_release ?? -999) - (a.days_until_release ?? -999))
    const tba = books.filter((b) => b.days_until_release === null).sort(rankSort)

    const raw: Omit<FluidShelfGroup, "numeral">[] = [
      {
        id: "arriving",
        title: "Arriving Soon",
        subtitle: "Within the next 45 days",
        accent: "#d8863c",
        medallionSrc: subgenreEmblemPath("arcane-mystery"),
        books: arrivingSoon,
      },
      {
        id: "forthcoming",
        title: "Forthcoming",
        subtitle: "Scheduled beyond 45 days",
        accent: "#a64d68",
        medallionSrc: subgenreEmblemPath("dark-romantasy"),
        books: forthcoming,
      },
      {
        id: "published",
        title: "Recently Published",
        subtitle: "Out now and ready to read",
        accent: "#c9964c",
        medallionSrc: subgenreEmblemPath("bibliomystery"),
        books: published,
      },
      {
        id: "tba",
        title: "TBA & Rumored",
        subtitle: "Awaiting confirmed release dates",
        accent: "#61768c",
        medallionSrc: subgenreEmblemPath("locked-room-puzzle"),
        books: tba,
      },
    ]
    return raw
      .filter((g) => g.books.length > 0)
      .map((g, i) => ({ ...g, numeral: toRoman(i) }))
  }

  if (grouping === "author") {
    const map = new Map<string, ScoredBook[]>()
    for (const b of books) {
      const key = b.author || "Unknown Author"
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(b)
    }
    return [...map.entries()]
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .map(([authorName, list], i) => {
        const sorted = [...list].sort(rankSort)
        const leadTag = sorted[0]?.tags?.[0] ?? sorted[0]?.matched_tags?.[0]
        const style = getSubgenreStyle(leadTag)
        return {
          id: `author-${i}-${authorName}`,
          numeral: toRoman(i),
          title: authorName,
          subtitle: sorted[0]?.series ? `Includes ${sorted[0].series}` : `${sorted.length} tracked`,
          accent: style.hex,
          medallionSrc: subgenreEmblemPath(leadTag),
          books: sorted,
        }
      })
  }

  // grouping === "genre": fluidly derived from each book's primary tag
  const byTag = new Map<string, ScoredBook[]>()
  for (const b of books) {
    const primary = b.tags?.[0] ?? b.matched_tags?.[0] ?? "untagged"
    if (!byTag.has(primary)) byTag.set(primary, [])
    byTag.get(primary)!.push(b)
  }

  return [...byTag.entries()]
    .sort((a, b) => {
      const wa = taste.tag_weights?.[a[0]]?.weight ?? 1
      const wb = taste.tag_weights?.[b[0]]?.weight ?? 1
      return b[1].length - a[1].length || wb - wa || a[0].localeCompare(b[0])
    })
    .map(([tagKey, list], i) => {
      const meta = taste.tag_weights?.[tagKey]
      const style = getSubgenreStyle(tagKey)
      return {
        id: `genre-${tagKey}`,
        numeral: toRoman(i),
        title: meta?.label ?? (tagKey === "untagged" ? "Uncategorized" : tagKey.replace(/-/g, " ")),
        subtitle: meta?.description ?? "Shelved by primary tag",
        accent: style.hex,
        medallionSrc: subgenreEmblemPath(tagKey),
        books: [...list].sort(rankSort),
      }
    })
}

/**
 * Dynamically derives up to 4 compass sectors for the Runic Astrolabe from
 * whatever genres dominate the user's current library — zero hardcoded houses.
 */
export function buildAstrolabeSectors(books: ScoredBook[], taste: TasteData): DynamicSector[] {
  const counts = new Map<string, number>()
  for (const b of books) {
    const primary = b.tags?.[0] ?? b.matched_tags?.[0]
    if (!primary) continue
    counts.set(primary, (counts.get(primary) ?? 0) + 1)
  }

  const ranked = [...counts.entries()]
    .sort((a, b) => {
      const wa = taste.tag_weights?.[a[0]]?.weight ?? 1
      const wb = taste.tag_weights?.[b[0]]?.weight ?? 1
      return b[1] - a[1] || wb - wa
    })
    .map(([k]) => k)

  const top = ranked.slice(0, 4)
  if (top.length === 0) {
    return [
      {
        id: "all",
        numeral: "I",
        label: "Archive",
        accent: "#cfa15a",
        medallionSrc: subgenreEmblemPath("arcane-mystery"),
        tagKeys: [],
      },
    ]
  }

  return top.map((tagKey, i) => {
    const meta = taste.tag_weights?.[tagKey]
    const style = getSubgenreStyle(tagKey)
    return {
      id: tagKey,
      numeral: toRoman(i),
      label: meta?.label ?? tagKey.replace(/-/g, " "),
      accent: style.hex,
      medallionSrc: subgenreEmblemPath(tagKey),
      tagKeys: [tagKey],
    }
  })
}

export function sectorIndexForBook(book: ScoredBook, sectors: DynamicSector[]): number {
  if (sectors.length <= 1) return 0
  const tags = [...(book.tags ?? []), ...(book.matched_tags ?? [])]
  for (const t of tags) {
    const idx = sectors.findIndex((s) => s.tagKeys.includes(t))
    if (idx !== -1) return idx
  }
  // Fallback: map smoothly by dominant tonal axis
  const tone = computeTonalProfile(book)
  const axes = [tone.magic, tone.mystery, tone.intrigue, 6 - tone.gloom]
  const best = axes.indexOf(Math.max(...axes))
  return best % sectors.length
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
      clueLabel = "Same Author"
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
