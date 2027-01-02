/*
 * Zero-knowledge Cross-Realm Crossover Author Bridge.
 *
 * Readers who use both Perihelion (Sci-Fi) and Emberglass (Fantasy / Mystery /
 * Romantasy) often follow crossover speculative authors (e.g. Adrian Tchaikovsky,
 * N.K. Jemisin, Martha Wells, Yoon Ha Lee, Jeff VanderMeer, Silvia Moreno-Garcia).
 * Using the reader's existing Unified Sync Key, this module decrypts their
 * companion realm's cloud vault strictly in client memory, finds non-muted
 * authors not yet on the current realm's roster, and maps only genuine thematic
 * crossover tags (never inventing unrelated genre tags — invariant B7).
 */
import { pullCloudProfile } from "./cloud-sync"
import { sameAuthor } from "./follows"
import type { MemoryAppId } from "./local-memory"
import type { Author, AuthorTier } from "./types"

const EMBERGLASS_TO_PERIHELION_TAGS: Record<string, string[]> = {
  "epic-political-fantasy": ["political-imperial-sf"],
  "historical-speculative": ["speculative-history", "temporal-paradox"],
  "cozy-tavern-hearth": ["cozy-humanist-sf"],
  "arcane-heist-noir": ["cyberpunk-noir"],
  "atmospheric-noir": ["cyberpunk-noir"],
  "whimsical-folklore": ["weird-slipstream"],
  "mythic-retelling": ["speculative-history"],
}

const PERIHELION_TO_EMBERGLASS_TAGS: Record<string, string[]> = {
  "political-imperial-sf": ["epic-political-fantasy"],
  "speculative-history": ["historical-speculative"],
  "temporal-paradox": ["historical-speculative"],
  "cozy-humanist-sf": ["cozy-tavern-hearth"],
  "cyberpunk-noir": ["arcane-heist-noir", "atmospheric-noir"],
  "weird-slipstream": ["whimsical-folklore"],
}

export interface CrossoverAuthorCandidate {
  id: string
  name: string
  tier: Exclude<AuthorTier, "muted">
  mappedTags: string[]
  notable_works?: string[]
  aliases?: string[]
  followedInCompanion: boolean
}

export type CrossoverPullResult =
  | {
      status: "ok"
      companionApp: MemoryAppId
      companionProfileName?: string
      candidates: CrossoverAuthorCandidate[]
    }
  | { status: "empty"; companionApp: MemoryAppId; message: string }
  | { status: "error"; companionApp: MemoryAppId; message: string }

export function companionAppOf(currentApp: MemoryAppId): MemoryAppId {
  return currentApp === "perihelion" ? "emberglass" : "perihelion"
}

export function mapCrossoverTags(
  sourceTags: readonly string[] | undefined,
  targetApp: MemoryAppId,
  allowedTargetTags: ReadonlySet<string>
): string[] {
  if (!sourceTags || sourceTags.length === 0) return []
  const table =
    targetApp === "perihelion" ? EMBERGLASS_TO_PERIHELION_TAGS : PERIHELION_TO_EMBERGLASS_TAGS
  const out = new Set<string>()
  for (const raw of sourceTags) {
    if (allowedTargetTags.has(raw)) {
      out.add(raw)
      continue
    }
    for (const mapped of table[raw] ?? []) {
      if (allowedTargetTags.has(mapped)) out.add(mapped)
    }
  }
  return [...out]
}

export async function fetchCompanionCrossoverAuthors(opts: {
  currentApp: MemoryAppId
  syncKey: string
  existingAuthors: Author[]
  allowedTagKeys: Iterable<string>
  apiBase?: string
  fetchImpl?: typeof fetch
}): Promise<CrossoverPullResult> {
  const companionApp = companionAppOf(opts.currentApp)
  const pulled = await pullCloudProfile({
    app: companionApp,
    syncKey: opts.syncKey,
    apiBase: opts.apiBase,
    fetchImpl: opts.fetchImpl,
  })

  if (pulled.status === "not_found") {
    const label = companionApp === "perihelion" ? "Perihelion" : "Emberglass"
    return {
      status: "empty",
      companionApp,
      message: `No ${label} cloud vault found for this Sync Key yet.`,
    }
  }
  if (pulled.status === "error") {
    return { status: "error", companionApp, message: pulled.message }
  }

  const allowedSet = new Set(opts.allowedTagKeys)
  const remoteAuthors = pulled.envelope.state.authorsData.authors ?? []
  const remoteFollowed = pulled.envelope.follows?.authors ?? {}
  const candidates: CrossoverAuthorCandidate[] = []

  for (const author of remoteAuthors) {
    if (author.tier === "muted") continue
    const alreadyPresent = opts.existingAuthors.some((existing) =>
      sameAuthor(author, existing, opts.existingAuthors)
    )
    if (alreadyPresent) continue

    candidates.push({
      id: author.id,
      name: author.name,
      tier: author.tier,
      mappedTags: mapCrossoverTags(author.tags, opts.currentApp, allowedSet),
      ...(author.notable_works?.length ? { notable_works: [...author.notable_works] } : {}),
      ...(author.aliases?.length ? { aliases: [...author.aliases] } : {}),
      followedInCompanion: Boolean(remoteFollowed[author.id]),
    })
  }

  candidates.sort((a, b) => {
    if (a.followedInCompanion !== b.followedInCompanion) return a.followedInCompanion ? -1 : 1
    if (a.tier !== b.tier) return a.tier === "core" ? -1 : 1
    return a.name.localeCompare(b.name)
  })

  return {
    status: "ok",
    companionApp,
    companionProfileName: pulled.envelope.profile_name,
    candidates,
  }
}
