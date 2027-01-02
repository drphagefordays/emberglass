/*
 * Live Over-The-Air (OTA) shared-catalogue poller for installed Android APKs
 * and long-lived browser sessions.
 *
 * Why two-stage probing:
 *  1. `https://api.github.com/repos/drphagefordays/<repo>/commits?path=data&per_page=1`
 *     explicitly allows `If-None-Match` in CORS `Access-Control-Allow-Headers` and
 *     returns a 0-byte `304 Not Modified` when `data/` has not changed.
 *  2. Only when `data/` has a new commit (or on fallback) do we fetch the raw
 *     JSON files from `https://raw.githubusercontent.com/...` using preflight-free
 *     simple `GET` requests (`Access-Control-Allow-Origin: *`), validate them via
 *     `parseSnapshot`, sanitize external URLs, and surface any new books/honors/date
 *     shifts to the opt-in catalogue update banner.
 */
import { type DiscoveryHints, NO_HINTS, parseDiscoveryHints } from "./discovery-hints"
import { computeCatalogFingerprint, type MemoryAppId } from "./local-memory"
import type { ProfileSnapshot } from "./merge"
import { parseSnapshot, safeParseFile } from "./schema"
import { safeJsonParse, sanitizeBookRecordUrls } from "./security"
import type { ThemesData } from "./types"

export const OTA_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000 // 24 hours

const REPO_BY_APP: Record<MemoryAppId, string> = {
  perihelion: "drphagefordays/perihelion",
  emberglass: "drphagefordays/emberglass",
}

export interface UpstreamOtaMeta {
  lastCheckedAt: string | null
  etag: string | null
  commitSha: string | null
  lastFingerprint: string | null
}

export type UpstreamOtaResult =
  | { status: "skipped"; reason: "fresh" | "offline" }
  | {
      status: "unchanged"
      checkedAt: string
      etag: string | null
      commitSha: string | null
      fingerprint: string
    }
  | {
      status: "updated"
      checkedAt: string
      etag: string | null
      commitSha: string | null
      fingerprint: string
      snapshot: ProfileSnapshot
      themesData?: ThemesData
      discoveryHints: DiscoveryHints
    }
  | { status: "error"; message: string }

export function upstreamOtaStorageKey(app: MemoryAppId): string {
  return `${app}_upstream_ota_v1`
}

export function loadUpstreamOtaMeta(app: MemoryAppId): UpstreamOtaMeta {
  if (typeof window === "undefined") {
    return { lastCheckedAt: null, etag: null, commitSha: null, lastFingerprint: null }
  }
  try {
    const raw = localStorage.getItem(upstreamOtaStorageKey(app))
    if (!raw) return { lastCheckedAt: null, etag: null, commitSha: null, lastFingerprint: null }
    const parsed = safeJsonParse<Partial<UpstreamOtaMeta>>(raw)
    return {
      lastCheckedAt: typeof parsed.lastCheckedAt === "string" ? parsed.lastCheckedAt : null,
      etag: typeof parsed.etag === "string" ? parsed.etag : null,
      commitSha: typeof parsed.commitSha === "string" ? parsed.commitSha : null,
      lastFingerprint: typeof parsed.lastFingerprint === "string" ? parsed.lastFingerprint : null,
    }
  } catch {
    return { lastCheckedAt: null, etag: null, commitSha: null, lastFingerprint: null }
  }
}

export function saveUpstreamOtaMeta(app: MemoryAppId, meta: UpstreamOtaMeta): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(upstreamOtaStorageKey(app), JSON.stringify(meta))
  } catch {
    // Ignore storage quota errors
  }
}

export function isOtaCheckDue(lastCheckedAt: string | null, nowMs = Date.now()): boolean {
  if (!lastCheckedAt) return true
  const parsed = Date.parse(lastCheckedAt)
  if (!Number.isFinite(parsed)) return true
  return nowMs - parsed >= OTA_CHECK_INTERVAL_MS
}

async function fetchOptionalJson(url: string, fetchFn: typeof fetch): Promise<unknown> {
  try {
    const res = await fetchFn(url, { method: "GET", cache: "no-cache" })
    if (!res.ok) return undefined
    const text = await res.text()
    return safeJsonParse(text)
  } catch {
    return undefined
  }
}

export async function checkLiveUpstreamCatalog(opts: {
  app: MemoryAppId
  currentFingerprint: string
  lastCheckedAt: string | null
  etag?: string | null
  commitSha?: string | null
  force?: boolean
  nowIso?: string
  fetchImpl?: typeof fetch
}): Promise<UpstreamOtaResult> {
  const nowIso = opts.nowIso ?? new Date().toISOString()
  const nowMs = Date.parse(nowIso)
  if (!opts.force && !isOtaCheckDue(opts.lastCheckedAt, Number.isFinite(nowMs) ? nowMs : Date.now())) {
    return { status: "skipped", reason: "fresh" }
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { status: "skipped", reason: "offline" }
  }

  const fetchFn = opts.fetchImpl ?? fetch
  const repo = REPO_BY_APP[opts.app]
  const commitsUrl = `https://api.github.com/repos/${repo}/commits?path=data&per_page=1`
  const rawBase = `https://raw.githubusercontent.com/${repo}/main/data`

  let nextEtag = opts.etag ?? null
  let nextSha = opts.commitSha ?? null

  try {
    // Stage 1: Lightweight conditional commit probe (CORS-safe with If-None-Match)
    const probeHeaders: Record<string, string> = {
      Accept: "application/vnd.github+json",
    }
    if (opts.etag) {
      probeHeaders["If-None-Match"] = opts.etag
    }
    const probeRes = await fetchFn(commitsUrl, {
      method: "GET",
      headers: probeHeaders,
      cache: "no-store",
    }).catch(() => null)

    if (probeRes) {
      if (probeRes.status === 304) {
        return {
          status: "unchanged",
          checkedAt: nowIso,
          etag: nextEtag,
          commitSha: nextSha,
          fingerprint: opts.currentFingerprint,
        }
      }
      if (probeRes.ok) {
        const headerEtag = probeRes.headers.get("etag")
        if (headerEtag) nextEtag = headerEtag
        const commits = safeJsonParse<unknown>(await probeRes.text())
        const headSha =
          Array.isArray(commits) &&
          commits[0] &&
          typeof commits[0] === "object" &&
          typeof (commits[0] as { sha?: unknown }).sha === "string"
            ? (commits[0] as { sha: string }).sha
            : null
        if (headSha) {
          if (opts.commitSha && headSha === opts.commitSha && !opts.force) {
            return {
              status: "unchanged",
              checkedAt: nowIso,
              etag: nextEtag,
              commitSha: headSha,
              fingerprint: opts.currentFingerprint,
            }
          }
          nextSha = headSha
        }
      }
    }

    // Stage 2: Fetch live shared catalogue JSON files (preflight-free simple GETs)
    const [booksRes, authorsRes, tasteRes, themesRaw, candidatesRaw, tasteQueryRaw, basisRaw] =
      await Promise.all([
        fetchFn(`${rawBase}/books.json`, { method: "GET", cache: "no-cache" }),
        fetchFn(`${rawBase}/authors.json`, { method: "GET", cache: "no-cache" }),
        fetchFn(`${rawBase}/taste.json`, { method: "GET", cache: "no-cache" }),
        fetchOptionalJson(`${rawBase}/themes.json`, fetchFn),
        fetchOptionalJson(`${rawBase}/candidates.json`, fetchFn),
        fetchOptionalJson(`${rawBase}/taste_query.json`, fetchFn),
        fetchOptionalJson(`${rawBase}/embedding_basis.json`, fetchFn),
      ])

    if (!booksRes.ok || !authorsRes.ok || !tasteRes.ok) {
      return {
        status: "error",
        message: `Upstream catalogue HTTP ${booksRes.status}/${authorsRes.status}/${tasteRes.status}`,
      }
    }

    const [booksJson, authorsJson, tasteJson] = await Promise.all([
      booksRes.text().then((t) => safeJsonParse(t)),
      authorsRes.text().then((t) => safeJsonParse(t)),
      tasteRes.text().then((t) => safeJsonParse(t)),
    ])

    const parsed = parseSnapshot({
      booksData: booksJson,
      authorsData: authorsJson,
      tasteData: tasteJson,
    })
    if (!parsed.snapshot) {
      return {
        status: "error",
        message: parsed.issues[0] ?? "Upstream catalogue failed schema validation",
      }
    }

    const sanitizedSnapshot: ProfileSnapshot = {
      ...parsed.snapshot,
      booksData: {
        ...parsed.snapshot.booksData,
        books: parsed.snapshot.booksData.books.map((b) => sanitizeBookRecordUrls(b)),
      },
    }

    const fingerprint = computeCatalogFingerprint(sanitizedSnapshot)
    if (fingerprint === opts.currentFingerprint) {
      return {
        status: "unchanged",
        checkedAt: nowIso,
        etag: nextEtag,
        commitSha: nextSha,
        fingerprint,
      }
    }

    let themesData: ThemesData | undefined
    if (themesRaw !== undefined) {
      const parsedThemes = safeParseFile("themes", themesRaw)
      if (parsedThemes.ok) themesData = parsedThemes.data
    }

    const basisId =
      basisRaw &&
      typeof basisRaw === "object" &&
      typeof (basisRaw as { id?: unknown }).id === "string"
        ? (basisRaw as { id: string }).id
        : undefined
    const discoveryHints =
      candidatesRaw !== undefined || tasteQueryRaw !== undefined
        ? parseDiscoveryHints(candidatesRaw, tasteQueryRaw, basisId)
        : NO_HINTS

    return {
      status: "updated",
      checkedAt: nowIso,
      etag: nextEtag,
      commitSha: nextSha,
      fingerprint,
      snapshot: sanitizedSnapshot,
      ...(themesData ? { themesData } : {}),
      discoveryHints,
    }
  } catch (err) {
    return {
      status: "error",
      message: err instanceof Error ? err.message : "Live catalogue check failed",
    }
  }
}
