"use client"

import * as React from "react"
import { BookOpenIcon, CheckIcon, GlobeIcon, Loader2Icon, PlusIcon, SearchIcon, SparklesIcon, XIcon } from "lucide-react"
import type { Author, AuthorTier } from "@/lib/types"
import { slugify } from "@/lib/scoring"
import { surfacePath } from "@/lib/assets"
import { type LiveAuthorHit, mapSubjectsToTags, searchAuthorsLive } from "@/lib/live-catalog"

interface StarterAuthor {
  name: string
  tags: string[]
  shelf: string
}

const STARTER_POOL: StarterAuthor[] = [
  // Dark Romantasy & Courtly Intrigue
  { name: "Mary E. Pearson", tags: ["dark-romantasy", "gaslamp-manners", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Rachel Gillig", tags: ["dark-romantasy", "elemental-spellcraft", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Rebecca Ross", tags: ["dark-romantasy", "bibliomystery", "elemental-spellcraft"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Leigh Bardugo", tags: ["dark-romantasy", "historical-mystery", "elemental-spellcraft"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Holly Black", tags: ["dark-romantasy", "whimsical-folklore", "gaslamp-manners"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Carissa Broadbent", tags: ["dark-romantasy", "elemental-spellcraft", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Rebecca Yarros", tags: ["dark-romantasy", "dragons-mythic-beasts", "elemental-spellcraft"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Kerri Maniscalco", tags: ["dark-romantasy", "historical-mystery", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue" },

  // Dragons & High Magic
  { name: "Robert Jackson Bennett", tags: ["arcane-mystery", "elemental-spellcraft", "dragons-mythic-beasts"], shelf: "Dragons & High Magic" },
  { name: "Naomi Novik", tags: ["dragons-mythic-beasts", "elemental-spellcraft", "whimsical-folklore"], shelf: "Dragons & High Magic" },
  { name: "Marie Brennan", tags: ["dragons-mythic-beasts", "gaslamp-manners", "historical-mystery"], shelf: "Dragons & High Magic" },
  { name: "V. E. Schwab", tags: ["elemental-spellcraft", "gaslamp-manners", "atmospheric-noir"], shelf: "Dragons & High Magic" },
  { name: "Robin Hobb", tags: ["dragons-mythic-beasts", "elemental-spellcraft", "atmospheric-noir"], shelf: "Dragons & High Magic" },
  { name: "George R. R. Martin", tags: ["dragons-mythic-beasts", "atmospheric-noir"], shelf: "Dragons & High Magic" },
  { name: "Samantha Shannon", tags: ["dragons-mythic-beasts", "elemental-spellcraft"], shelf: "Dragons & High Magic" },
  { name: "Brandon Sanderson", tags: ["elemental-spellcraft", "dragons-mythic-beasts"], shelf: "Dragons & High Magic" },

  // Arcane, Folklore & Hearth
  { name: "Travis Baldree", tags: ["cozy-tavern-hearth", "dragons-mythic-beasts"], shelf: "Arcane, Folklore & Hearth" },
  { name: "T. Kingfisher", tags: ["whimsical-folklore", "cozy-tavern-hearth", "atmospheric-noir"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Katherine Addison", tags: ["arcane-mystery", "gaslamp-manners", "cozy-tavern-hearth"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Heather Fawcett", tags: ["whimsical-folklore", "historical-mystery", "cozy-tavern-hearth"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Susanna Clarke", tags: ["gaslamp-manners", "whimsical-folklore", "bibliomystery"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Freya Marske", tags: ["gaslamp-manners", "arcane-mystery", "elemental-spellcraft"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Sarah Beth Durst", tags: ["cozy-tavern-hearth", "elemental-spellcraft", "whimsical-folklore"], shelf: "Arcane, Folklore & Hearth" },
  { name: "R. F. Kuang", tags: ["elemental-spellcraft", "historical-mystery", "bibliomystery"], shelf: "Arcane, Folklore & Hearth" },

  // Mysteries, Forensics & Whodunits
  { name: "Agatha Christie", tags: ["locked-room-puzzle", "cozy-whodunit", "historical-mystery"], shelf: "Mysteries & Whodunits" },
  { name: "Arthur Conan Doyle", tags: ["locked-room-puzzle", "historical-mystery", "atmospheric-noir"], shelf: "Mysteries & Whodunits" },
  { name: "Edgar Allan Poe", tags: ["atmospheric-noir", "locked-room-puzzle"], shelf: "Mysteries & Whodunits" },
  { name: "Richard Osman", tags: ["cozy-whodunit", "locked-room-puzzle"], shelf: "Mysteries & Whodunits" },
  { name: "Benjamin Stevenson", tags: ["locked-room-puzzle", "cozy-whodunit", "bibliomystery"], shelf: "Mysteries & Whodunits" },
  { name: "Janice Hallett", tags: ["bibliomystery", "locked-room-puzzle", "cozy-whodunit"], shelf: "Mysteries & Whodunits" },
  { name: "Anthony Horowitz", tags: ["bibliomystery", "locked-room-puzzle", "historical-mystery"], shelf: "Mysteries & Whodunits" },
  { name: "Stuart Turton", tags: ["locked-room-puzzle", "atmospheric-noir", "arcane-mystery"], shelf: "Mysteries & Whodunits" },
]

const SHELVES = [
  "Dark Romantasy & Intrigue",
  "Dragons & High Magic",
  "Arcane, Folklore & Hearth",
  "Mysteries & Whodunits",
]

export interface AuthorOnboardingProps {
  open: boolean
  isFirstLaunch?: boolean
  knownTagKeys?: string[]
  onOpenChange: (open: boolean) => void
  onComplete: (picked: Author[], resetBooks: boolean) => void
  onLoadShowcase?: () => void
}

export function AuthorOnboarding({
  open,
  isFirstLaunch = false,
  knownTagKeys = [],
  onOpenChange,
  onComplete,
  onLoadShowcase,
}: AuthorOnboardingProps) {
  const [selected, setSelected] = React.useState<Map<string, { name: string; tags: string[]; tier: AuthorTier }>>(
    () => new Map()
  )
  const [query, setQuery] = React.useState("")
  const [liveHits, setLiveHits] = React.useState<LiveAuthorHit[]>([])
  const [searching, setSearching] = React.useState(false)
  const [activeShelf, setActiveShelf] = React.useState<string>(SHELVES[0])
  const [resetBooks, setResetBooks] = React.useState(true)

  // Live debounced Open Library search across millions of authors worldwide
  const trimmedQuery = query.trim()
  React.useEffect(() => {
    if (!open || trimmedQuery.length < 2) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      searchAuthorsLive(trimmedQuery, controller.signal)
        .then((hits) => {
          if (!controller.signal.aborted) {
            setLiveHits(hits)
            setSearching(false)
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setSearching(false)
        })
    }, 240)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [trimmedQuery, open])

  const shownLiveHits = trimmedQuery.length >= 2 ? liveHits : []
  const showSpinner = trimmedQuery.length >= 2 && searching

  if (!open) return null

  const count = selected.size
  const limit = 20

  const addAuthorEntry = (name: string, tags: string[]) => {
    const clean = name.trim()
    if (!clean) return
    const id = slugify(clean)
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(id)) {
        next.delete(id)
      } else if (next.size < limit) {
        next.set(id, { name: clean, tags, tier: "core" })
      }
      return next
    })
  }

  const pickLiveHit = (hit: LiveAuthorHit) => {
    const id = slugify(hit.name)
    if (selected.has(id)) {
      addAuthorEntry(hit.name, [])
      return
    }
    if (selected.size >= limit) return
    const mapped = mapSubjectsToTags(hit.subjects, knownTagKeys)
    setSelected((prev) => {
      const next = new Map(prev)
      next.set(id, { name: hit.name, tags: mapped, tier: "core" })
      return next
    })
    setQuery("")
    setLiveHits([])
  }

  const toggleTier = (id: string) => {
    setSelected((prev) => {
      const next = new Map(prev)
      const cur = next.get(id)
      if (cur) {
        next.set(id, { ...cur, tier: cur.tier === "core" ? "watchlist" : "core" })
      }
      return next
    })
  }

  const addCustom = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = query.trim()
    if (!clean || selected.size >= limit) return
    const id = slugify(clean)
    setSelected((prev) => {
      if (prev.has(id)) return prev
      const next = new Map(prev)
      next.set(id, { name: clean, tags: [], tier: "core" })
      return next
    })
    setQuery("")
    setLiveHits([])
  }

  const handleFinish = () => {
    if (selected.size === 0) return
    const authors: Author[] = [...selected.entries()].map(([id, a]) => ({
      id,
      name: a.name,
      tier: a.tier,
      affinity: a.tier === "core" ? 5 : 4,
      tags: a.tags,
      notable_works: [],
      similar_to: [],
    }))
    onComplete(authors, resetBooks)
    onOpenChange(false)
  }

  const cornerUrl = `url(${surfacePath("iron-filigree-corner.webp")})`

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-70 grid place-items-center bg-black/86 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isFirstLaunch) onOpenChange(false)
      }}
    >
      <div className="relative flex max-h-[90dvh] w-[min(95vw,48rem)] flex-col overflow-hidden rounded-md border border-[#cfa15a]/38 bg-gradient-to-b from-[#161211] to-[#0c0a0b] shadow-2xl">
        <div className="iron-corner iron-corner--tl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--tr" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--bl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--br" style={{ backgroundImage: cornerUrl }} />

        <div className="relative z-10 flex items-start justify-between gap-4 border-b border-[#b69872]/20 px-6 pt-6 pb-4">
          <div>
            <p className="font-mono text-[10px] tracking-[0.24em] text-[#d8863c] uppercase">
              EMBERGLASS · Global Author Initiation
            </p>
            <h2 id="onboarding-title" className="font-display mt-1 text-3xl font-semibold text-[#f3e8d6]">
              Choose Up to 20 Authors Worldwide
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#a99e8c]">
              Search any author in Open Library&apos;s global catalog—or pick from the starter suggestions below. Once
              sealed, EMBERGLASS automatically fetches their real covers, synopses, and recent/upcoming releases live.
            </p>
          </div>
          {!isFirstLaunch && (
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close"
              className="cursor-pointer rounded p-1.5 text-[#9e9381] hover:bg-white/5 hover:text-[#f3e8d6]"
            >
              <XIcon className="size-4" />
            </button>
          )}
        </div>

        <div className="relative z-10 flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
          {/* Progress ledger bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-[#c7bba6]">Roster Inscribed</span>
              <span className="font-semibold text-[#e4b672]">
                {count} / {limit}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1d1818]">
              <div
                className="h-full bg-gradient-to-r from-[#8c1d28] via-[#d8863c] to-[#cfa15a] transition-all duration-300"
                style={{ width: `${(count / limit) * 100}%` }}
              />
            </div>
          </div>

          {/* Live Global Author Search (Open Library) */}
          <div className="relative">
            <form onSubmit={addCustom} className="flex gap-2">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#9c7a4c]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search any author on Earth (e.g. Robin Hobb, Joe Abercrombie, Tana French, Pierce Brown)..."
                  className="h-10 w-full rounded border border-[#cfa15a]/38 bg-[#0b0a0b] pr-9 pl-9 text-sm text-[#f3e8d6] outline-none placeholder:text-[#756c60] focus:border-[#d8863c]"
                />
                {showSpinner && (
                  <Loader2Icon className="absolute top-1/2 right-3 size-3.5 -translate-y-1/2 animate-spin text-[#cfa15a]" />
                )}
              </div>
              <button
                type="submit"
                disabled={!query.trim() || count >= limit}
                className="inline-flex h-10 cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/45 bg-[#201712] px-3.5 font-mono text-[10.5px] tracking-wider text-[#f3e8d6] uppercase hover:border-[#d8863c] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <PlusIcon className="size-3.5" />
                Add Exact
              </button>
            </form>

            {/* Live Global Autocomplete Results */}
            {shownLiveHits.length > 0 && (
              <div className="mt-1.5 max-h-56 overflow-y-auto rounded border border-[#cfa15a]/38 bg-[#0f0c0d] p-1.5 shadow-2xl">
                <div className="flex items-center gap-1.5 px-2 py-1 font-mono text-[9px] tracking-[0.16em] text-[#cfa15a] uppercase">
                  <GlobeIcon className="size-3" />
                  <span>Open Library Global Matches</span>
                </div>
                <div className="space-y-1">
                  {shownLiveHits.map((hit) => {
                    const id = slugify(hit.name)
                    const isPicked = selected.has(id)
                    return (
                      <button
                        key={hit.key}
                        type="button"
                        disabled={!isPicked && count >= limit}
                        onClick={() => pickLiveHit(hit)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded px-2.5 py-2 text-left transition-colors ${
                          isPicked
                            ? "bg-[#281b13] text-[#f5ebd8]"
                            : "text-[#dfd4c2] hover:bg-[#1c1617] disabled:opacity-40"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[#f3e8d6]">{hit.name}</div>
                          <div className="truncate font-mono text-[10px] text-[#9b907f]">
                            {hit.topWork ? `Known for: ${hit.topWork}` : "Published author"}
                            {hit.workCount > 0 ? ` · ${hit.workCount} works` : ""}
                          </div>
                        </div>
                        {isPicked ? (
                          <CheckIcon className="size-4 shrink-0 text-[#e4b672]" />
                        ) : (
                          <PlusIcon className="size-4 shrink-0 text-[#cfa15a]" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Optional Starter Inspiration */}
          <div className="space-y-2 pt-1">
            <div className="font-mono text-[9.5px] tracking-[0.16em] text-[#8d8374] uppercase">
              Or Quick-Pick from Starter Suggestions
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SHELVES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setActiveShelf(s)}
                  className={`cursor-pointer rounded border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                    activeShelf === s
                      ? "border-[#d8863c]/75 bg-[#261912] text-[#f4e6ce]"
                      : "border-[#b69872]/20 bg-[#120f10] text-[#9a8f7e] hover:border-[#b69872]/45 hover:text-[#dfd4c2]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {STARTER_POOL.filter((a) => a.shelf === activeShelf).map((item) => {
                const id = slugify(item.name)
                const picked = selected.get(id)
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => addAuthorEntry(item.name, item.tags)}
                    disabled={!picked && count >= limit}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-3 py-2 text-left transition-colors ${
                      picked
                        ? "border-[#d8863c]/70 bg-[#251a13] text-[#f4ead8]"
                        : "border-[#b69872]/18 bg-[#120f10] text-[#c7bba6] hover:border-[#b69872]/45 disabled:opacity-40"
                    }`}
                  >
                    <span className="truncate text-xs font-medium">{item.name}</span>
                    {picked ? (
                      <CheckIcon className="size-3.5 shrink-0 text-[#e4b672]" />
                    ) : (
                      <PlusIcon className="size-3.5 shrink-0 text-[#7d7365]" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Inscribed roster preview */}
          {count > 0 && (
            <div className="space-y-1.5 rounded border border-[#b69872]/22 bg-[#0d0b0c] p-3">
              <div className="font-mono text-[9.5px] tracking-wider text-[#9e9381] uppercase">
                Inscribed ({count}) — click a name to switch Core / Watchlist
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[...selected.entries()].map(([id, a]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleTier(id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] ${
                      a.tier === "core"
                        ? "border-[#8c1d28]/75 bg-[#2a1216] text-[#f2dede]"
                        : "border-[#b69872]/30 bg-[#171415] text-[#c7bba6]"
                    }`}
                  >
                    <span>{a.name}</span>
                    <span className="opacity-65">{a.tier === "core" ? "Core" : "Watch"}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#a99e8c]">
            <input
              type="checkbox"
              checked={resetBooks}
              onChange={(e) => setResetBooks(e.target.checked)}
              className="rounded border-[#b69872]/40 bg-transparent accent-[#d8863c]"
            />
            Build shelves purely from my chosen authors (fetches their real books &amp; covers live)
          </label>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#b69872]/20 px-6 py-4">
          {onLoadShowcase ? (
            <button
              type="button"
              onClick={() => {
                onLoadShowcase()
                onOpenChange(false)
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/45 bg-[#1b1511] px-3.5 py-2 font-mono text-[10.5px] tracking-wider text-[#ebd09c] uppercase transition-colors hover:border-[#d8863c] hover:bg-[#271d14]"
            >
              <BookOpenIcon className="size-3.5" />
              Load Curated Archive (22 Volumes)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer font-mono text-xs text-[#9e9381] hover:text-[#f3e8d6]"
            >
              Cancel
            </button>
          )}

          <button
            type="button"
            disabled={count === 0}
            onClick={handleFinish}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b83240]/75 bg-gradient-to-b from-[#8c1d28] to-[#5d1119] px-4 py-2 font-mono text-[10.5px] font-semibold tracking-wider text-[#f8eae4] uppercase transition-colors hover:from-[#a12230] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SparklesIcon className="size-3.5" />
            Seal {count} Author{count === 1 ? "" : "s"} &amp; Fetch Books
          </button>
        </div>
      </div>
    </div>
  )
}
