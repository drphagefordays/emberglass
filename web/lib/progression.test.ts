import { describe, expect, it } from "vitest"
import {
  ARCHIVIST_RANKS,
  computeEmberglassProgression,
  createBaselineProgressionRecord,
  detectProgressionEvents,
  mergeProgressionRecords,
  normalizeProgressionRecord,
  syncProgressionRecord,
} from "./progression"
import type { Author, BookRecord, TasteData } from "./types"

function makeTaste(actions: string[] = []): TasteData {
  return {
    schema_version: 1,
    updated_at: "2026-12-13T00:00:00.000Z",
    email_threshold: 75,
    tier_base_scores: { core: 70, watchlist: 55, discovery: 40, muted: 0 },
    tag_weights: {
      "arcane-mystery": { label: "Arcane Mystery", weight: 1.4 },
      "dragons-mythic-beasts": { label: "Dragons & Mythic Beasts", weight: 1.3 },
      "cozy-whodunit": { label: "Cozy Whodunit", weight: 1.1 },
    },
    award_boosts: {},
    imprint_boosts: {},
    launch_week_boost: 5,
    feedback_history: actions.map((action, idx) => ({
      date: "2026-12-13",
      action,
      target: `target-${idx}`,
    })),
  }
}

function makeAuthors(count: number, mutedCount = 0): Author[] {
  const out: Author[] = []
  for (let i = 0; i < count; i++) {
    out.push({
      id: `author-${i}`,
      name: `Author ${i}`,
      tier: "core",
      affinity: 0.9,
      tags: ["arcane-mystery"],
    })
  }
  for (let i = 0; i < mutedCount; i++) {
    out.push({
      id: `muted-${i}`,
      name: `Muted ${i}`,
      tier: "muted",
      affinity: 0,
      tags: ["arcane-mystery"],
    })
  }
  return out
}

function makeBook(overrides: Partial<BookRecord> = {}): BookRecord {
  return {
    id: overrides.id ?? "book-1",
    title: overrides.title ?? "Shadow of the Lantern",
    author: overrides.author ?? "Author 0",
    author_id: overrides.author_id ?? "author-0",
    release_date: overrides.release_date ?? "2026-09-01",
    tags: overrides.tags ?? ["arcane-mystery"],
    ...overrides,
  }
}

describe("Emberglass Ember Renown progression engine", () => {
  it("starts an empty sanctum at 0 ER / Rank 1 (Candlelight Novice)", () => {
    const summary = computeEmberglassProgression({
      authors: makeAuthors(0, 2),
      books: [],
      taste: makeTaste(),
      marginalia: {},
      customBrews: [],
    })
    expect(summary.points).toBe(0)
    expect(summary.rank.id).toBe("candlelight-novice")
    expect(summary.nextRank?.id).toBe("lantern-keeper")
    expect(summary.pointsToNextRank).toBe(150)
  })

  it("computes Renown across authors, 20+ bonus, ratings, marginalia depth, Crucible brews, houses, and all 6 Ex Libris crests", () => {
    const deepMarginalia =
      "A moody candlelit triumph of locked-room alchemy and bittersweet character loyalties that lingers in the mind long after the final page."
    const books: BookRecord[] = [
      makeBook({
        id: "b1",
        rating: 5,
        reading_status: "read",
        user_signal: "liked",
        tags: ["arcane-mystery", "dragons-mythic-beasts"],
      }),
      makeBook({
        id: "b2",
        rating: 4.5,
        reading_status: "read",
        tags: ["cozy-whodunit"],
      }),
      makeBook({
        id: "b3",
        reading_status: "reading",
      }),
    ]
    const summary = computeEmberglassProgression({
      authors: makeAuthors(20),
      books,
      taste: makeTaste(["matchup", "matchup"]),
      follows: {
        authors: { "author-0": "2026-12-13", "author-1": "2026-12-13", "author-2": "2026-12-13" },
        series: {},
        known: [],
        dates: {},
        seen: [],
      },
      marginalia: {
        b1: deepMarginalia,
        b2: "Wonderful cozy pacing and clever clues.",
      },
      customBrews: [
        { id: "brew-1", label: "Rain & Dragons", items: [{ kind: "mood", id: "dragons-mythic-beasts" }] },
      ],
    })

    // Breakdown:
    // Authors: 20*15 + 75 = 375
    // Ratings: 2*30 = 60
    // Marginalia: 2*35 + 1*15 = 85
    // Reading: 2*40 + 1*10 + 0 saved-non-read = 90
    // Duels: 2*15 = 30
    // Brews: 1*25 = 25
    // Houses: 3*25 = 75
    // Ex Libris Crests: all 6 unlocked * 50 = 300
    // Total = 1040 ER -> Rank 4 (Crucible Apprentice, >= 650, < 1100)
    expect(summary.points).toBe(1040)
    expect(summary.rank.id).toBe("crucible-apprentice")
    expect(summary.crests.every((c) => c.unlocked)).toBe(true)
  })

  it("fires rank-up and wyrm-stir signals once and merges monotonically across devices", () => {
    const start = computeEmberglassProgression({
      authors: makeAuthors(9), // 135 ER
      books: [],
      taste: makeTaste(),
    })
    const base = createBaselineProgressionRecord(start)
    expect(detectProgressionEvents(start.points, start, base)).toBeNull()

    // Rate a book -> +30 + 25 house + 50 Cinder Drake crest = +105 -> 240 ER (Rank 2 Lantern Keeper)
    const next = computeEmberglassProgression({
      authors: makeAuthors(9),
      books: [makeBook({ rating: 5, tags: ["arcane-mystery"] })],
      taste: makeTaste(),
    })
    const ev = detectProgressionEvents(start.points, next, base)
    expect(ev?.rankUp?.id).toBe("lantern-keeper")
    expect(ev?.newCrests.map((c) => c.patchId)).toContain("patch-2")
    expect(ev?.stirWyrm).toBe(false)

    const synced = syncProgressionRecord(base, next)
    expect(detectProgressionEvents(next.points, next, synced)).toBeNull()

    const remote = normalizeProgressionRecord({
      points: 1820,
      rank_index: 5,
      rank_id: "lore-master-of-embers",
      rank_title: "Lore-Master of Embers",
      highest_rank_celebrated: 5,
      highest_points_celebrated: 1800,
      celebrated_milestones: ["crest-patch-6"],
      updated_at: "2026-12-13T16:00:00.000Z",
    })!
    const merged = mergeProgressionRecords(synced, remote)!
    expect(merged.points).toBe(1820)
    expect(merged.rank_index).toBe(5)
    expect(merged.celebrated_milestones).toEqual(
      expect.arrayContaining(["crest-patch-2", "crest-patch-6"])
    )
  })

  it("keeps Archivist ranks strictly ascending", () => {
    for (let i = 1; i < ARCHIVIST_RANKS.length; i++) {
      expect(ARCHIVIST_RANKS[i].minPoints).toBeGreaterThan(ARCHIVIST_RANKS[i - 1].minPoints)
      expect(ARCHIVIST_RANKS[i].index).toBe(i)
    }
  })
})
