"use client"

import * as React from "react"
import { Button } from "@ui-sdk/react/button"
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog"
import { CheckIcon, PlusIcon, SparklesIcon, XIcon } from "lucide-react"
import type { Author, AuthorTier } from "@/lib/types"
import { slugify } from "@/lib/scoring"
import { surfacePath } from "@/lib/assets"

interface StarterAuthor {
  name: string
  tags: string[]
  wing: string
}

const STARTER_POOL: StarterAuthor[] = [
  // Dragons & Elemental Magic
  { name: "Robert Jackson Bennett", tags: ["arcane-mystery", "elemental-spellcraft", "dragons-mythic-beasts"], wing: "Dragons & Elemental Magic" },
  { name: "Naomi Novik", tags: ["dragons-mythic-beasts", "elemental-spellcraft", "whimsical-folklore"], wing: "Dragons & Elemental Magic" },
  { name: "Marie Brennan", tags: ["dragons-mythic-beasts", "gaslamp-manners", "historical-mystery"], wing: "Dragons & Elemental Magic" },
  { name: "V. E. Schwab", tags: ["elemental-spellcraft", "gaslamp-manners", "atmospheric-noir"], wing: "Dragons & Elemental Magic" },
  { name: "Robin McKinley", tags: ["dragons-mythic-beasts", "whimsical-folklore"], wing: "Dragons & Elemental Magic" },
  { name: "Rachel Aaron", tags: ["dragons-mythic-beasts", "elemental-spellcraft", "arcane-mystery"], wing: "Dragons & Elemental Magic" },
  { name: "John Bierce", tags: ["elemental-spellcraft", "dragons-mythic-beasts"], wing: "Dragons & Elemental Magic" },
  { name: "Patricia C. Wrede", tags: ["dragons-mythic-beasts", "whimsical-folklore"], wing: "Dragons & Elemental Magic" },
  { name: "Samantha Shannon", tags: ["dragons-mythic-beasts", "elemental-spellcraft"], wing: "Dragons & Elemental Magic" },
  { name: "Christopher Buehlman", tags: ["dragons-mythic-beasts", "atmospheric-noir"], wing: "Dragons & Elemental Magic" },

  // Arcane Sleuths, Gaslamp & Dark Folklore
  { name: "T. Kingfisher", tags: ["whimsical-folklore", "cozy-tavern-hearth", "atmospheric-noir"], wing: "Arcane & Dark Folklore" },
  { name: "Katherine Addison", tags: ["arcane-mystery", "gaslamp-manners", "cozy-tavern-hearth"], wing: "Arcane & Dark Folklore" },
  { name: "Heather Fawcett", tags: ["whimsical-folklore", "historical-mystery", "cozy-tavern-hearth"], wing: "Arcane & Dark Folklore" },
  { name: "Susanna Clarke", tags: ["gaslamp-manners", "whimsical-folklore", "bibliomystery"], wing: "Arcane & Dark Folklore" },
  { name: "Freya Marske", tags: ["gaslamp-manners", "arcane-mystery", "elemental-spellcraft"], wing: "Arcane & Dark Folklore" },
  { name: "C. L. Polk", tags: ["gaslamp-manners", "arcane-mystery"], wing: "Arcane & Dark Folklore" },
  { name: "Ben Aaronovitch", tags: ["arcane-mystery", "atmospheric-noir"], wing: "Arcane & Dark Folklore" },
  { name: "Diana Wynne Jones", tags: ["whimsical-folklore", "elemental-spellcraft"], wing: "Arcane & Dark Folklore" },
  { name: "Genevieve Cogman", tags: ["bibliomystery", "arcane-mystery", "dragons-mythic-beasts"], wing: "Arcane & Dark Folklore" },
  { name: "Olivia Atwater", tags: ["whimsical-folklore", "gaslamp-manners"], wing: "Arcane & Dark Folklore" },

  // Cozy Hearth & Sanctuary
  { name: "Travis Baldree", tags: ["cozy-tavern-hearth", "dragons-mythic-beasts"], wing: "Hearth & Sanctuary" },
  { name: "Sarah Beth Durst", tags: ["cozy-tavern-hearth", "elemental-spellcraft", "whimsical-folklore"], wing: "Hearth & Sanctuary" },
  { name: "Victoria Goddard", tags: ["cozy-tavern-hearth", "gaslamp-manners", "elemental-spellcraft"], wing: "Hearth & Sanctuary" },
  { name: "Sangu Mandanna", tags: ["cozy-tavern-hearth", "whimsical-folklore"], wing: "Hearth & Sanctuary" },
  { name: "Rebecca Thorne", tags: ["cozy-tavern-hearth", "dragons-mythic-beasts"], wing: "Hearth & Sanctuary" },
  { name: "TJ Klune", tags: ["cozy-tavern-hearth", "whimsical-folklore"], wing: "Hearth & Sanctuary" },
  { name: "Becky Chambers", tags: ["cozy-tavern-hearth"], wing: "Hearth & Sanctuary" },

  // Mysteries, Puzzles & Whodunits
  { name: "Richard Osman", tags: ["cozy-whodunit", "locked-room-puzzle"], wing: "Mysteries & Whodunits" },
  { name: "Benjamin Stevenson", tags: ["locked-room-puzzle", "cozy-whodunit", "bibliomystery"], wing: "Mysteries & Whodunits" },
  { name: "Janice Hallett", tags: ["bibliomystery", "locked-room-puzzle", "cozy-whodunit"], wing: "Mysteries & Whodunits" },
  { name: "Anthony Horowitz", tags: ["bibliomystery", "locked-room-puzzle", "historical-mystery"], wing: "Mysteries & Whodunits" },
  { name: "Stuart Turton", tags: ["locked-room-puzzle", "atmospheric-noir", "arcane-mystery"], wing: "Mysteries & Whodunits" },
  { name: "Louise Penny", tags: ["cozy-whodunit", "atmospheric-noir"], wing: "Mysteries & Whodunits" },
  { name: "Deanna Raybourn", tags: ["historical-mystery", "gaslamp-manners", "cozy-whodunit"], wing: "Mysteries & Whodunits" },
  { name: "Tana French", tags: ["atmospheric-noir", "locked-room-puzzle"], wing: "Mysteries & Whodunits" },
  { name: "Sulari Gentill", tags: ["bibliomystery", "historical-mystery"], wing: "Mysteries & Whodunits" },
  { name: "Sherry Thomas", tags: ["historical-mystery", "locked-room-puzzle"], wing: "Mysteries & Whodunits" },
  { name: "Jesse Q. Sutanto", tags: ["cozy-whodunit"], wing: "Mysteries & Whodunits" },
  { name: "Robert Thorogood", tags: ["cozy-whodunit", "locked-room-puzzle"], wing: "Mysteries & Whodunits" },
  { name: "Kate Atkinson", tags: ["atmospheric-noir", "bibliomystery"], wing: "Mysteries & Whodunits" },
]

const WINGS = [
  "Dragons & Elemental Magic",
  "Arcane & Dark Folklore",
  "Hearth & Sanctuary",
  "Mysteries & Whodunits",
]

interface AuthorOnboardingProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onComplete: (picked: Author[], resetBooks: boolean) => void
}

export function AuthorOnboarding({ open, onOpenChange, onComplete }: AuthorOnboardingProps) {
  const [selected, setSelected] = React.useState<Map<string, { name: string; tags: string[]; tier: AuthorTier }>>(
    () => new Map()
  )
  const [customName, setCustomName] = React.useState("")
  const [activeWing, setActiveWing] = React.useState<string>(WINGS[0])
  const [resetBooks, setResetBooks] = React.useState(false)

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="bg-black/80 backdrop-blur-xs" />
      <DialogContent className="relative flex max-h-[88dvh] w-[min(94vw,44rem)] flex-col overflow-hidden rounded-md border border-[#c49e6c]/35 p-0 shadow-2xl">
        <div className="iron-corner iron-corner--tl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--tr" style={{ backgroundImage: cornerUrl }} />

        <div className="flex items-start justify-between gap-4 border-b border-[#c49e6c]/20 px-6 pt-5 pb-4">
          <div>
            <p className="font-mono text-[10px] tracking-[0.22em] text-[#cf7b34] uppercase">
              Ex Libris · Ledger Initiation
            </p>
            <DialogTitle className="font-display mt-1 text-2xl font-semibold text-[#f3e8d6]">
              Curate Your First 20 Authors
            </DialogTitle>
            <DialogDescription className="mt-1 text-xs text-[#a99e8c]">
              Select up to 20 voices across fantasy, dragons, arcane sleuths, and mysteries—or inscribe your own.
              Your picks initialize the Bayesian taste archive immediately.
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
            className="rounded p-1.5 text-[#9e9381] hover:bg-white/5 hover:text-[#f3e8d6]"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
          {/* Progress ledger bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-[#c7bba6]">Roster Inscribed</span>
              <span className="font-semibold text-[#e4b672]">
                {count} / {limit}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1d1e1b]">
              <div
                className="h-full bg-gradient-to-r from-[#962b33] via-[#cf7b34] to-[#d8a75c] transition-all duration-300"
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
              placeholder="Inscribe any author (e.g. Garth Nix, Agatha Christie, Robin Hobb)..."
              className="h-9 flex-1 rounded border border-[#c49e6c]/25 bg-[#0e100f] px-3 text-sm text-[#f3e8d6] outline-none placeholder:text-[#7c7365] focus:border-[#cf7b34]"
            />
            <Button
              type="submit"
              data-variant="outline"
              disabled={!customName.trim() || count >= limit}
              className="h-9 gap-1 px-3 text-xs"
            >
              <PlusIcon className="size-3.5" />
              Inscribe
            </Button>
          </form>

          {/* Wing filter tabs */}
          <div className="flex flex-wrap gap-1.5">
            {WINGS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setActiveWing(w)}
                className={`rounded border px-2.5 py-1 font-mono text-[10.5px] transition-colors ${
                  activeWing === w
                    ? "border-[#cf7b34]/70 bg-[#cf7b34]/15 text-[#f3e8d6]"
                    : "border-[#c49e6c]/20 bg-[#141614] text-[#9e9381] hover:border-[#c49e6c]/45 hover:text-[#dfd4c2]"
                }`}
              >
                {w}
              </button>
            ))}
          </div>

          {/* Starter chips */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {STARTER_POOL.filter((a) => a.wing === activeWing).map((item) => {
              const id = slugify(item.name)
              const picked = selected.get(id)
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggle(item)}
                  disabled={!picked && count >= limit}
                  className={`flex items-center justify-between gap-2 rounded border px-3 py-2 text-left transition-colors ${
                    picked
                      ? "border-[#cf7b34]/70 bg-[#251b13] text-[#f4ead8]"
                      : "border-[#c49e6c]/18 bg-[#141513] text-[#c7bba6] hover:border-[#c49e6c]/45 disabled:opacity-40"
                  }`}
                >
                  <span className="truncate text-xs font-medium">{item.name}</span>
                  {picked ? (
                    <CheckIcon className="size-3.5 shrink-0 text-[#d8a75c]" />
                  ) : (
                    <PlusIcon className="size-3.5 shrink-0 text-[#7d7365]" />
                  )}
                </button>
              )
            })}
          </div>

          {/* Inscribed roster preview */}
          {count > 0 && (
            <div className="space-y-1.5 rounded border border-[#c49e6c]/20 bg-[#101110] p-3">
              <div className="font-mono text-[10px] tracking-wider text-[#9e9381] uppercase">
                Inscribed ({count}) — click any pill to switch Core / Watchlist
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[...selected.entries()].map(([id, a]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleTier(id)}
                    className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10.5px] ${
                      a.tier === "core"
                        ? "border-[#962b33]/70 bg-[#2a1417] text-[#f2dede]"
                        : "border-[#c49e6c]/30 bg-[#191a17] text-[#c7bba6]"
                    }`}
                  >
                    <span>{a.name}</span>
                    <span className="opacity-65">{a.tier === "core" ? "Core" : "Watch"}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-[#a99e8c]">
            <input
              type="checkbox"
              checked={resetBooks}
              onChange={(e) => setResetBooks(e.target.checked)}
              className="rounded border-[#c49e6c]/40 bg-transparent accent-[#cf7b34]"
            />
            Start with an empty shelf (clear sample releases and wait for your first scan)
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#c49e6c]/20 px-6 py-3.5">
          <Button data-variant="ghost" className="h-8 text-xs text-[#9e9381]" onClick={() => onOpenChange(false)}>
            Keep Current Archive
          </Button>
          <Button
            data-variant="solid"
            disabled={count === 0}
            className="h-8 gap-1.5 px-4 text-xs"
            onClick={handleFinish}
          >
            <SparklesIcon className="size-3.5" />
            Seal {count} Author{count === 1 ? "" : "s"} into Archive
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
