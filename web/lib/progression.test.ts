import { describe, expect, it } from "vitest"
import {
  ARCHIVIST_RANKS,
  PROGRESSION_SCALE_VERSION,
  buildArchivistLadder,
  computeEmberglassProgression,
  createBaselineProgressionRecord,
  detectProgressionEvents,
  getArchivistRankByIndex,
  mergeProgressionRecords,
  normalizeProgressionRecord,
  resolveArchivistRank,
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

describe("Emberglass expansive Ember Renown engine (v2)", () => {
  it("starts an empty sanctum at 0 ER / Rank 1 and prevents starter rosters from overshooting early ranks", () => {
    const empty = computeEmberglassProgression({
      authors: makeAuthors(0, 2),
      books: [],
      taste: makeTaste(),
      marginalia: {},
      customBrews: [],
    })
    expect(empty.points).toBe(0)
    expect(empty.rank.id).toBe("candlelight-novice")
    expect(empty.nextRank.id).toBe("tallow-apprentice")
    expect(empty.pointsToNextRank).toBe(175)

    // 22 starter authors with 0 books read: 22*4 + 25 (20+ bonus) + 40 (Circle of Twenty) = 153 ER -> Rank 1!
    const starter = computeEmberglassProgression({
      authors: makeAuthors(22),
      books: [],
      taste: makeTaste(),
    })
    expect(starter.points).toBe(153)
    expect(starter.rank.id).toBe("candlelight-novice")
    expect(starter.pointsToNextRank).toBe(22)
  })

  it("computes balanced Renown across authors, ratings, 3-tier marginalia, Crucible brews, houses, follows, and wax crests", () => {
    const deepMarginalia =
      "A moody candlelit triumph of locked-room alchemy and bittersweet character loyalties that lingers in the mind long after the final page has been turned in the hearthlight."
    expect(deepMarginalia.length).toBeGreaterThanOrEqual(140)
    expect(deepMarginalia.length).toBeLessThan(350)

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
      makeBook({ id: "b3", reading_status: "reading" }),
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
        b2: "Wonderful cozy pacing and clever clues throughout.",
      },
      customBrews: [
        { id: "brew-1", label: "Rain & Dragons", items: [{ kind: "mood", id: "dragons-mythic-beasts" }] },
      ],
    })

    // Breakdown verification:
    // Reading: 2*35 + 1*8 = 78
    // Marginalia: 2*30 + 1*20 = 80
    // Ratings: 2*20 = 40
    // Authors: 20*4 + 25 = 105
    // Author Engagement: 1 engaged (+10) + 1 devoted (+25) = 35
    // Houses: 3*15 = 45
    // Duels: 2*8 = 16
    // Brews: 1*20 = 20
    // Follows: 3*2 = 6
    // Crests: patch-1(25)+patch-2(25)+patch-3(25)+patch-4(25)+patch-5(30)+patch-6(35)+circle-20(40) = 205
    // Total = 630 ER -> Rank 3 (Lantern Keeper, >= 400, < 750)
    expect(summary.points).toBe(630)
    expect(summary.rank.id).toBe("lantern-keeper")
    expect(summary.nextRank.id).toBe("marginalia-scribe")
  })

  it("expands infinitely beyond Rank 12 into Sovereign Ascension tiers (II, III, IV...) and endless milestones", () => {
    expect(getArchivistRankByIndex(11).id).toBe("sovereign-of-emberglass")
    expect(getArchivistRankByIndex(12).title).toBe("Sovereign of the Emberglass II")
    expect(getArchivistRankByIndex(12).minPoints).toBe(13800)
    expect(getArchivistRankByIndex(13).title).toBe("Sovereign of the Emberglass III")
    expect(getArchivistRankByIndex(13).minPoints).toBe(17000)

    expect(resolveArchivistRank(17200).title).toBe("Sovereign of the Emberglass III")
    const ladder = buildArchivistLadder(12)
    expect(ladder[ladder.length - 1].title).toBe("Sovereign of the Emberglass IV")

    const veteranBooks = Array.from({ length: 52 }, (_, i) =>
      makeBook({
        id: `vb-${i}`,
        rating: 5,
        reading_status: "read",
        tags: ["arcane-mystery"],
      })
    )
    const veteran = computeEmberglassProgression({
      authors: makeAuthors(30),
      books: veteranBooks,
      taste: makeTaste(),
    })
    expect(veteran.crests.some((c) => c.id === "crest-endless-read-50" && c.unlocked)).toBe(true)
    expect(veteran.crests.some((c) => c.id === "crest-endless-read-75" && !c.unlocked)).toBe(true)
  })

  it("fires rank-up signals once, migrates legacy v1 vaults safely, and merges v2 monotonically", () => {
    const start = computeEmberglassProgression({
      authors: makeAuthors(22), // 153 ER (Rank 0, 22 ER to Rank 1)
      books: [],
      taste: makeTaste(),
    })
    const base = createBaselineProgressionRecord(start)
    expect(base.scale_version).toBe(PROGRESSION_SCALE_VERSION)
    expect(detectProgressionEvents(start.points, start, base)).toBeNull()

    // Rate 1 book -> +20 rating + 15 house + 25 Cinder Drake = +60 -> 213 ER (Rank 1 Tallow Apprentice!)
    const next = computeEmberglassProgression({
      authors: makeAuthors(22),
      books: [makeBook({ rating: 5, tags: ["arcane-mystery"] })],
      taste: makeTaste(),
    })
    const ev = detectProgressionEvents(start.points, next, base)
    expect(ev?.rankUp?.id).toBe("tallow-apprentice")
    expect(ev?.newCrests.map((c) => c.patchId)).toContain("patch-2")
    expect(ev?.stirWyrm).toBe(false)

    const synced = syncProgressionRecord(base, next)
    expect(detectProgressionEvents(next.points, next, synced)).toBeNull()

    const legacyV1 = normalizeProgressionRecord({
      points: 2400,
      rank_index: 6,
      rank_id: "arch-curator",
      rank_title: "Arch-Curator of the Sanctum",
      highest_rank_celebrated: 6,
      highest_points_celebrated: 2400,
      celebrated_milestones: ["crest-patch-2"],
      updated_at: "2026-12-13T10:00:00.000Z",
    })!
    expect(mergeProgressionRecords(synced, legacyV1)!.scale_version).toBe(PROGRESSION_SCALE_VERSION)
    expect(mergeProgressionRecords(synced, legacyV1)!.points).toBe(223)

    const remoteV2 = normalizeProgressionRecord({
      scale_version: PROGRESSION_SCALE_VERSION,
      points: 13900,
      rank_index: 12,
      rank_id: "sovereign-of-emberglass-2",
      rank_title: "Sovereign of the Emberglass II",
      highest_rank_celebrated: 12,
      highest_points_celebrated: 13500,
      celebrated_milestones: ["crest-patch-6"],
      updated_at: "2026-12-13T16:00:00.000Z",
    })!
    const merged = mergeProgressionRecords(synced, remoteV2)!
    expect(merged.points).toBe(13900)
    expect(merged.rank_index).toBe(12)
    expect(merged.rank_title).toBe("Sovereign of the Emberglass II")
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
