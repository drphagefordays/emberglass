import { describe, expect, it } from "vitest"
import {
  assertSecureSyncApiBase,
  safeJsonParse,
  sanitizeBookRecordUrls,
  sanitizeExternalHttpUrl,
} from "./security"

describe("security helpers", () => {
  it("strips prototype-pollution keys during JSON parsing", () => {
    const malicious = '{"ok":1,"__proto__":{"polluted":true},"nested":{"constructor":{"bad":1},"keep":"yes"}}'
    const parsed = safeJsonParse<Record<string, unknown>>(malicious)
    expect(parsed.ok).toBe(1)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.prototype.hasOwnProperty.call(parsed, "__proto__")).toBe(false)
    expect((parsed.nested as Record<string, unknown>).keep).toBe("yes")
    expect((parsed.nested as Record<string, unknown>).constructor).toBe(Object)
  })

  it("allows only valid http/https external URLs and blocks dangerous schemes", () => {
    expect(sanitizeExternalHttpUrl("https://openlibrary.org/works/OL1W")).toBe(
      "https://openlibrary.org/works/OL1W"
    )
    expect(sanitizeExternalHttpUrl("javascript:alert(1)")).toBeUndefined()
    expect(sanitizeExternalHttpUrl("data:text/html,<script>alert(1)</script>")).toBeUndefined()
    expect(sanitizeExternalHttpUrl("file:///etc/passwd")).toBeUndefined()
    expect(sanitizeExternalHttpUrl("intent://scan/#Intent;end")).toBeUndefined()
  })

  it("sanitizes BookRecord URLs while preserving safe relative sprite paths", () => {
    const cleaned = sanitizeBookRecordUrls({
      id: "b1",
      source_url: "javascript:evil()",
      cover_url: "/sprites/emberglass-crest.webp?v=eg1",
      honors: [{ url: "data:text/plain,boom" }, { url: "https://www.thehugoawards.org/" }],
    })
    expect(cleaned.source_url).toBeUndefined()
    expect(cleaned.cover_url).toBe("/sprites/emberglass-crest.webp?v=eg1")
    expect(cleaned.honors?.[0]?.url).toBeUndefined()
    expect(cleaned.honors?.[1]?.url).toBe("https://www.thehugoawards.org/")
  })

  it("enforces HTTPS for remote Cloud Sync API endpoints", () => {
    expect(assertSecureSyncApiBase("https://reading-sync.davidparker.workers.dev/")).toBe(
      "https://reading-sync.davidparker.workers.dev"
    )
    expect(assertSecureSyncApiBase("http://localhost:8787")).toBe("http://localhost:8787")
    expect(() => assertSecureSyncApiBase("http://reading-sync.davidparker.workers.dev")).toThrow()
  })
})
