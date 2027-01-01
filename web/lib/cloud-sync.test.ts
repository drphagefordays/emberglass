import { describe, it, expect } from "vitest"
import {
  buildMagicSyncLink,
  decryptEnvelope,
  deriveSyncCredentials,
  encryptEnvelope,
  extractSyncKeyFromHash,
  generateSyncKey,
  normalizeSyncKey,
  pullCloudProfile,
  pushCloudProfile,
} from "./cloud-sync"
import type { MemoryFileEnvelope } from "./local-memory"

function makeEnvelope(overrides: Partial<MemoryFileEnvelope> = {}): MemoryFileEnvelope {
  return {
    app: "emberglass",
    schema_version: 1,
    saved_at: "2026-12-13T15:00:00.000Z",
    profile_name: "Elena",
    preferred_language: "eng",
    state: {
      authorsData: {
        schema_version: 1,
        updated_at: "2026-12-13T15:00:00.000Z",
        authors: [
          {
            id: "robin-hobb",
            name: "Robin Hobb",
            tier: "core",
            affinity: 1,
            tags: ["epic-fantasy"],
          },
        ],
      },
      tasteData: {
        schema_version: 1,
        updated_at: "2026-12-13T15:00:00.000Z",
        email_threshold: 75,
        tier_base_scores: { core: 85, watchlist: 70, discovered: 60 },
        tag_weights: { "epic-fantasy": { label: "Epic Fantasy", weight: 1.4 } },
        award_boosts: {},
        imprint_boosts: {},
        launch_week_boost: 5,
        feedback_history: [{ date: "2026-12-13", action: "like", target: "book-1" }],
      },
      booksData: {
        schema_version: 1,
        updated_at: "2026-12-13T15:00:00.000Z",
        books: [
          {
            id: "book-1",
            title: "Assassin's Apprentice",
            author: "Robin Hobb",
            author_id: "robin-hobb",
            release_date: "1995-04-01",
            tags: ["epic-fantasy"],
            rating: 5,
            reading_status: "read",
            embedding: [0.1, 0.2, 0.3],
          },
        ],
      },
    },
    follows: {
      authors: { "robin-hobb": "2026-12-13" },
      series: {},
      known: ["book-1"],
      dates: {},
      seen: [],
    },
    marginalia: { "book-1": "Unforgettable prose." },
    custom_brews: [{ id: "brew-1", label: "Candlelit Intrigue", items: [{ kind: "mood", id: "political-intrigue" }] }],
    seen_honors: ["book-1:world-fantasy:2025:finalist"],
    progression: {
      scale_version: 2,
      points: 410,
      rank_index: 2,
      rank_id: "lantern-keeper",
      rank_title: "Lantern Keeper",
      highest_rank_celebrated: 2,
      highest_points_celebrated: 400,
      celebrated_milestones: ["crest-patch-2"],
      updated_at: "2026-12-13T15:00:00.000Z",
    },
    ...overrides,
  }
}

describe("cloud-sync E2E encryption & conflict resolution (Emberglass)", () => {
  it("generates, normalizes, and extracts Sync Keys from magic links", () => {
    const key = generateSyncKey()
    expect(key).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){5}$/)
    expect(normalizeSyncKey(key.toLowerCase().replace(/-/g, " "))).toBe(key)

    const link = buildMagicSyncLink(key, "https://emberglass.davidparker.se/")
    expect(link).toContain(`#sync=${key}`)
    expect(extractSyncKeyFromHash(`#sync=${key}`)).toBe(key)
    expect(normalizeSyncKey(link)).toBe(key)
  })

  it("encrypts and decrypts Emberglass profiles with v2 HKDF AES-256-GCM + AAD, rejects cross-app tampering, and reads legacy v1 vaults", async () => {
    const key = generateSyncKey()
    const otherKey = generateSyncKey()
    const env = makeEnvelope()

    const creds = await deriveSyncCredentials(key)
    expect(creds.vaultId).toMatch(/^[0-9a-f]{64}$/)
    expect(creds.writeToken).toMatch(/^[0-9a-f]{64}$/)

    const encrypted = await encryptEnvelope(key, env)
    expect(encrypted.encoding).toMatch(/^aes-gcm-hkdf-(gzip-)?v2$/)
    expect(encrypted.ciphertext).not.toContain("Unforgettable prose")

    const decrypted = await decryptEnvelope(key, encrypted, "emberglass")
    expect(decrypted.profile_name).toBe("Elena")
    expect(decrypted.marginalia?.["book-1"]).toBe("Unforgettable prose.")
    expect(decrypted.custom_brews?.[0]?.label).toBe("Candlelit Intrigue")
    expect(decrypted.progression?.points).toBe(410)
    expect(decrypted.progression?.rank_id).toBe("lantern-keeper")
    expect(decrypted.state.booksData.books[0].embedding).toBeUndefined()

    await expect(decryptEnvelope(otherKey, encrypted, "emberglass")).rejects.toThrow(/decrypt/i)
    await expect(decryptEnvelope(key, encrypted, "perihelion")).rejects.toThrow(/decrypt/i)

    // Legacy v1 vault backwards compatibility
    const ivV1 = crypto.getRandomValues(new Uint8Array(12))
    const rawPlain = new TextEncoder().encode(JSON.stringify(env))
    const ctV1 = new Uint8Array(
      await crypto.subtle.encrypt({ name: "AES-GCM", iv: ivV1 }, creds.encKey, rawPlain)
    )
    const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b))
    const legacyDecrypted = await decryptEnvelope(
      key,
      { ciphertext: toB64(ctV1), iv: toB64(ivV1), encoding: "aes-gcm-v1" },
      "emberglass"
    )
    expect(legacyDecrypted.profile_name).toBe("Elena")
  })

  it("merges remote marginalia, brews, and authors cleanly on 409 conflict", async () => {
    const key = generateSyncKey()
    const remoteEnv = makeEnvelope({
      marginalia: { "book-2": "Saved from tablet" },
      custom_brews: [{ id: "brew-2", label: "Misty Moors", items: [{ kind: "mood", id: "gothic-fantasy" }] }],
      progression: {
        scale_version: 2,
        points: 780,
        rank_index: 3,
        rank_id: "marginalia-scribe",
        rank_title: "Ink & Marginalia Scribe",
        highest_rank_celebrated: 3,
        highest_points_celebrated: 700,
        celebrated_milestones: ["crest-patch-2", "crest-patch-4"],
        updated_at: "2026-12-13T15:05:00.000Z",
      },
    })
    const localEnv = makeEnvelope({
      progression: {
        scale_version: 2,
        points: 510,
        rank_index: 2,
        rank_id: "lantern-keeper",
        rank_title: "Lantern Keeper",
        highest_rank_celebrated: 2,
        highest_points_celebrated: 500,
        celebrated_milestones: ["crest-patch-1", "crest-patch-2"],
        updated_at: "2026-12-13T15:06:00.000Z",
      },
    })

    const remoteEncrypted = await encryptEnvelope(key, remoteEnv)
    let remoteVersion = 2
    let latestStored = remoteEncrypted

    const fakeFetch: typeof fetch = async (_input, init) => {
      const method = init?.method ?? "GET"
      if (method === "GET") {
        return new Response(
          JSON.stringify({ ok: true, app: "emberglass", version: remoteVersion, ...latestStored }),
          { status: 200 }
        )
      }
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        expected_version: number
        ciphertext: string
        iv: string
        encoding: "aes-gcm-v1" | "aes-gcm-gzip-v1" | "aes-gcm-hkdf-v2" | "aes-gcm-hkdf-gzip-v2"
      }
      if (body.expected_version !== remoteVersion) {
        return new Response(
          JSON.stringify({
            error: "version_conflict",
            current_version: remoteVersion,
            vault: { app: "emberglass", version: remoteVersion, ...latestStored },
          }),
          { status: 409 }
        )
      }
      remoteVersion += 1
      latestStored = { ciphertext: body.ciphertext, iv: body.iv, encoding: body.encoding }
      return new Response(
        JSON.stringify({ ok: true, app: "emberglass", version: remoteVersion, byte_length: body.ciphertext.length }),
        { status: 200 }
      )
    }

    const pushRes = await pushCloudProfile({
      app: "emberglass",
      syncKey: key,
      envelope: localEnv,
      expectedVersion: 1,
      fetchImpl: fakeFetch,
    })

    expect(pushRes.status).toBe("ok")
    if (pushRes.status === "ok") {
      expect(pushRes.version).toBe(3)
      expect(pushRes.mergedEnvelope?.marginalia?.["book-1"]).toBe("Unforgettable prose.")
      expect(pushRes.mergedEnvelope?.marginalia?.["book-2"]).toBe("Saved from tablet")
      expect(pushRes.mergedEnvelope?.custom_brews?.map((b) => b.id)).toEqual(
        expect.arrayContaining(["brew-1", "brew-2"])
      )
      expect(pushRes.mergedEnvelope?.progression?.points).toBe(780)
      expect(pushRes.mergedEnvelope?.progression?.rank_index).toBe(3)
      expect(pushRes.mergedEnvelope?.progression?.celebrated_milestones).toEqual(
        expect.arrayContaining(["crest-patch-1", "crest-patch-2", "crest-patch-4"])
      )
    }

    const pullRes = await pullCloudProfile({ app: "emberglass", syncKey: key, fetchImpl: fakeFetch })
    expect(pullRes.status).toBe("ok")
  })
})
