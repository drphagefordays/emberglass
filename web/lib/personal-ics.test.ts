import { describe, expect, it } from "vitest"
import { EMPTY_FOLLOWS } from "./follows"
import { buildPersonalReleaseIcs, foldIcsLine, selectPersonalCalendarBooks } from "./personal-ics"
import type { Author, BookRecord } from "./types"

const authors: Author[] = [
  { id: "adrian-tchaikovsky", name: "Adrian Tchaikovsky", tier: "core", affinity: 5, tags: ["epic-political-fantasy"] },
  { id: "rebecca-ross", name: "Rebecca Ross", tier: "watchlist", affinity: 4, tags: ["dark-romantasy"] },
  { id: "muted-writer", name: "Muted Writer", tier: "muted", affinity: 1, tags: [] },
]

const books: BookRecord[] = [
  {
    id: "tchaikovsky-tyrant-4",
    author: "Adrian Tchaikovsky",
    author_id: "adrian-tchaikovsky",
    title: "Lives of Bitter Rain: A Very Long Subtitle Requiring RFC 5545 Folding Across Seventy-Five Octets",
    release_date: "2027-04-15",
    synopsis: "Empires, miracles, and sardonic field hospitals.",
    url: "https://example.com/tyrant4",
  },
  {
    id: "ross-enchantment",
    author: "Rebecca Ross",
    author_id: "rebecca-ross",
    title: "Letters of Ember",
    release_date: "2027-05-04",
    user_signal: "liked",
  },
  {
    id: "backlist-item",
    author: "Adrian Tchaikovsky",
    author_id: "adrian-tchaikovsky",
    title: "City of Last Chances",
    release_date: "2027-02-01",
    origin: "backlist",
  },
]

describe("personal-ics RFC 5545 release calendar export", () => {
  it("selects followed, core, and wax-sealed full-date releases while excluding backlist", () => {
    const selected = selectPersonalCalendarBooks({
      books,
      authors,
      follows: { ...EMPTY_FOLLOWS, authors: { "rebecca-ross": "2027-01-01" } },
      todayIso: "2027-01-02",
    })
    expect(selected.map((e) => e.book.id)).toEqual(["tchaikovsky-tyrant-4", "ross-enchantment"])
  })

  it("emits CRLF-delimited, 75-octet-folded RFC 5545 VCALENDAR", () => {
    const { ics, eventCount, filename } = buildPersonalReleaseIcs({
      app: "emberglass",
      profileName: "Archivist",
      books,
      authors,
      follows: EMPTY_FOLLOWS,
      todayIso: "2027-01-02",
      generatedAtIso: "2027-01-02T08:00:00Z",
    })
    expect(eventCount).toBe(2)
    expect(filename).toBe("emberglass-archivist-releases.ics")
    expect(ics).toContain("UID:tchaikovsky-tyrant-4@emberglass.davidparker.se\r\n")
    const encoder = new TextEncoder()
    for (const physicalLine of ics.split("\r\n")) {
      expect(encoder.encode(physicalLine).byteLength).toBeLessThanOrEqual(75)
    }
    expect(foldIcsLine("SUMMARY:" + "Ä".repeat(50)).split("\r\n").every((l) => encoder.encode(l).byteLength <= 75)).toBe(true)
  })
})
