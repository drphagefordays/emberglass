/*
 * The four hand-written A/B archetype pairs (moved here from calibration.ts
 * so the model can default to them without importing the deck, which
 * imports the model). Mirrored as LEGACY_PAIRS in scripts/perihelion/model.py.
 *
 * calibration.ts re-exports ARCHETYPES and LEGACY_PAIRS (import them from there in UI code).
 */
import type { ArchetypePair } from "./posterior"

export interface ArchetypeSide {
  title: string
  /** Who writes it, for the card. */
  sub: string
  tags: string[]
}

export interface ArchetypeMatchup {
  id: string
  a: ArchetypeSide
  b: ArchetypeSide
}

export const ARCHETYPES: ArchetypeMatchup[] = [
  {
    id: "vs-1",
    a: {
      title: "Draconic & Elemental Spellcraft",
      sub: "Brennan · Novik · Bennett",
      tags: ["dragons-mythic-beasts", "elemental-spellcraft"],
    },
    b: {
      title: "Fair-Play Locked-Room Puzzles",
      sub: "Stevenson · Horowitz · Christie",
      tags: ["locked-room-puzzle", "cozy-whodunit"],
    },
  },
  {
    id: "vs-2",
    a: {
      title: "Imperial Forensics & Arcane Sleuths",
      sub: "Bennett · Addison · Turton",
      tags: ["arcane-mystery", "historical-mystery"],
    },
    b: {
      title: "Hearthside Taverns & Folklore",
      sub: "Baldree · Durst · Fawcett",
      tags: ["cozy-tavern-hearth", "whimsical-folklore"],
    },
  },
  {
    id: "vs-3",
    a: {
      title: "Dark Romantasy & Courtly Vows",
      sub: "Pearson · Gillig · Bardugo",
      tags: ["dark-romantasy", "gaslamp-manners"],
    },
    b: {
      title: "Shadowed Gothic Noir",
      sub: "Schwab · Poe · Hallett",
      tags: ["atmospheric-noir", "bibliomystery"],
    },
  },
  {
    id: "vs-4",
    a: {
      title: "Enchanted Letters & Cursed Courts",
      sub: "Ross · Gillig · Schwab",
      tags: ["dark-romantasy", "elemental-spellcraft", "bibliomystery"],
    },
    b: {
      title: "Parlor & Village Whodunits",
      sub: "Osman · Penny · Raybourn",
      tags: ["cozy-whodunit", "locked-room-puzzle"],
    },
  },
]

/** ARCHETYPES in the shape buildModel's `legacyPairs` expects (its default when omitted). */
export const LEGACY_PAIRS: ArchetypePair[] = ARCHETYPES.map((m) => ({
  a: { title: m.a.title, tags: m.a.tags.slice() },
  b: { title: m.b.title, tags: m.b.tags.slice() },
}))
