import { describe, it, expect } from "vitest"
import {
  buildAnonymizedSteeringSignal,
  dropBookToBookRecord,
  isLocalAutoScanDue,
} from "./scan-steering"
import type { Author, TasteData } from "./types"

describe("scan-steering privacy & extraction", () => {
  it("extracts ONLY anonymized tag weights, discovery focus, and non-muted authors", () => {
    const authors: Author[] = [
      { id: "a1", name: "Naomi Novik", tier: "core", affinity: 5, tags: ["dragons-mythic-beasts"], notes: "Private note!" } as unknown as Author,
      { id: "a2", name: "Muted Author", tier: "muted", affinity: 1, tags: ["arcane-mystery"] },
      { id: "a3", name: "Rebecca Ross", tier: "watchlist", affinity: 4, tags: ["dark-romantasy"] },
    ]
    const taste: TasteData = {
      schema_version: 1,
      updated_at: "2027-01-01",
      email_threshold: 73,
      tier_base_scores: { core: 62, watchlist: 46, discovered: 34 },
      tag_weights: {
        "dark-romantasy": { label: "Dark Romantasy", weight: 1.5, description: "desc" },
        "arcane-mystery": { label: "Arcane Mystery", weight: 1.2 },
      },
      award_boosts: {},
      imprint_boosts: {},
      launch_week_boost: 6,
      discovery_focus: ["dark-romantasy", "arcane-mystery"],
      feedback_history: [
        { date: "2027-01-01", action: "rate", target: "secret-book", note: "Super private note" },
      ],
    }

    const signal = buildAnonymizedSteeringSignal(authors, taste, "eng")
    const serialized = JSON.stringify(signal)

    expect(serialized).not.toContain("Private note!")
    expect(serialized).not.toContain("Super private note")
    expect(serialized).not.toContain("Muted Author")
    expect(signal.discovery_focus).toEqual(["dark-romantasy", "arcane-mystery"])
    expect(signal.authors.map((a) => a.name)).toEqual(["Naomi Novik", "Rebecca Ross"])
  })

  it("converts weekly scan drop items to BookRecords and checks weekly cooldown", () => {
    const rec = dropBookToBookRecord({
      id: "naomi-novik-test",
      title: "Golden Spire",
      author: "Naomi Novik",
      author_id: "naomi-novik",
      release_date: "2027-05-01",
      status: "Upcoming",
      tags: ["dragons-mythic-beasts"],
      synopsis: "Weekly private scan hit.",
    })
    expect(rec.status).toBe("Upcoming")
    expect(isLocalAutoScanDue("2027-01-01T00:00:00Z", Date.parse("2027-01-10T00:00:00Z"))).toBe(true)
  })
})
