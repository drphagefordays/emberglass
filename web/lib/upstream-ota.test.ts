import { describe, expect, it } from "vitest"
import { computeCatalogFingerprint } from "./local-memory"
import type { ProfileSnapshot } from "./merge"
import { checkLiveUpstreamCatalog, isOtaCheckDue } from "./upstream-ota"

const baseSnapshot: ProfileSnapshot = {
  authorsData: {
    schema_version: 2,
    updated_at: "2027-01-01T00:00:00Z",
    authors: [
      { id: "adrian-tchaikovsky", name: "Adrian Tchaikovsky", tier: "core", affinity: 5, tags: ["epic-political-fantasy"] },
    ],
  },
  tasteData: {
    schema_version: 2,
    updated_at: "2027-01-01T00:00:00Z",
    email_threshold: 73,
    tier_base_scores: { core: 62, watchlist: 46, discovered: 34 },
    tag_weights: { "epic-political-fantasy": { label: "Political Epic", weight: 1.3 } },
    award_boosts: {},
    imprint_boosts: {},
    launch_week_boost: 6,
    feedback_history: [],
  },
  booksData: {
    schema_version: 2,
    updated_at: "2027-01-01T00:00:00Z",
    books: [
      {
        id: "adrian-tchaikovsky-house-of-open-wounds",
        author: "Adrian Tchaikovsky",
        author_id: "adrian-tchaikovsky",
        title: "Days of Shattered Faith",
        release_date: "2027-06-10",
      },
    ],
  },
}

describe("upstream-ota live catalogue poller", () => {
  it("skips polling when checked less than 24 hours ago unless forced", async () => {
    expect(isOtaCheckDue("2027-01-02T00:00:00Z", Date.parse("2027-01-02T12:00:00Z"))).toBe(false)
    expect(isOtaCheckDue("2027-01-01T00:00:00Z", Date.parse("2027-01-02T01:00:00Z"))).toBe(true)

    let calls = 0
    const res = await checkLiveUpstreamCatalog({
      app: "emberglass",
      currentFingerprint: "abc12345",
      lastCheckedAt: "2027-01-02T05:00:00Z",
      nowIso: "2027-01-02T08:00:00Z",
      fetchImpl: async () => {
        calls++
        return new Response(null, { status: 304 })
      },
    })
    expect(res).toEqual({ status: "skipped", reason: "fresh" })
    expect(calls).toBe(0)
  })

  it("short-circuits with 0-byte 304 Not Modified on conditional GitHub API commit probe", async () => {
    const seenUrls: string[] = []
    const res = await checkLiveUpstreamCatalog({
      app: "emberglass",
      currentFingerprint: computeCatalogFingerprint(baseSnapshot),
      lastCheckedAt: "2027-01-01T00:00:00Z",
      etag: 'W/"commit-etag-1"',
      commitSha: "sha111",
      nowIso: "2027-01-02T08:00:00Z",
      fetchImpl: async (input, init) => {
        const url = String(input)
        seenUrls.push(url)
        const headers = (init?.headers ?? {}) as Record<string, string>
        expect(headers["If-None-Match"]).toBe('W/"commit-etag-1"')
        return new Response(null, { status: 304 })
      },
    })
    expect(res.status).toBe("unchanged")
    expect(seenUrls).toHaveLength(1)
    expect(seenUrls[0]).toContain("api.github.com/repos/drphagefordays/emberglass/commits")
  })

  it("fetches, validates, and sanitizes updated raw catalogue data when upstream changes", async () => {
    const updatedBooks = {
      ...baseSnapshot.booksData,
      books: [
        ...baseSnapshot.booksData.books,
        {
          id: "adrian-tchaikovsky-new-sanctum",
          author: "Adrian Tchaikovsky",
          author_id: "adrian-tchaikovsky",
          title: "New Sanctum",
          release_date: "2027-09-14",
          cover_url: "javascript:alert(1)",
        },
      ],
    }

    const res = await checkLiveUpstreamCatalog({
      app: "emberglass",
      currentFingerprint: computeCatalogFingerprint(baseSnapshot),
      lastCheckedAt: null,
      nowIso: "2027-01-02T08:00:00Z",
      fetchImpl: async (input) => {
        const url = String(input)
        if (url.includes("api.github.com")) {
          return new Response(JSON.stringify([{ sha: "sha222" }]), {
            status: 200,
            headers: { ETag: 'W/"etag-222"' },
          })
        }
        if (url.endsWith("/books.json")) return new Response(JSON.stringify(updatedBooks), { status: 200 })
        if (url.endsWith("/authors.json")) return new Response(JSON.stringify(baseSnapshot.authorsData), { status: 200 })
        if (url.endsWith("/taste.json")) return new Response(JSON.stringify(baseSnapshot.tasteData), { status: 200 })
        return new Response("not found", { status: 404 })
      },
    })

    expect(res.status).toBe("updated")
    if (res.status === "updated") {
      expect(res.etag).toBe('W/"etag-222"')
      expect(res.commitSha).toBe("sha222")
      expect(res.snapshot.booksData.books).toHaveLength(2)
      const added = res.snapshot.booksData.books.find((b) => b.id === "adrian-tchaikovsky-new-sanctum")!
      expect(added.cover_url).toBeUndefined()
    }
  })
})
