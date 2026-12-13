"use client"

import * as React from "react"
import {
  BookOpenIcon,
  BookmarkIcon,
  CheckIcon,
  CompassIcon,
  CrownIcon,
  EyeIcon,
  FlameIcon,
  FlaskConicalIcon,
  GlobeIcon,
  HeartIcon,
  Loader2Icon,
  MoonIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  SparklesIcon,
  StampIcon,
  SunIcon,
  VenetianMaskIcon,
  XIcon,
} from "lucide-react"
import type { BookRecord, ScoredBook, TasteData } from "@/lib/types"
import type { SavedCrucibleBrew } from "@/lib/local-memory"
import type { HorizonNudge } from "@/lib/themes"
import { formatPrediction } from "@/lib/scoring"
import { getPrimarySubgenre } from "@/lib/subgenres"
import { computeTonalProfile } from "@/lib/tonal-profile"
import { DEFAULT_EDITION_LANGUAGE, type EditionLanguage, searchBooksLiveByQuery } from "@/lib/live-catalog"
import { normalize, stripSeriesSuffix } from "@/lib/covers"
import { spritePath, subgenreEmblemPath } from "@/lib/assets"
import { SpriteAnimation } from "./sprite-animation"
import { DecodedText } from "./decoded-text"

export interface MoodReagent {
  id: string
  label: string
  hint: string
  hex: string
  gloom: number
  magic: number
  mystery: number
  intrigue: number
  tags: string[]
  searchKeywords: string
  icon: "moon" | "flame" | "search" | "hearth" | "heart" | "crown" | "sun" | "eye" | "mask"
  frontier?: boolean
}

export const MOOD_REAGENTS: MoodReagent[] = [
  {
    id: "dark-grim",
    label: "Dark & Grim",
    hint: "Gothic shadows, haunted atmosphere, moral grit",
    hex: "#a82d3e",
    gloom: 5,
    magic: 3.2,
    mystery: 3.4,
    intrigue: 3.6,
    tags: ["atmospheric-noir", "dark-romantasy"],
    searchKeywords: "gothic dark fantasy novel",
    icon: "moon",
  },
  {
    id: "dragons-magic",
    label: "Dragons & High Magic",
    hint: "Mythic beasts, elemental power, epic stakes",
    hex: "#e08434",
    gloom: 3.2,
    magic: 5,
    mystery: 2.2,
    intrigue: 2.8,
    tags: ["dragons-mythic-beasts", "elemental-spellcraft"],
    searchKeywords: "dragon epic high fantasy magic",
    icon: "flame",
  },
  {
    id: "clever-mystery",
    label: "Clever Mystery",
    hint: "Clues, locked rooms, investigations & twists",
    hex: "#cfa15a",
    gloom: 3.3,
    magic: 2.2,
    mystery: 5,
    intrigue: 3,
    tags: ["arcane-mystery", "locked-room-puzzle", "bibliomystery"],
    searchKeywords: "fantasy mystery detective whodunit",
    icon: "search",
  },
  {
    id: "cozy-warm",
    label: "Cozy & Warm",
    hint: "Bookshops, taverns, found family, gentle comfort",
    hex: "#e2b262",
    gloom: 1.2,
    magic: 3.4,
    mystery: 2.4,
    intrigue: 2.1,
    tags: ["cozy-tavern-hearth", "cozy-whodunit"],
    searchKeywords: "cozy fantasy bookshop tavern",
    icon: "hearth",
  },
  {
    id: "dark-romance",
    label: "Dark Romance",
    hint: "Slow-burn tension, curses, forbidden attraction",
    hex: "#b9567c",
    gloom: 4.2,
    magic: 4.4,
    mystery: 2.8,
    intrigue: 5,
    tags: ["dark-romantasy", "whimsical-folklore"],
    searchKeywords: "dark romantasy gothic fantasy romance",
    icon: "heart",
  },
  {
    id: "courtly-schemes",
    label: "Political Intrigue",
    hint: "Rival houses, secret alliances, sharp banter",
    hex: "#7088a6",
    gloom: 3.8,
    magic: 3,
    mystery: 3.8,
    intrigue: 4.8,
    tags: ["gaslamp-manners", "historical-mystery"],
    searchKeywords: "fantasy court intrigue political conspiracy",
    icon: "crown",
  },
  {
    id: "mythic-oracles",
    label: "Mythic & Oracles",
    hint: "Ancient deities, tragic legends, sweeping dynasties",
    hex: "#d49b4b",
    gloom: 3.6,
    magic: 4.4,
    mystery: 2.6,
    intrigue: 4.3,
    tags: ["mythic-retelling", "epic-political-fantasy"],
    searchKeywords: "mythology retelling epic political fantasy novel",
    icon: "sun",
    frontier: true,
  },
  {
    id: "weird-labyrinth",
    label: "Weird & Labyrinth",
    hint: "Impossible houses, dark academia, secret histories",
    hex: "#9a72b0",
    gloom: 4.2,
    magic: 4.2,
    mystery: 4.1,
    intrigue: 3.2,
    tags: ["weird-surreal", "historical-speculative"],
    searchKeywords: "new weird labyrinth dark academia fantasy novel",
    icon: "eye",
    frontier: true,
  },
  {
    id: "heists-hauntings",
    label: "Heists & Folk Dread",
    hint: "Thieves' guilds, gothic manors, arcane cons & curses",
    hex: "#4f8a8b",
    gloom: 4.4,
    magic: 3.6,
    mystery: 4.1,
    intrigue: 3.8,
    tags: ["arcane-heist-noir", "folk-horror-haunting"],
    searchKeywords: "fantasy heist thieves guild folk horror gothic novel",
    icon: "mask",
    frontier: true,
  },
]

const STARTER_BREWS: { label: string; moodIds: string[] }[] = [
  { label: "Dark Dragon Epic", moodIds: ["dragons-magic", "dark-grim"] },
  { label: "Rainy Cozy Mystery", moodIds: ["clever-mystery", "cozy-warm"] },
  { label: "Gothic Dark Romance", moodIds: ["dark-romance", "dark-grim"] },
  { label: "Courtly Murder Plot", moodIds: ["clever-mystery", "courtly-schemes"] },
  { label: "Mythic Weird Labyrinth", moodIds: ["mythic-oracles", "weird-labyrinth"] },
  { label: "Arcane Guild Heist", moodIds: ["heists-hauntings", "clever-mystery"] },
]

export type CrucibleIngredient =
  | { kind: "mood"; id: string; mood: MoodReagent }
  | { kind: "book"; id: string; book: ScoredBook }

export interface ScryingCrucibleProps {
  books: ScoredBook[]
  taste: TasteData
  horizonNudges?: HorizonNudge[]
  todayIso: string | null
  preferredLanguage?: EditionLanguage
  seedBookId?: string | null
  customBrews?: SavedCrucibleBrew[]
  onSaveCustomBrew?: (brew: SavedCrucibleBrew) => void
  onDeleteCustomBrew?: (brewId: string) => void
  onConsumeSeedBook?: () => void
  onOpenBook: (book: ScoredBook) => void
  onOpenBookById?: (bookId: string) => void
  onHoverBookId: (bookId: string | null) => void
  onToggleSeal: (bookId: string) => void
  onAddDiscoveredBook: (book: BookRecord) => void
  onBrewThemeChange: (primaryHex: string, secondaryHex: string) => void
  onTriggerBurst: () => void
}

function ReagentIcon({ kind, className }: { kind: MoodReagent["icon"]; className?: string }) {
  switch (kind) {
    case "moon":
      return <MoonIcon className={className} />
    case "flame":
      return <FlameIcon className={className} />
    case "search":
      return <SearchIcon className={className} />
    case "hearth":
      return <SparklesIcon className={className} />
    case "heart":
      return <HeartIcon className={className} />
    case "crown":
      return <CrownIcon className={className} />
    case "sun":
      return <SunIcon className={className} />
    case "eye":
      return <EyeIcon className={className} />
    case "mask":
      return <VenetianMaskIcon className={className} />
  }
}

export function ScryingCrucible({
  books,
  taste,
  horizonNudges = [],
  todayIso,
  preferredLanguage = DEFAULT_EDITION_LANGUAGE,
  seedBookId,
  customBrews = [],
  onSaveCustomBrew,
  onDeleteCustomBrew,
  onConsumeSeedBook,
  onOpenBook,
  onOpenBookById,
  onHoverBookId,
  onToggleSeal,
  onAddDiscoveredBook,
  onBrewThemeChange,
  onTriggerBurst,
}: ScryingCrucibleProps) {
  const [ingredients, setIngredients] = React.useState<CrucibleIngredient[]>(() => {
    const seeded = seedBookId ? books.find((b) => b.id === seedBookId) : null
    if (seeded) {
      return [
        { kind: "book" as const, id: `book:${seeded.id}`, book: seeded },
        { kind: "mood" as const, id: "mood:dark-grim", mood: MOOD_REAGENTS[0] },
      ]
    }
    return [
      { kind: "mood" as const, id: "mood:dark-grim", mood: MOOD_REAGENTS[0] },
      { kind: "mood" as const, id: "mood:clever-mystery", mood: MOOD_REAGENTS[2] },
    ]
  })
  const [bookFilter, setBookFilter] = React.useState("")
  const [keywordNudge, setKeywordNudge] = React.useState("")
  const [dragOver, setDragOver] = React.useState(false)
  const [splashKey, setSplashKey] = React.useState(0)
  const [searchingOnline, setSearchingOnline] = React.useState(false)
  const [onlineResults, setOnlineResults] = React.useState<BookRecord[]>([])
  const [onlineQueryUsed, setOnlineQueryUsed] = React.useState<string | null>(null)
  const [onlineRecipeSig, setOnlineRecipeSig] = React.useState<string | null>(null)
  const [addedOnlineIds, setAddedOnlineIds] = React.useState<Record<string, boolean>>({})

  React.useEffect(() => {
    if (seedBookId) onConsumeSeedBook?.()
  }, [seedBookId, onConsumeSeedBook])

  // Keep book references in sync if the user seals/rates a book that is inside the crucible
  const syncedIngredients = React.useMemo<CrucibleIngredient[]>(() => {
    return ingredients.map((item) => {
      if (item.kind !== "book") return item
      const fresh = books.find((b) => b.id === item.book.id)
      return fresh ? { ...item, book: fresh } : item
    })
  }, [ingredients, books])

  const activeIds = React.useMemo(
    () => new Set(syncedIngredients.map((i) => i.id)),
    [syncedIngredients]
  )

  const addMood = (mood: MoodReagent) => {
    const key = `mood:${mood.id}`
    setIngredients((prev) => {
      if (prev.some((i) => i.id === key)) {
        return prev.filter((i) => i.id !== key)
      }
      const next = [...prev, { kind: "mood" as const, id: key, mood }]
      return next.length > 3 ? next.slice(next.length - 3) : next
    })
    setSplashKey((k) => k + 1)
    onTriggerBurst()
  }

  const addBook = (book: ScoredBook) => {
    const key = `book:${book.id}`
    setIngredients((prev) => {
      if (prev.some((i) => i.id === key)) {
        return prev.filter((i) => i.id !== key)
      }
      const next = [...prev, { kind: "book" as const, id: key, book }]
      return next.length > 3 ? next.slice(next.length - 3) : next
    })
    setSplashKey((k) => k + 1)
    onTriggerBurst()
  }

  const removeIngredient = (id: string) => {
    setIngredients((prev) => prev.filter((i) => i.id !== id))
  }

  const applyStarterBrew = (moodIds: string[]) => {
    const picked: CrucibleIngredient[] = moodIds
      .map((id) => MOOD_REAGENTS.find((m) => m.id === id))
      .filter((m): m is MoodReagent => Boolean(m))
      .map((mood) => ({ kind: "mood", id: `mood:${mood.id}`, mood }))
    setIngredients(picked)
    setSplashKey((k) => k + 1)
    onTriggerBurst()
  }

  const applySavedBrew = (brew: SavedCrucibleBrew) => {
    const resolved: CrucibleIngredient[] = []
    for (const item of brew.items) {
      if (item.kind === "mood") {
        const mood = MOOD_REAGENTS.find((m) => m.id === item.id)
        if (mood) resolved.push({ kind: "mood", id: `mood:${mood.id}`, mood })
      } else {
        const book = books.find((b) => b.id === item.id)
        if (book) resolved.push({ kind: "book", id: `book:${book.id}`, book })
      }
    }
    if (resolved.length > 0) {
      setIngredients(resolved.slice(0, 3))
      setSplashKey((k) => k + 1)
      onTriggerBurst()
    }
  }

  const handlePinCurrentBrew = () => {
    if (!onSaveCustomBrew || syncedIngredients.length === 0) return
    const items = syncedIngredients.map((item) =>
      item.kind === "mood"
        ? { kind: "mood" as const, id: item.mood.id }
        : { kind: "book" as const, id: item.book.id }
    )
    const id = items.map((x) => `${x.kind}:${x.id}`).join("|")
    const shortLabels = syncedIngredients.map((item) =>
      item.kind === "mood" ? item.mood.label : item.book.title.split(":")[0].slice(0, 18)
    )
    onSaveCustomBrew({
      id,
      label: shortLabels.join(" + "),
      items,
    })
    onTriggerBurst()
  }

  // Compute blended tonal recipe & live crucible flame/liquid colors
  const brewProfile = React.useMemo(() => {
    if (syncedIngredients.length === 0) {
      return {
        gloom: 3,
        magic: 3,
        mystery: 3,
        intrigue: 3,
        tags: new Map<string, number>(),
        primaryHex: "#d8863c",
        secondaryHex: "#8c1d28",
        recipeTitle: "Empty Crucible",
        searchQuery: "dark fantasy mystery novel",
      }
    }

    let gloom = 0
    let magic = 0
    let mystery = 0
    let intrigue = 0
    const tags = new Map<string, number>()
    const colors: string[] = []
    const labels: string[] = []
    const queryParts: string[] = []

    for (const item of syncedIngredients) {
      if (item.kind === "mood") {
        gloom += item.mood.gloom
        magic += item.mood.magic
        mystery += item.mood.mystery
        intrigue += item.mood.intrigue
        colors.push(item.mood.hex)
        labels.push(item.mood.label)
        queryParts.push(item.mood.searchKeywords)
        for (const t of item.mood.tags) {
          tags.set(t, (tags.get(t) ?? 0) + 1.4)
        }
      } else {
        const tone = computeTonalProfile(item.book)
        gloom += tone.gloom
        magic += tone.magic
        mystery += tone.mystery
        intrigue += tone.intrigue
        const bookColor = getPrimarySubgenre(item.book.tags).style.hex
        colors.push(bookColor)
        labels.push(item.book.title)
        const primaryTag = item.book.tags?.[0]
        const primaryTagLabel = primaryTag
          ? taste.tag_weights?.[primaryTag]?.label ?? primaryTag.replace(/-/g, " ")
          : "fantasy"
        queryParts.push(`${primaryTagLabel} ${item.book.author.split(" ").slice(-1)[0] ?? ""}`.trim())
        for (const t of [...(item.book.tags ?? []), ...(item.book.matched_tags ?? [])]) {
          tags.set(t, (tags.get(t) ?? 0) + 1.2)
        }
      }
    }

    const n = syncedIngredients.length
    const primaryHex = colors[0] ?? "#d8863c"
    const secondaryHex = colors[1] ?? colors[0] ?? "#8c1d28"

    // Build a focused, clean search query for Apple Books + Open Library
    const dedupWords = [...new Set(queryParts.join(" ").split(/\s+/).filter(Boolean))].slice(0, 5)

    return {
      gloom: Number((gloom / n).toFixed(1)),
      magic: Number((magic / n).toFixed(1)),
      mystery: Number((mystery / n).toFixed(1)),
      intrigue: Number((intrigue / n).toFixed(1)),
      tags,
      primaryHex,
      secondaryHex,
      recipeTitle: labels.join(" + "),
      searchQuery: dedupWords.join(" "),
    }
  }, [syncedIngredients, taste.tag_weights])

  // Sync live brew colors to the 60fps reactive weather canvas!
  React.useEffect(() => {
    onBrewThemeChange(brewProfile.primaryHex, brewProfile.secondaryHex)
  }, [brewProfile.primaryHex, brewProfile.secondaryHex, onBrewThemeChange])

  // Rank best-matching books from the user's library (excluding books currently inside the crucible)
  const libraryMatches = React.useMemo(() => {
    const insideBookIds = new Set(
      syncedIngredients.filter((i) => i.kind === "book").map((i) => i.book.id)
    )
    const pool = books.filter((b) => b.user_signal !== "dismissed" && !insideBookIds.has(b.id))
    if (syncedIngredients.length === 0) {
      return pool
        .slice()
        .sort((a, b) => b.match_score - a.match_score)
        .slice(0, 6)
        .map((book) => ({
          book,
          blendPct: book.match_score,
          reason: `Top-rated pick in your library (${formatPrediction(book.prediction)})`,
        }))
    }

    const insideAuthors = new Set(
      syncedIngredients
        .filter((i) => i.kind === "book")
        .map((i) => i.book.author.toLowerCase())
    )

    return pool
      .map((book) => {
        const tone = computeTonalProfile(book)
        const dist =
          Math.abs(tone.gloom - brewProfile.gloom) +
          Math.abs(tone.magic - brewProfile.magic) +
          Math.abs(tone.mystery - brewProfile.mystery) +
          Math.abs(tone.intrigue - brewProfile.intrigue)
        // Max Manhattan distance across 4 axes of 1..5 is 16
        const tonalSim = Math.max(0, 1 - dist / 14)

        const bookTags = [...new Set([...(book.tags ?? []), ...(book.matched_tags ?? [])])]
        let tagHitScore = 0
        const matchedLabels: string[] = []
        for (const t of bookTags) {
          const w = brewProfile.tags.get(t)
          if (w) {
            tagHitScore += w
            matchedLabels.push(taste.tag_weights?.[t]?.label ?? t.replace(/-/g, " "))
          }
        }
        const tagNorm = Math.min(1, tagHitScore / 2.6)
        const sameAuthorBoost = insideAuthors.has(book.author.toLowerCase()) ? 0.08 : 0
        const tasteNorm = Math.max(0, Math.min(1, book.match_score / 100))

        const rawScore = tonalSim * 0.56 + tagNorm * 0.3 + tasteNorm * 0.14 + sameAuthorBoost
        const blendPct = Math.max(42, Math.min(99, Math.round(rawScore * 100)))

        let reason = ""
        if (matchedLabels.length > 0) {
          reason = `Matches ${matchedLabels.slice(0, 2).join(" & ")}`
        } else {
          const axes = [
            { name: "Darkness", diff: Math.abs(tone.gloom - brewProfile.gloom) },
            { name: "Magic", diff: Math.abs(tone.magic - brewProfile.magic) },
            { name: "Mystery", diff: Math.abs(tone.mystery - brewProfile.mystery) },
            { name: "Romance", diff: Math.abs(tone.intrigue - brewProfile.intrigue) },
          ].sort((a, b) => a.diff - b.diff)
          reason = `Closest match on ${axes[0].name} & ${axes[1].name} (${tone.verdict})`
        }

        return { book, blendPct, reason }
      })
      .sort((a, b) => b.blendPct - a.blendPct || b.book.match_score - a.book.match_score)
      .slice(0, 6)
  }, [books, syncedIngredients, brewProfile, taste.tag_weights])

  // Filtered library shelf for picking books to toss into the crucible
  const pickableBooks = React.useMemo(() => {
    const q = bookFilter.trim().toLowerCase()
    const pool = books.filter((b) => b.user_signal !== "dismissed")
    if (!q) return pool.slice(0, 14)
    return pool
      .filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          (b.tags ?? []).some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 14)
  }, [books, bookFilter])

  const currentRecipeSig = `${brewProfile.recipeTitle}::${keywordNudge.trim().toLowerCase()}`
  const currentBrewPinnedId = syncedIngredients
    .map((item) => (item.kind === "mood" ? `mood:${item.mood.id}` : `book:${item.book.id}`))
    .join("|")
  const isCurrentBrewPinned = Boolean(
    currentBrewPinnedId && customBrews.some((b) => b.id === currentBrewPinnedId)
  )

  // Live online discovery powered by Apple Books + Open Library (free, $0, CORS *)
  const handleSearchOnline = async () => {
    if (searchingOnline) return
    setSearchingOnline(true)
    setSplashKey((k) => k + 1)
    onTriggerBurst()
    const nudge = keywordNudge.trim()
    const q = nudge ? `${brewProfile.searchQuery} ${nudge}` : brewProfile.searchQuery
    setOnlineQueryUsed(q)
    setOnlineRecipeSig(currentRecipeSig)

    const excludeIds = new Set(books.map((b) => b.id))
    const excludeNormTitles = new Set(books.map((b) => normalize(stripSeriesSuffix(b.title))))
    const fallbackTags = [...brewProfile.tags.keys()].slice(0, 2)

    try {
      const found = await searchBooksLiveByQuery(q, {
        knownTagKeys: Object.keys(taste.tag_weights ?? {}),
        fallbackTags,
        excludeIds,
        excludeNormTitles,
        limit: 6,
        todayIso: todayIso ?? undefined,
        language: preferredLanguage,
      })
      setOnlineResults(found)
    } finally {
      setSearchingOnline(false)
    }
  }

  // Drag-and-drop handlers for tossing books or mood vials into the Crucible
  const handleDropOnCrucible = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragOver(false)
    const raw = e.dataTransfer.getData("text/plain")
    if (!raw) return
    if (raw.startsWith("mood:")) {
      const id = raw.slice(5)
      const mood = MOOD_REAGENTS.find((m) => m.id === id)
      if (mood && !activeIds.has(raw)) addMood(mood)
    } else if (raw.startsWith("book:")) {
      const id = raw.slice(5)
      const book = books.find((b) => b.id === id)
      if (book && !activeIds.has(raw)) addBook(book)
    }
  }

  const slots = [0, 1, 2].map((idx) => syncedIngredients[idx] ?? null)

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-5 pt-2 pb-20 sm:px-9 lg:px-12">
      {/* Compact Header & Starter Brews */}
      <header className="flex flex-col gap-3 border-b border-[#b69872]/18 pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-[#d8863c] uppercase">
            Mix &amp; Discover · Alchemist&apos;s Scrying Crucible
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold text-[#f5ebd8] sm:text-4xl">
            Blend Books &amp; Moods to Find Your Next Read
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#a69b89]">
            Click or drag up to 3 mood vials and books from your library into the crucible. Watch the mix shift live,
            see your best library matches, or summon fresh books online.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[9.5px] tracking-wider text-[#8d8374] uppercase">
            Quick Mixes:
          </span>
          {STARTER_BREWS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyStarterBrew(preset.moodIds)}
              className="cursor-pointer rounded border border-[#b69872]/25 bg-[#120e10]/90 px-2.5 py-1 font-mono text-[10px] text-[#dfd4c2] transition-colors hover:border-[#d8863c] hover:bg-[#231712] hover:text-[#f8eedb]"
            >
              {preset.label}
            </button>
          ))}
          {customBrews.map((brew) => (
            <span
              key={brew.id}
              className="inline-flex items-center overflow-hidden rounded border border-[#cfa15a]/45 bg-[#201610]/90"
            >
              <button
                type="button"
                onClick={() => applySavedBrew(brew)}
                title={`Load pinned mix: ${brew.label}`}
                className="cursor-pointer px-2 py-1 font-mono text-[10px] text-[#f4d8a6] hover:bg-[#2d1e14]"
              >
                ★ {brew.label}
              </button>
              {onDeleteCustomBrew && (
                <button
                  type="button"
                  onClick={() => onDeleteCustomBrew(brew.id)}
                  aria-label={`Remove pinned mix ${brew.label}`}
                  className="cursor-pointer border-l border-[#cfa15a]/25 px-1.5 py-1 text-[#9b8d7a] hover:bg-[#3a161b] hover:text-white"
                >
                  <XIcon className="size-2.5" />
                </button>
              )}
            </span>
          ))}
          {syncedIngredients.length > 0 && (
            <button
              type="button"
              onClick={() => setIngredients([])}
              title="Empty the crucible"
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#b69872]/20 bg-[#0d0b0c] px-2.5 py-1 font-mono text-[10px] text-[#948a7a] hover:border-[#b83240] hover:text-[#f2d0d4]"
            >
              <RotateCcwIcon className="size-3" />
              Clear
            </button>
          )}
        </div>
      </header>

      {/* ============================================================
          MAIN 3-COLUMN ALCHEMY WORKBENCH
          ============================================================ */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(300px,0.92fr)_minmax(340px,1fr)_minmax(340px,1.08fr)]">
        {/* LEFT COLUMN: MOOD VIALS + PICK A BOOK FROM LIBRARY */}
        <section
          aria-label="Crucible Ingredients"
          className="flex flex-col gap-4 rounded-lg border border-[#b69872]/22 bg-[#0e0c0d]/88 p-4 shadow-2xl backdrop-blur-xs"
        >
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#cfa15a] uppercase">
                1. Add Mood Vials
              </h2>
              <span className="font-mono text-[9.5px] text-[#8d8374]">Click or drag</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {MOOD_REAGENTS.map((mood) => {
                const active = activeIds.has(`mood:${mood.id}`)
                return (
                  <button
                    key={mood.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", `mood:${mood.id}`)
                      e.dataTransfer.effectAllowed = "copy"
                    }}
                    onClick={() => addMood(mood)}
                    data-active={active ? "true" : undefined}
                    className="eg-vial-pill group flex cursor-pointer flex-col gap-1 rounded-md border p-2.5 text-left transition-all"
                    style={
                      {
                        "--vial-color": mood.hex,
                        borderColor: active ? mood.hex : "rgba(182, 152, 114, 0.2)",
                        backgroundColor: active ? "rgba(26, 18, 18, 0.96)" : "rgba(15, 13, 14, 0.85)",
                      } as React.CSSProperties
                    }
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#f3e8d6]">
                        <span
                          className="flex size-5 shrink-0 items-center justify-center rounded-full border border-white/15"
                          style={{ backgroundColor: `${mood.hex}33`, color: mood.hex }}
                        >
                          <ReagentIcon kind={mood.icon} className="size-3" />
                        </span>
                        <span className="truncate">{mood.label}</span>
                      </span>
                      {active && <CheckIcon className="size-3.5 shrink-0 text-[#f0c784]" />}
                    </div>
                    <span className="line-clamp-2 text-[10.5px] leading-snug text-[#9c9282]">
                      {mood.hint}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="border-t border-[#b69872]/15 pt-3.5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#cfa15a] uppercase">
                2. Or Drop Books You Love
              </h2>
              <span className="font-mono text-[9.5px] text-[#8d8374]">Up to 3 total</span>
            </div>

            <div className="relative mb-2.5">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[#8d8374]" />
              <input
                type="text"
                value={bookFilter}
                onChange={(e) => setBookFilter(e.target.value)}
                placeholder="Filter your library by title or author..."
                className="w-full rounded border border-[#b69872]/22 bg-[#0a090a] py-1.5 pr-3 pl-8 text-xs text-[#f3e8d6] outline-none placeholder:text-[#726a5e] focus:border-[#cfa15a]/60"
              />
            </div>

            <div className="grid max-h-[280px] grid-cols-1 gap-1.5 overflow-y-auto pr-1">
              {pickableBooks.map((book) => {
                const inMix = activeIds.has(`book:${book.id}`)
                return (
                  <button
                    key={book.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", `book:${book.id}`)
                      e.dataTransfer.effectAllowed = "copy"
                    }}
                    onClick={() => addBook(book)}
                    onMouseEnter={() => onHoverBookId(book.id)}
                    onMouseLeave={() => onHoverBookId(null)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded border p-1.5 text-left transition-colors ${
                      inMix
                        ? "border-[#d8863c]/75 bg-[#241812]"
                        : "border-[#b69872]/15 bg-[#120f10]/85 hover:border-[#cfa15a]/50 hover:bg-[#191416]"
                    }`}
                  >
                    <div className="h-11 w-7 shrink-0 overflow-hidden rounded-xs border border-[#b69872]/25 bg-black">
                      {book.cover_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={book.cover_url}
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-mono text-[7px] text-[#cfa15a]">
                          TBA
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display truncate text-sm font-semibold text-[#f3e8d6]">
                        {book.title}
                      </div>
                      <div className="truncate text-[11px] text-[#9b907f]">{book.author}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                        inMix
                          ? "bg-[#d8863c]/25 text-[#f5d399]"
                          : "text-[#948a7a]"
                      }`}
                    >
                      {inMix ? "In Mix" : "+ Add"}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* CENTER COLUMN: THE ANIMATED DARK-GLASS SCRYING CRUCIBLE */}
        <section
          aria-label="Alchemist's Scrying Crucible"
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDropOnCrucible}
          className="eg-crucible-stage relative flex flex-col items-center rounded-xl border p-5 text-center shadow-2xl backdrop-blur-xs transition-all"
          style={
            {
              "--brew-a": brewProfile.primaryHex,
              "--brew-b": brewProfile.secondaryHex,
              borderColor: dragOver ? "#f0c784" : "rgba(207, 161, 90, 0.3)",
              boxShadow: dragOver
                ? `0 0 42px ${brewProfile.primaryHex}55, inset 0 0 36px ${brewProfile.primaryHex}33`
                : undefined,
            } as React.CSSProperties
          }
        >
          {/* 3 Active Ingredient Slots Hovering Above the Crucible Mouth */}
          <div className="relative z-10 grid w-full grid-cols-3 gap-2">
            {slots.map((slot, idx) =>
              slot ? (
                <div
                  key={slot.id}
                  className="group relative flex items-center gap-2 rounded-md border border-[#cfa15a]/45 bg-[#151112]/95 px-2 py-1.5 text-left shadow-lg"
                >
                  {slot.kind === "book" ? (
                    <div className="h-8 w-5 shrink-0 overflow-hidden rounded-xs bg-black">
                      {slot.book.cover_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={slot.book.cover_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-mono text-[6px] text-[#cfa15a]">
                          TBA
                        </div>
                      )}
                    </div>
                  ) : (
                    <span
                      className="flex size-6 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: `${slot.mood.hex}33`,
                        color: slot.mood.hex,
                      }}
                    >
                      <ReagentIcon kind={slot.mood.icon} className="size-3.5" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate font-mono text-[10px] font-semibold text-[#f3e8d6]">
                    {slot.kind === "book" ? slot.book.title : slot.mood.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeIngredient(slot.id)}
                    aria-label={`Remove ${slot.kind === "book" ? slot.book.title : slot.mood.label}`}
                    className="cursor-pointer rounded p-0.5 text-[#8d8374] hover:bg-white/10 hover:text-white"
                  >
                    <XIcon className="size-3" />
                  </button>
                </div>
              ) : (
                <div
                  key={`empty-${idx}`}
                  className="flex h-[42px] items-center justify-center rounded-md border border-dashed border-[#b69872]/25 bg-[#0b090a]/65 px-2 font-mono text-[9.5px] text-[#7a7164]"
                >
                  Slot {idx + 1} · Drop here
                </div>
              )
            )}
          </div>

          {/* Animated Dark-Glass Alchemical Vessel */}
          <div
            key={splashKey}
            className="eg-crucible-vessel relative my-4 flex h-[288px] w-[288px] items-center justify-center"
          >
            {dragOver && (
              <div className="pointer-events-none absolute top-5 z-30 animate-pulse rounded-full border border-[#f0c784]/80 bg-[#24160e]/95 px-3.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#f9ebd4] uppercase shadow-[0_0_24px_rgba(216,134,60,0.55)]">
                Release to Drop into Crucible
              </div>
            )}
            {/* Radiant Behind-Vessel Glow */}
            <div
              aria-hidden="true"
              className="eg-crucible-aura"
              style={{
                background: `radial-gradient(circle, ${brewProfile.primaryHex}55 0%, ${brewProfile.secondaryHex}2a 48%, transparent 74%)`,
              }}
            />

            {/* Illustrated SVG Dark-Glass Alembic / Chalice with Live Swirling Liquid & Hearth Flames */}
            <svg
              viewBox="0 0 300 300"
              className="relative z-10 h-full w-full drop-shadow-[0_24px_38px_rgba(0,0,0,0.92)]"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="crucibleLiquid" cx="50%" cy="46%" r="54%">
                  <stop offset="0%" stopColor="#fff3d6" stopOpacity="0.92" />
                  <stop offset="32%" stopColor={brewProfile.primaryHex} stopOpacity="0.92" />
                  <stop offset="76%" stopColor={brewProfile.secondaryHex} stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#140c0e" stopOpacity="1" />
                </radialGradient>
                <linearGradient id="brassRim" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#5e4626" />
                  <stop offset="28%" stopColor="#e2bc7a" />
                  <stop offset="52%" stopColor="#8d6838" />
                  <stop offset="78%" stopColor="#e8c78a" />
                  <stop offset="100%" stopColor="#4c381d" />
                </linearGradient>
                <linearGradient id="glassReflect" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
                  <stop offset="45%" stopColor="#ffffff" stopOpacity="0.02" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.12" />
                </linearGradient>
                <clipPath id="bowlClip">
                  <path d="M 64 114 C 58 178, 92 224, 150 226 C 208 224, 242 178, 236 114 Z" />
                </clipPath>
              </defs>

              {/* Rotating Etched Brass Collar Behind Vessel */}
              <g className="eg-halo-spin-slow">
                <circle
                  cx="150"
                  cy="152"
                  r="116"
                  fill="none"
                  stroke="rgba(207, 161, 90, 0.24)"
                  strokeWidth="1"
                  strokeDasharray="4 7"
                />
                {[0, 60, 120, 180, 240, 300].map((deg) => {
                  const rad = (deg * Math.PI) / 180
                  return (
                    <circle
                      key={deg}
                      cx={150 + Math.cos(rad) * 116}
                      cy={152 + Math.sin(rad) * 116}
                      r="2.4"
                      fill={deg % 120 === 0 ? brewProfile.primaryHex : "#cfa15a"}
                      opacity="0.85"
                    />
                  )
                })}
              </g>

              {/* Rising Ethereal Vapor Trails Above the Crucible */}
              <g className="eg-crucible-vapor">
                <path
                  d="M 122 108 Q 108 72, 126 38 Q 138 20, 130 8"
                  fill="none"
                  stroke={brewProfile.primaryHex}
                  strokeOpacity="0.45"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 152 106 Q 168 68, 148 34 Q 138 18, 154 6"
                  fill="none"
                  stroke={brewProfile.secondaryHex}
                  strokeOpacity="0.42"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d="M 180 108 Q 194 76, 176 44"
                  fill="none"
                  stroke="#f4d498"
                  strokeOpacity="0.3"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </g>

              {/* Forged Iron Tripod Stand & Glowing Hearth Coals */}
              <path
                d="M 96 226 L 78 274 M 204 226 L 222 274 M 150 232 L 150 278"
                stroke="#2c2420"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M 96 226 L 78 274 M 204 226 L 222 274 M 150 232 L 150 278"
                stroke="rgba(207, 161, 90, 0.32)"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <ellipse cx="150" cy="276" rx="74" ry="11" fill="#120c0b" stroke="rgba(207,161,90,0.22)" />
              <ellipse
                cx="150"
                cy="264"
                rx="44"
                ry="10"
                fill={brewProfile.primaryHex}
                opacity="0.42"
                className="eg-crucible-hearth-pulse"
              />
              {/* Dancing Hearth Flame Tongues */}
              <g className="eg-crucible-flames">
                <path
                  d="M 128 268 Q 132 242, 144 236 Q 140 254, 150 264 Z"
                  fill={brewProfile.primaryHex}
                  opacity="0.82"
                />
                <path
                  d="M 150 268 Q 152 234, 162 228 Q 166 248, 172 268 Z"
                  fill="#f4c278"
                  opacity="0.72"
                />
                <path
                  d="M 140 270 Q 150 244, 158 238 Q 160 256, 150 270 Z"
                  fill="#fff1cf"
                  opacity="0.78"
                />
              </g>

              {/* Dark-Glass Vessel Outer Shell */}
              <path
                d="M 62 110 C 55 182, 92 230, 150 232 C 208 230, 245 182, 238 110 Z"
                fill="#0b090c"
                stroke="url(#brassRim)"
                strokeWidth="3.5"
              />

              {/* Swirling Luminous Potion Inside the Clipped Bowl */}
              <g clipPath="url(#bowlClip)">
                <rect x="52" y="122" width="196" height="114" fill="url(#crucibleLiquid)" />
                {/* Animated Surface Wave Meniscus */}
                <path
                  className="eg-crucible-wave"
                  d="M 40 128 Q 95 116, 150 128 T 260 128 T 370 128 L 370 240 L 40 240 Z"
                  fill={brewProfile.primaryHex}
                  fillOpacity="0.48"
                />
                <path
                  className="eg-crucible-wave-slow"
                  d="M 20 134 Q 85 144, 150 132 T 280 134 T 400 134 L 400 240 L 20 240 Z"
                  fill={brewProfile.secondaryHex}
                  fillOpacity="0.52"
                />
                {/* Rising Alchemical Bubbles */}
                {[
                  { cx: 112, r: 4, delay: "0s" },
                  { cx: 146, r: 5.5, delay: "0.7s" },
                  { cx: 176, r: 3.5, delay: "1.3s" },
                  { cx: 132, r: 3, delay: "1.9s" },
                  { cx: 164, r: 4.5, delay: "0.35s" },
                  { cx: 192, r: 2.8, delay: "1.6s" },
                ].map((b, idx) => (
                  <circle
                    key={idx}
                    cx={b.cx}
                    cy="214"
                    r={b.r}
                    fill="#fff2d4"
                    fillOpacity="0.72"
                    className="eg-crucible-bubble"
                    style={{ animationDelay: b.delay }}
                  />
                ))}
              </g>

              {/* Specular Curved Glass Highlight & Forged Brass Rim */}
              <path
                d="M 76 124 C 74 166, 94 202, 128 214"
                fill="none"
                stroke="url(#glassReflect)"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <ellipse
                cx="150"
                cy="112"
                rx="90"
                ry="16"
                fill="#141012"
                stroke="url(#brassRim)"
                strokeWidth="4"
              />
              <ellipse
                cx="150"
                cy="113"
                rx="78"
                ry="10"
                fill={brewProfile.primaryHex}
                fillOpacity={syncedIngredients.length > 0 ? "0.42" : "0.14"}
              />
              {/* Engraved Brass Handles */}
              <path
                d="M 60 124 C 36 128, 36 164, 66 172"
                fill="none"
                stroke="url(#brassRim)"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <path
                d="M 240 124 C 264 128, 264 164, 234 172"
                fill="none"
                stroke="url(#brassRim)"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Live Brew Summary + Blended Vibe Bars */}
          <div className="relative z-10 w-full space-y-3 rounded-lg border border-[#b69872]/20 bg-[#0c0a0b]/92 p-3.5 text-left">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-[9.5px] tracking-[0.16em] text-[#cfa15a] uppercase">
                  Active Brew
                </div>
                <div className="font-display truncate text-lg font-semibold text-[#f5ebd8]">
                  <DecodedText
                    text={brewProfile.recipeTitle}
                    triggerKey={brewProfile.recipeTitle}
                    durationMs={660}
                  />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {onSaveCustomBrew && syncedIngredients.length > 0 && (
                  <button
                    type="button"
                    disabled={isCurrentBrewPinned}
                    onClick={handlePinCurrentBrew}
                    title={isCurrentBrewPinned ? "This mix is pinned" : "Pin this mix to Quick Mixes"}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 font-mono text-[9px] uppercase transition-colors ${
                      isCurrentBrewPinned
                        ? "border-[#5d8c68]/50 bg-[#142218] text-[#9fdba9]"
                        : "border-[#cfa15a]/35 bg-[#1a1410] text-[#e8be7d] hover:border-[#f0c784]"
                    }`}
                  >
                    <BookmarkIcon className="size-2.5" />
                    <span>{isCurrentBrewPinned ? "Pinned" : "Pin Mix"}</span>
                  </button>
                )}
                <FlaskConicalIcon className="size-4 shrink-0" style={{ color: brewProfile.primaryHex }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-[10px]">
              {[
                { label: "Darkness", val: brewProfile.gloom, color: "#e5dac6" },
                { label: "Magic", val: brewProfile.magic, color: "#e08434" },
                { label: "Mystery", val: brewProfile.mystery, color: "#cfa15a" },
                { label: "Romance", val: brewProfile.intrigue, color: "#c586a8" },
              ].map((m) => (
                <div key={m.label}>
                  <div className="flex justify-between text-[#a69b89]">
                    <span>{m.label}</span>
                    <span style={{ color: m.color }}>{m.val.toFixed(1)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#1c1719]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(12, Math.min(100, (m.val / 5) * 100))}%`,
                        backgroundColor: m.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Optional Keyword Nudge + Primary Summon Online Button */}
            <div className="space-y-2 pt-0.5">
              <input
                type="text"
                value={keywordNudge}
                onChange={(e) => setKeywordNudge(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleSearchOnline()
                }}
                placeholder="Optional keyword nudge (e.g. dragons, locked room, 2026)..."
                aria-label="Optional online search keyword"
                className="w-full rounded border border-[#b69872]/22 bg-[#0a090a] px-3 py-1.5 text-xs text-[#f3e8d6] outline-none placeholder:text-[#726a5e] focus:border-[#d8863c]/70"
              />
              <button
                type="button"
                disabled={searchingOnline}
                onClick={handleSearchOnline}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded border border-[#d8863c]/75 bg-gradient-to-b from-[#331f13] to-[#1e120c] px-4 py-2.5 font-mono text-[11px] font-semibold tracking-[0.12em] text-[#f9ebd4] uppercase shadow-lg transition-all hover:border-[#f0c784] hover:shadow-[0_0_24px_rgba(216,134,60,0.34)] disabled:opacity-60"
              >
                {searchingOnline ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin text-[#f0c784]" />
                    <span>Searching Online Catalogs...</span>
                  </>
                ) : (
                  <>
                    <GlobeIcon className="size-4 text-[#f0c784]" />
                    <span>Find More Books Online</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: SUMMONED LIBRARY MATCHES + LIVE ONLINE DISCOVERIES */}
        <section
          aria-label="Crucible Match Results"
          className="flex flex-col gap-5"
        >
          {/* Ranked Matches from Your Library */}
          <div className="rounded-lg border border-[#b69872]/22 bg-[#0e0c0d]/88 p-4 shadow-2xl backdrop-blur-xs">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#cfa15a] uppercase">
                Best Matches in Your Library ({libraryMatches.length})
              </h2>
              <span className="font-mono text-[9.5px] text-[#8d8374]">Updates live</span>
            </div>

            {libraryMatches.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#8d8374]">
                Add more books to your library or click &ldquo;Find More Books Online&rdquo; to discover new reads.
              </p>
            ) : (
              <div className="space-y-2.5">
                {libraryMatches.map(({ book, blendPct, reason }) => {
                  const sealed = book.user_signal === "liked"
                  const leadTag = book.tags?.[0]
                  const med = subgenreEmblemPath(leadTag)
                  return (
                    <div
                      key={book.id}
                      onMouseEnter={() => onHoverBookId(book.id)}
                      onMouseLeave={() => onHoverBookId(null)}
                      className="group flex items-start gap-3 rounded-md border border-[#b69872]/18 bg-[#131011]/92 p-2.5 transition-all hover:border-[#cfa15a]/55 hover:bg-[#191416]"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenBook(book)}
                        className="h-20 w-13 shrink-0 cursor-pointer overflow-hidden rounded-xs border border-[#b69872]/30 bg-black shadow-md"
                      >
                        {book.cover_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={book.cover_url}
                            alt={`${book.title} cover`}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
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
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenBook(book)}
                            className="font-display cursor-pointer truncate text-left text-lg leading-tight font-semibold text-[#f4ead7] hover:text-[#f0c784]"
                          >
                            <DecodedText
                              text={book.title}
                              triggerKey={`${brewProfile.recipeTitle}:${book.id}`}
                              durationMs={620}
                            />
                          </button>
                          <span
                            className="shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                            style={{
                              borderColor: `${brewProfile.primaryHex}66`,
                              backgroundColor: `${brewProfile.primaryHex}1f`,
                              color: "#f6e5c8",
                            }}
                          >
                            {blendPct}% match
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#a69b89]">
                          <span>{book.author}</span>
                          {med && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={med} alt="" aria-hidden="true" className="size-4 rounded-full object-contain" />
                          )}
                        </div>

                        <p className="mt-1 font-mono text-[10px] text-[#c7b398]">{reason}</p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenBook(book)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/45 bg-[#221811] px-2 py-0.5 font-mono text-[9.5px] text-[#f3e6d0] uppercase hover:border-[#e6b669]"
                          >
                            <BookOpenIcon className="size-2.5" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onToggleSeal(book.id)
                              if (!sealed) onTriggerBurst()
                            }}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                              sealed
                                ? "border-[#d46972]/70 bg-[#7a1923] text-[#fbece6]"
                                : "border-[#b69872]/25 bg-[#120f10] text-[#c5b9a6] hover:border-[#b83240]"
                            }`}
                          >
                            <StampIcon className="size-2.5" />
                            {sealed ? "Saved" : "Save"}
                          </button>
                          <button
                            type="button"
                            onClick={() => addBook(book)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#b69872]/25 bg-[#120f10] px-2 py-0.5 font-mono text-[9.5px] text-[#b9a4bc] uppercase hover:border-[#d8863c] hover:text-[#f5ebd8]"
                          >
                            <PlusIcon className="size-2.5" />
                            Mix In
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* <75% Horizon Stretch Nudges (Outside Your Usual Orbit) */}
          {horizonNudges.length > 0 && (
            <div className="rounded-lg border border-[#9a72b0]/38 bg-[#120d15]/92 p-4 shadow-2xl">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#dcb5f5] uppercase">
                  <CompassIcon className="size-3.5 text-[#c692e4]" />
                  &lt;75% Stretch Horizons · Different Voices
                </h2>
                <span className="font-mono text-[9.5px] text-[#9b907f]">New genres &amp; authors</span>
              </div>
              <p className="mb-3 text-[11px] leading-snug text-[#a99ea9]">
                Volumes just beyond your usual comfort zone. Save any title to automatically inscribe its author to your
                roster, or toss it into the Crucible to remix.
              </p>
              <div className="space-y-2">
                {horizonNudges.slice(0, 3).map((n) => {
                  const sealed = n.book.user_signal === "liked"
                  return (
                    <div
                      key={n.book.id}
                      className="flex items-start justify-between gap-3 rounded-md border border-[#9a72b0]/22 bg-[#16101a]/90 p-2.5"
                      style={{ borderLeftWidth: 2, borderLeftColor: n.themeHex }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenBook(n.book)}
                            className="font-display cursor-pointer truncate text-left text-base font-semibold text-[#f4ead7] hover:text-[#f0c784]"
                          >
                            {n.book.title}
                          </button>
                          <span
                            className="rounded border px-1.5 py-px font-mono text-[8.5px] font-semibold uppercase"
                            style={{ borderColor: `${n.themeHex}55`, color: n.themeHex }}
                          >
                            {n.badge}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[#a69b89]">{n.book.author}</div>
                        <p className="mt-0.5 font-mono text-[9.5px] text-[#c3b1cf]">{n.reason}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenBook(n.book)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/40 bg-[#221811] px-2 py-0.5 font-mono text-[9px] text-[#f3e6d0] uppercase hover:border-[#e6b669]"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onToggleSeal(n.book.id)
                              if (!sealed) onTriggerBurst()
                            }}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 font-mono text-[9px] uppercase ${
                              sealed
                                ? "border-[#d46972]/70 bg-[#7a1923] text-[#fbece6]"
                                : "border-[#b69872]/25 bg-[#120f10] text-[#c5b9a6] hover:border-[#b83240]"
                            }`}
                          >
                            <StampIcon className="size-2.5" />
                            {sealed ? "Saved" : "Save"}
                          </button>
                          <button
                            type="button"
                            onClick={() => addBook(n.book)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#9a72b0]/35 bg-[#1b1222] px-2 py-0.5 font-mono text-[9px] text-[#dfc3f2] uppercase hover:border-[#d8863c]"
                          >
                            <PlusIcon className="size-2.5" />
                            Mix In
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Live Online Discoveries (Apple Books + Open Library) */}
          {(searchingOnline || onlineResults.length > 0 || onlineQueryUsed) && (
            <div className="rounded-lg border border-[#cfa15a]/30 bg-[#100d0f]/92 p-4 shadow-2xl">
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <h2 className="font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#f0c784] uppercase">
                  Fresh Online Discoveries
                </h2>
                {onlineQueryUsed && (
                  <span className="truncate font-mono text-[9.5px] text-[#9b907f]">
                    Query: &ldquo;{onlineQueryUsed}&rdquo;
                  </span>
                )}
              </div>

              {onlineRecipeSig && onlineRecipeSig !== currentRecipeSig && !searchingOnline && (
                <div className="mb-3 flex items-center justify-between gap-2 rounded border border-[#cfa15a]/35 bg-[#1f1610] px-3 py-1.5 font-mono text-[10px] text-[#ebd09c]">
                  <span>Mix changed — click below to refresh online discoveries</span>
                  <button
                    type="button"
                    onClick={handleSearchOnline}
                    className="shrink-0 cursor-pointer underline hover:text-white"
                  >
                    Refresh
                  </button>
                </div>
              )}

              {searchingOnline ? (
                <div className="flex items-center justify-center gap-2 py-8 font-mono text-xs text-[#cfa15a]">
                  <Loader2Icon className="size-4 animate-spin" />
                  <span>Scouring Apple Books &amp; Open Library...</span>
                </div>
              ) : onlineResults.length === 0 ? (
                <p className="py-5 text-center text-xs text-[#9b907f]">
                  No new external books returned for this exact mix—try swapping a mood vial and searching again.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {onlineResults.map((rec) => {
                    const added = Boolean(addedOnlineIds[rec.id])
                    return (
                      <div
                        key={rec.id}
                        className="flex items-start gap-3 rounded-md border border-[#b69872]/18 bg-[#151113] p-2.5"
                      >
                        <div className="h-18 w-12 shrink-0 overflow-hidden rounded-xs border border-[#b69872]/25 bg-black">
                          {rec.cover_url ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={rec.cover_url}
                              alt={`${rec.title} cover`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-mono text-[8px] text-[#cfa15a]">
                              BOOK
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-display truncate text-base font-semibold text-[#f4ead7]">
                            <DecodedText
                              text={rec.title}
                              triggerKey={`${onlineQueryUsed}:${rec.id}`}
                              durationMs={620}
                            />
                          </div>
                          <div className="text-xs text-[#a69b89]">
                            {rec.author}
                            {rec.release_date ? ` · ${rec.release_date.slice(0, 4)}` : ""}
                          </div>
                          {rec.synopsis && (
                            <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#9c9282]">
                              {rec.synopsis}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={added}
                              onClick={() => {
                                onAddDiscoveredBook(rec)
                                setAddedOnlineIds((prev) => ({ ...prev, [rec.id]: true }))
                                onTriggerBurst()
                              }}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase transition-colors ${
                                added
                                  ? "border-[#5d8c68]/60 bg-[#152418] text-[#a9dfb5]"
                                  : "border-[#d8863c]/70 bg-[#2a1a11] text-[#f6e8d2] hover:bg-[#3a2315]"
                              }`}
                            >
                              {added ? <CheckIcon className="size-3" /> : <PlusIcon className="size-3" />}
                              <span>{added ? "Added to Library" : "Add to Library"}</span>
                            </button>
                            {added && onOpenBookById && (
                              <button
                                type="button"
                                onClick={() => onOpenBookById(rec.id)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/55 bg-[#221811] px-2.5 py-1 font-mono text-[9.5px] font-semibold text-[#f5e7cf] uppercase hover:border-[#f0c784]"
                              >
                                <BookOpenIcon className="size-3" />
                                <span>Open Book</span>
                              </button>
                            )}
                            <span className="font-mono text-[9px] text-[#7f7668]">
                              {rec.source_name}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
