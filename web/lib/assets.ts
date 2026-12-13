const BASE_PATH = process.env.NODE_ENV === "production" ? "/emberglass" : ""
const SPRITE_VERSION = "eg1"

export function spritePath(rel: string): string {
  return `${BASE_PATH}/sprites/${rel}?v=${SPRITE_VERSION}`
}

export function surfacePath(filename: string): string {
  return spritePath(`surfaces/${filename}`)
}

const SUBGENRE_SPRITE_SET = new Set([
  "arcane-mystery",
  "atmospheric-noir",
  "bibliomystery",
  "cozy-tavern-hearth",
  "cozy-whodunit",
  "dark-romantasy",
  "dragons-mythic-beasts",
  "elemental-spellcraft",
  "gaslamp-manners",
  "historical-mystery",
  "locked-room-puzzle",
  "whimsical-folklore",
])

export function subgenreEmblemPath(tag?: string): string | null {
  if (!tag || !SUBGENRE_SPRITE_SET.has(tag)) return null
  return spritePath(`subgenres/${tag}.webp`)
}

export function firstSubgenreEmblem(tags?: string[]): string | null {
  if (!tags?.length) return null
  for (const t of tags) {
    if (SUBGENRE_SPRITE_SET.has(t)) return spritePath(`subgenres/${t}.webp`)
  }
  return null
}

export function curioEmblemPath(): string {
  return spritePath("subgenres/wildcard-curiosity.webp")
}

export const EX_LIBRIS_CRESTS = [
  { id: "patch-1", label: "Blood Wyrm Seal", src: spritePath("patches/patch-1.webp") },
  { id: "patch-2", label: "Cinder Drake", src: spritePath("patches/patch-2.webp") },
  { id: "patch-3", label: "The Iron Key", src: spritePath("patches/patch-3.webp") },
  { id: "patch-4", label: "Death's-Head Moth", src: spritePath("patches/patch-4.webp") },
  { id: "patch-5", label: "Arcane Loupe", src: spritePath("patches/patch-5.webp") },
  { id: "patch-6", label: "Ember Astrolabe", src: spritePath("patches/patch-6.webp") },
] as const

/** Backwards-compatible alias for drawer imports. */
export const REBEL_PATCHES = EX_LIBRIS_CRESTS

export function patchSrcById(patchId?: string): string {
  const found = EX_LIBRIS_CRESTS.find((p) => p.id === patchId)
  return found ? found.src : EX_LIBRIS_CRESTS[0].src
}
