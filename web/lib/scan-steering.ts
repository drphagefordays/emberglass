/**
 * Privacy-preserving split-plane scan steering & private weekly drop client.
 *
 * - Keeps all personal history (ratings, notes, reading log, read/DNF dates,
 *   profile name) strictly inside the zero-knowledge E2E-encrypted vault.
 * - Optionally shares ONLY anonymized subgenre weights, top `discovery_focus`,
 *   active author names/tiers, and edition language with the user's private
 *   `reading-sync` Cloudflare Worker so weekly scans are guided by calibration.
 * - Pulls the user's own strictly vault-authenticated weekly `scan_drops` so
 *   multiple discrete users remain completely isolated from one another.
 */
import type { Author, BookRecord, TasteData } from "./types"
import type { MemoryAppId } from "./local-memory"
import { DEFAULT_EDITION_LANGUAGE, type EditionLanguage } from "./live-catalog"
import { DEFAULT_SYNC_API_BASE, deriveSyncCredentials } from "./cloud-sync"
import { assertSecureSyncApiBase, safeJsonParse } from "./security"

export interface SteeringAuthorSignal {
  id: string
  name: string
  tier: "core" | "watchlist"
  tags: string[]
}

export interface AnonymizedSteeringSignal {
  discovery_focus: string[]
  tag_weights: Record<string, number>
  authors: SteeringAuthorSignal[]
  edition_language: EditionLanguage
}

export interface ScanSteeringPref {
  enabled: boolean
  lastPushedFp: string | null
  lastDropSeenAt: string | null
  lastLiveScanAt: string | null
}

export interface RemoteScanDropBook {
  id: string
  title: string
  author: string
  author_id: string
  release_date: string
  status: "Upcoming" | "Released"
  tags: string[]
  synopsis: string
  cover_url?: string
  ol_work?: string
  isbn13?: string
  pages?: number
  url?: string
  source?: string
}

export type PullScanDropResult =
  | {
      status: "ok"
      hasDrop: boolean
      scannedAt: string | null
      books: BookRecord[]
    }
  | { status: "error"; message: string }

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/

export function scanSteeringPrefKey(app: MemoryAppId, profileId = "default"): string {
  if (app === "perihelion" && profileId !== "default") {
    return `perihelion_scan_steering_${profileId}_v1`
  }
  return `${app}_scan_steering_v1`
}

export function loadScanSteeringPref(app: MemoryAppId, profileId = "default"): ScanSteeringPref {
  const fallback: ScanSteeringPref = {
    enabled: true,
    lastPushedFp: null,
    lastDropSeenAt: null,
    lastLiveScanAt: null,
  }
  if (typeof window === "undefined") return fallback
  try {
    const raw = localStorage.getItem(scanSteeringPrefKey(app, profileId))
    if (!raw) return fallback
    const parsed = safeJsonParse<Partial<ScanSteeringPref>>(raw)
    return {
      enabled: parsed.enabled !== false,
      lastPushedFp: typeof parsed.lastPushedFp === "string" ? parsed.lastPushedFp : null,
      lastDropSeenAt: typeof parsed.lastDropSeenAt === "string" ? parsed.lastDropSeenAt : null,
      lastLiveScanAt: typeof parsed.lastLiveScanAt === "string" ? parsed.lastLiveScanAt : null,
    }
  } catch {
    return fallback
  }
}

export function saveScanSteeringPref(
  app: MemoryAppId,
  pref: ScanSteeringPref,
  profileId = "default"
): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(scanSteeringPrefKey(app, profileId), JSON.stringify(pref))
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Extracts ONLY non-identifying scan steering fields from local profile data.
 * Never includes profile name, ratings, notes, reading log, or feedback history.
 */
export function buildAnonymizedSteeringSignal(
  authors: Author[],
  taste: TasteData,
  editionLanguage: EditionLanguage = DEFAULT_EDITION_LANGUAGE
): AnonymizedSteeringSignal {
  const tagWeights: Record<string, number> = {}
  const rawWeights = Object.entries(taste.tag_weights ?? {})
    .filter(([k, v]) => SLUG_RE.test(k) && typeof v?.weight === "number" && Number.isFinite(v.weight))
    .sort((a, b) => b[1].weight - a[1].weight || a[0].localeCompare(b[0]))
    .slice(0, 40)

  for (const [k, v] of rawWeights) {
    tagWeights[k] = Math.max(0.2, Math.min(3.0, Math.round(v.weight * 1000) / 1000))
  }

  const focusSource =
    Array.isArray(taste.discovery_focus) && taste.discovery_focus.length > 0
      ? taste.discovery_focus
      : rawWeights.slice(0, 4).map(([k]) => k)

  const discoveryFocus = Array.from(
    new Set(focusSource.map((k) => k.trim().toLowerCase()).filter((k) => SLUG_RE.test(k)))
  ).slice(0, 6)

  const activeAuthors = authors
    .filter((a) => a.tier === "core" || a.tier === "watchlist")
    .sort((a, b) => {
      if (a.tier !== b.tier) return a.tier === "core" ? -1 : 1
      return a.name.localeCompare(b.name)
    })
    .slice(0, 60)
    .map((a) => ({
      id: a.id,
      name: a.name.trim().slice(0, 80),
      tier: a.tier as "core" | "watchlist",
      tags: (a.tags ?? []).filter((t) => SLUG_RE.test(t)).slice(0, 4),
    }))

  return {
    discovery_focus: discoveryFocus,
    tag_weights: tagWeights,
    authors: activeAuthors,
    edition_language: editionLanguage,
  }
}

export function steeringSignalFingerprint(signal: AnonymizedSteeringSignal): string {
  return JSON.stringify(signal)
}

export function dropBookToBookRecord(item: RemoteScanDropBook): BookRecord {
  return {
    id: item.id,
    title: item.title,
    author: item.author,
    author_id: item.author_id,
    release_date: item.release_date,
    status: item.status === "Released" ? "Released" : "Upcoming",
    tags: Array.isArray(item.tags) ? item.tags.slice(0, 4) : [],
    synopsis: item.synopsis || "Discovered via weekly private scan.",
    ...(item.cover_url ? { cover_url: item.cover_url } : {}),
    ...(item.ol_work ? { ol_work: item.ol_work } : {}),
    ...(item.isbn13 ? { isbn13: item.isbn13 } : {}),
    ...(typeof item.pages === "number" ? { pages: item.pages } : {}),
    ...(item.url ? { url: item.url } : {}),
  }
}

export async function pushScanSteering(opts: {
  app: MemoryAppId
  syncKey: string
  signal: AnonymizedSteeringSignal
  apiBase?: string
  fetchImpl?: typeof fetch
}): Promise<{ ok: boolean; updatedAt?: string; lastScannedAt?: string | null; message?: string }> {
  const fetchFn = opts.fetchImpl ?? fetch
  try {
    const apiBase = assertSecureSyncApiBase(opts.apiBase ?? DEFAULT_SYNC_API_BASE)
    const creds = await deriveSyncCredentials(opts.syncKey)
    const res = await fetchFn(`${apiBase}/v1/steering/${opts.app}/${creds.vaultId}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${creds.writeToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(opts.signal),
      cache: "no-store",
    })
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string }
      return { ok: false, message: err.error || `HTTP ${res.status}` }
    }
    const body = (await res.json()) as { updated_at?: string; last_scanned_at?: string | null }
    return {
      ok: true,
      updatedAt: body.updated_at,
      lastScannedAt: body.last_scanned_at ?? null,
    }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Steering update failed" }
  }
}

export async function deleteScanSteering(opts: {
  app: MemoryAppId
  syncKey: string
  apiBase?: string
  fetchImpl?: typeof fetch
}): Promise<{ ok: boolean; message?: string }> {
  const fetchFn = opts.fetchImpl ?? fetch
  try {
    const apiBase = assertSecureSyncApiBase(opts.apiBase ?? DEFAULT_SYNC_API_BASE)
    const creds = await deriveSyncCredentials(opts.syncKey)
    const res = await fetchFn(`${apiBase}/v1/steering/${opts.app}/${creds.vaultId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${creds.writeToken}`,
      },
      cache: "no-store",
    })
    if (res.ok || res.status === 404) return { ok: true }
    const err = (await res.json().catch(() => ({}))) as { error?: string }
    return { ok: false, message: err.error || `HTTP ${res.status}` }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Steering purge failed" }
  }
}

export async function pullPrivateScanDrop(opts: {
  app: MemoryAppId
  syncKey: string
  sinceIso?: string | null
  apiBase?: string
  fetchImpl?: typeof fetch
}): Promise<PullScanDropResult> {
  const fetchFn = opts.fetchImpl ?? fetch
  try {
    const apiBase = assertSecureSyncApiBase(opts.apiBase ?? DEFAULT_SYNC_API_BASE)
    const creds = await deriveSyncCredentials(opts.syncKey)
    const query = opts.sinceIso ? `?since=${encodeURIComponent(opts.sinceIso)}` : ""
    const res = await fetchFn(`${apiBase}/v1/scan-drop/${opts.app}/${creds.vaultId}${query}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${creds.writeToken}`,
      },
      cache: "no-store",
    })
    if (res.status === 404) {
      return { status: "ok", hasDrop: false, scannedAt: null, books: [] }
    }
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string }
      return { status: "error", message: err.error || `HTTP ${res.status}` }
    }
    const data = (await res.json()) as {
      has_drop?: boolean
      scanned_at?: string | null
      books?: RemoteScanDropBook[]
    }
    const books = Array.isArray(data.books) ? data.books.map(dropBookToBookRecord) : []
    return {
      status: "ok",
      hasDrop: Boolean(data.has_drop && books.length > 0),
      scannedAt: data.scanned_at ?? null,
      books,
    }
  } catch (err) {
    return { status: "error", message: err instanceof Error ? err.message : "Scan drop fetch failed" }
  }
}

export function isLocalAutoScanDue(
  lastScanIso: string | null,
  nowMs = Date.now(),
  intervalDays = 7
): boolean {
  if (!lastScanIso) return false
  const parsed = Date.parse(lastScanIso)
  if (!Number.isFinite(parsed)) return false
  return nowMs - parsed >= intervalDays * 86_400_000
}
