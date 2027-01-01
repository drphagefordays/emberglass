/*
 * Client-side security primitives shared across Web and Android WebView:
 *  - Prototype-pollution-safe JSON parsing for untrusted backup files & sync payloads
 *  - Strict HTTP(S) external URL sanitization (blocks javascript:, data:, file:, intent:, etc.)
 *  - Transport security assertion for E2E encrypted Cloud Sync API endpoints
 */

const FORBIDDEN_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"])

/**
 * Parse JSON while stripping `__proto__`, `constructor`, and `prototype` keys
 * at every nesting depth to prevent prototype-pollution attacks from crafted
 * backup files or external API payloads.
 */
export function safeJsonParse<T = unknown>(text: string): T {
  return JSON.parse(text, (key, value) => {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) return undefined
    return value
  }) as T
}

/**
 * Validate and normalize an external URL, strictly allowing only `https:` and
 * `http:` schemes. Rejects `javascript:`, `data:`, `vbscript:`, `file:`,
 * `blob:`, `intent:`, control characters, and malformed URLs.
 */
export function sanitizeExternalHttpUrl(raw?: string | null): string | undefined {
  if (typeof raw !== "string") return undefined
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 2048) return undefined
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return undefined
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return undefined
    }
    if (!parsed.hostname) return undefined
    return parsed.toString()
  } catch {
    return undefined
  }
}

/**
 * Sanitize external URL fields (`source_url`, `cover_url`, `honors[].source_url`/`url`)
 * on a BookRecord-shaped object loaded from an imported backup file or remote vault
 * without mutating other fields or widening the generic type `T`.
 */
export function sanitizeBookRecordUrls<T extends object>(book: T): T {
  if (!book || typeof book !== "object") return book
  const rec = book as Record<string, unknown>
  let changed = false

  let nextSource = rec.source_url
  if (rec.source_url !== undefined) {
    const clean =
      typeof rec.source_url === "string" ? sanitizeExternalHttpUrl(rec.source_url) : undefined
    if (clean !== rec.source_url) {
      nextSource = clean
      changed = true
    }
  }

  let nextCover = rec.cover_url
  if (rec.cover_url !== undefined) {
    const trimmed = typeof rec.cover_url === "string" ? rec.cover_url.trim() : ""
    const isSafeRelative = /^\/[A-Za-z0-9/_.-]+(?:\?[A-Za-z0-9=&_.-]+)?$/.test(trimmed)
    const clean = isSafeRelative ? trimmed : sanitizeExternalHttpUrl(trimmed)
    if (clean !== rec.cover_url) {
      nextCover = clean
      changed = true
    }
  }

  let nextHonors = rec.honors
  if (Array.isArray(rec.honors)) {
    let honorChanged = false
    const mapped = rec.honors.map((item) => {
      if (!item || typeof item !== "object") return item
      const h = item as Record<string, unknown>
      let itemChanged = false
      const copy: Record<string, unknown> = { ...h }
      for (const field of ["source_url", "url"] as const) {
        if (h[field] !== undefined) {
          const clean = typeof h[field] === "string" ? sanitizeExternalHttpUrl(h[field]) : undefined
          if (clean !== h[field]) {
            itemChanged = true
            if (clean) copy[field] = clean
            else delete copy[field]
          }
        }
      }
      if (itemChanged) {
        honorChanged = true
        return copy
      }
      return item
    })
    if (honorChanged) {
      nextHonors = mapped
      changed = true
    }
  }

  if (!changed) return book
  const out: Record<string, unknown> = { ...rec }
  if (nextSource) out.source_url = nextSource
  else delete out.source_url
  if (nextCover) out.cover_url = nextCover
  else delete out.cover_url
  if (nextHonors !== undefined) out.honors = nextHonors
  return out as T
}

/**
 * Ensure Cloud Sync bearer writeTokens are only ever transmitted over HTTPS
 * (allowing cleartext HTTP strictly for loopback localhost/127.0.0.1 tests).
 */
export function assertSecureSyncApiBase(apiBase: string): string {
  const clean = apiBase.trim().replace(/\/+$/, "")
  let parsed: URL
  try {
    parsed = new URL(clean)
  } catch {
    throw new Error("Invalid Cloud Sync API URL")
  }
  if (parsed.protocol === "https:") return clean
  if (
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  ) {
    return clean
  }
  throw new Error("Cloud Sync requires an HTTPS endpoint")
}
