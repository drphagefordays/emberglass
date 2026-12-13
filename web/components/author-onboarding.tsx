"use client"

import * as React from "react"
import { BookOpenIcon, CheckIcon, PlusIcon, SparklesIcon, XIcon } from "lucide-react"
import type { Author, AuthorTier } from "@/lib/types"
import { slugify } from "@/lib/scoring"
import { surfacePath } from "@/lib/assets"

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
  { name: "Samantha Shannon", tags: ["dragons-mythic-beasts", "elemental-spellcraft"], shelf: "Dragons & High Magic" },
  { name: "Robin McKinley", tags: ["dragons-mythic-beasts", "whimsical-folklore"], shelf: "Dragons & High Magic" },
  { name: "Christopher Buehlman", tags: ["dragons-mythic-beasts", "atmospheric-noir"], shelf: "Dragons & High Magic" },
  { name: "Rachel Aaron", tags: ["dragons-mythic-beasts", "elemental-spellcraft", "arcane-mystery"], shelf: "Dragons & High Magic" },

  // Arcane, Folklore & Hearth
  { name: "Travis Baldree", tags: ["cozy-tavern-hearth", "dragons-mythic-beasts"], shelf: "Arcane, Folklore & Hearth" },
  { name: "T. Kingfisher", tags: ["whimsical-folklore", "cozy-tavern-hearth", "atmospheric-noir"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Katherine Addison", tags: ["arcane-mystery", "gaslamp-manners", "cozy-tavern-hearth"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Heather Fawcett", tags: ["whimsical-folklore", "historical-mystery", "cozy-tavern-hearth"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Susanna Clarke", tags: ["gaslamp-manners", "whimsical-folklore", "bibliomystery"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Freya Marske", tags: ["gaslamp-manners", "arcane-mystery", "elemental-spellcraft"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Sarah Beth Durst", tags: ["cozy-tavern-hearth", "elemental-spellcraft", "whimsical-folklore"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Sangu Mandanna", tags: ["cozy-tavern-hearth", "whimsical-folklore"], shelf: "Arcane, Folklore & Hearth" },

  // Mysteries, Forensics & Whodunits
  { name: "Richard Osman", tags: ["cozy-whodunit", "locked-room-puzzle"], shelf: "Mysteries & Whodunits" },
  { name: "Benjamin Stevenson", tags: ["locked-room-puzzle", "cozy-whodunit", "bibliomystery"], shelf: "Mysteries & Whodunits" },
  { name: "Janice Hallett", tags: ["bibliomystery", "locked-room-puzzle", "cozy-whodunit"], shelf: "Mysteries & Whodunits" },
  { name: "Anthony Horowitz", tags: ["bibliomystery", "locked-room-puzzle", "historical-mystery"], shelf: "Mysteries & Whodunits" },
  { name: "Stuart Turton", tags: ["locked-room-puzzle", "atmospheric-noir", "arcane-mystery"], shelf: "Mysteries & Whodunits" },
  { name: "Louise Penny", tags: ["cozy-whodunit", "atmospheric-noir"], shelf: "Mysteries & Whodunits" },
  { name: "Deanna Raybourn", tags: ["historical-mystery", "gaslamp-manners", "cozy-whodunit"], shelf: "Mysteries & Whodunits" },
  { name: "Tana French", tags: ["atmospheric-noir", "locked-room-puzzle"], shelf: "Mysteries & Whodunits" },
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
  onOpenChange: (open: boolean) => void
  onComplete: (picked: Author[], resetBooks: boolean) => void
  onLoadShowcase?: () => void
}

export function AuthorOnboarding({
  open,
  isFirstLaunch = false,
  onOpenChange,
  onComplete,
  onLoadShowcase,
}: AuthorOnboardingProps) {
  const [selected, setSelected] = React.useState<Map<string, { name: string; tags: string[]; tier: AuthorTier }>>(
    () => new Map()
  )
  const [customName, setCustomName] = React.useState("")
  const [activeShelf, setActiveShelf] = React.useState<string>(SHELVES[0])
  const [resetBooks, setResetBooks] = React.useState(false)

  if (!open) return null

  const count = selected.size
  const limit = 20

  const toggle = (item: StarterAuthor) => {
    const id = slugify(item.name)
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(id)) {
        next.delete(id)
      } else if (next.size < limit) {
        next.set(id, { name: item.name, tags: item.tags, tier: "core" })
      }
      return next
    })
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
    const clean = customName.trim()
    if (!clean || selected.size >= limit) return
    const id = slugify(clean)
    setSelected((prev) => {
      if (prev.has(id)) return prev
      const next = new Map(prev)
      next.set(id, { name: clean, tags: [], tier: "core" })
      return next
    })
    setCustomName("")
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
      <div className="relative flex max-h-[90dvh] w-[min(95vw,46rem)] flex-col overflow-hidden rounded-md border border-[#cfa15a]/38 bg-gradient-to-b from-[#161211] to-[#0c0a0b] shadow-2xl">
        <div className="iron-corner iron-corner--tl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--tr" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--bl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--br" style={{ backgroundImage: cornerUrl }} />

        <div className="relative z-10 flex items-start justify-between gap-4 border-b border-[#b69872]/20 px-6 pt-6 pb-4">
          <div>
            <p className="font-mono text-[10px] tracking-[0.24em] text-[#d8863c] uppercase">
              EMBERGLASS · Archive Initiation
            </p>
            <h2 id="onboarding-title" className="font-display mt-1 text-3xl font-semibold text-[#f3e8d6]">
              Inscribe Your First 20 Authors
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#a99e8c]">
              Choose up to 20 voices from the starter pool or write in any author you follow—your shelves and release
              filters adapt immediately. Want to explore first? Load the curated 22-volume archive below.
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

          {/* Custom freeform inscription */}
          <form onSubmit={addCustom} className="flex gap-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Write in any author (e.g. Agatha Christie, Robin Hobb, George R. R. Martin)..."
              className="h-9 flex-1 rounded border border-[#b69872]/28 bg-[#0b0a0b] px-3 text-sm text-[#f3e8d6] outline-none placeholder:text-[#756c60] focus:border-[#d8863c]"
            />
            <button
              type="submit"
              disabled={!customName.trim() || count >= limit}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/45 bg-[#201712] px-3.5 font-mono text-[10.5px] tracking-wider text-[#f3e8d6] uppercase hover:border-[#d8863c] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <PlusIcon className="size-3.5" />
              Inscribe
            </button>
          </form>

          {/* Shelf tabs */}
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

          {/* Author chips */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {STARTER_POOL.filter((a) => a.shelf === activeShelf).map((item) => {
              const id = slugify(item.name)
              const picked = selected.get(id)
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggle(item)}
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
            Start with an empty shelf (clear starter releases so only your inscribed authors appear)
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
            Seal {count} Author{count === 1 ? "" : "s"} into Archive
          </button>
        </div>
      </div>
    </div>
  )
}
