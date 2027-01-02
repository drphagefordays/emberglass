import { describe, expect, it } from "vitest"
import { deriveSyncCredentials, encryptEnvelope, generateSyncKey } from "./cloud-sync"
import { fetchCompanionCrossoverAuthors, mapCrossoverTags } from "./crossover-bridge"
import type { MemoryFileEnvelope } from "./local-memory"
import type { Author } from "./types"

describe("crossover-bridge zero-knowledge companion author import", () => {
  it("maps only genuine thematic crossover tags and never invents unmapped tags (B7)", () => {
    const emberglassAllowed = new Set([
      "epic-political-fantasy",
      "historical-speculative",
      "cozy-tavern-hearth",
      "arcane-heist-noir",
      "atmospheric-noir",
      "whimsical-folklore",
    ])
    expect(
      mapCrossoverTags(
        ["political-imperial-sf", "hard-sf", "cozy-humanist-sf"],
        "emberglass",
        emberglassAllowed
      )
    ).toEqual(["epic-political-fantasy", "cozy-tavern-hearth"])
  })

  it("decrypts companion Perihelion vault in memory and skips muted/duplicate authors", async () => {
    const syncKey = generateSyncKey()
    const creds = await deriveSyncCredentials(syncKey)

    const perihelionEnvelope: MemoryFileEnvelope = {
      app: "perihelion",
      schema_version: 1,
      saved_at: "2027-01-02T08:00:00Z",
      profile_name: "Commander",
      state: {
        authorsData: {
          schema_version: 2,
          updated_at: "2027-01-02",
          authors: [
            {
              id: "martha-wells",
              name: "Martha Wells",
              tier: "core",
              affinity: 5,
              tags: ["cozy-humanist-sf", "post-human-ai"],
              notable_works: ["Witch King"],
            },
            {
              id: "adrian-tchaikovsky",
              name: "Adrian Tchaikovsky",
              tier: "core",
              affinity: 5,
              tags: ["space-opera"],
            },
          ],
        },
        tasteData: {
          schema_version: 2,
          updated_at: "2027-01-02",
          email_threshold: 73,
          tier_base_scores: { core: 62, watchlist: 46, discovered: 34 },
          tag_weights: { "cozy-humanist-sf": { label: "Cozy SF", weight: 1.1 } },
          award_boosts: {},
          imprint_boosts: {},
          launch_week_boost: 6,
          feedback_history: [],
        },
        booksData: { schema_version: 2, updated_at: "2027-01-02", books: [] },
      },
    }

    const encrypted = await encryptEnvelope(syncKey, perihelionEnvelope)
    const existingEmberglass: Author[] = [
      {
        id: "tchaikovsky",
        name: "Adrian Tchaikovsky",
        tier: "core",
        affinity: 5,
        tags: ["epic-political-fantasy"],
      },
    ]

    const res = await fetchCompanionCrossoverAuthors({
      currentApp: "emberglass",
      syncKey,
      existingAuthors: existingEmberglass,
      allowedTagKeys: ["cozy-tavern-hearth", "epic-political-fantasy"],
      apiBase: "https://reading-sync.davidparker.workers.dev",
      fetchImpl: async (input) => {
        expect(String(input)).toContain(`/v1/vault/perihelion/${creds.vaultId}`)
        return new Response(
          JSON.stringify({
            version: 2,
            updated_at: "2027-01-02T08:00:00Z",
            ...encrypted,
          }),
          { status: 200 }
        )
      },
    })

    expect(res.status).toBe("ok")
    if (res.status === "ok") {
      expect(res.candidates).toHaveLength(1)
      expect(res.candidates[0]).toMatchObject({
        id: "martha-wells",
        name: "Martha Wells",
        tier: "core",
        mappedTags: ["cozy-tavern-hearth"],
        notable_works: ["Witch King"],
      })
    }
  })
})
