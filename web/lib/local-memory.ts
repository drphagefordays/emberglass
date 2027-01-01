/*
 * Per-user local memory files + safe opt-in catalog update merging.
 *
 * 1. Every user's personal memory (authors, ratings, reading status, wax seals,
 *    marginalia, follows, Bayesian posterior) lives locally in their browser
 *    and can optionally be linked directly to a real `.json` file on their
 *    computer / iCloud / Dropbox / OneDrive via the File System Access API
 *    (with IndexedDB handle persistence and standard JSON export/import fallback).
 *
 * 2. Whenever the maintainer pushes new app code or catalog releases to GitHub
 *    Pages, returning users automatically receive new UI code while retaining
 *    100% of their personal memory, and can opt in to merge new catalog
 *    releases/metadata without losing custom authors or live-fetched books.
 */
import type { AuthorsData, BookRecord, BooksData, TasteData } from "./types"
import type { FollowState } from "./follows"
import { type EditionLanguage, normalizeEditionLanguage } from "./live-catalog"
import { type ProfileSnapshot, mergeProfileData, sameBook } from "./merge"
import { fnv1a } from "./model"
import { type ProgressionRecord, normalizeProgressionRecord } from "./progression"
import { slugify } from "./scoring"
import { safeJsonParse, sanitizeBookRecordUrls } from "./security"

export type MemoryAppId = "emberglass" | "perihelion"

export interface SavedCrucibleBrew {
  id: string
  label: string
  items: { kind: "mood" | "book"; id: string }[]
}

export interface MemoryFileEnvelope {
  app: MemoryAppId
  schema_version: 1
  saved_at: string
  profile_name?: string
  preferred_language?: EditionLanguage
  catalog_fingerprint?: string
  state: ProfileSnapshot
  follows?: FollowState
  seen_honors?: string[]
  progression?: ProgressionRecord
  marginalia?: Record<string, string>
  custom_brews?: SavedCrucibleBrew[]
}

export interface CatalogUpdateDiff {
  fingerprint: string
  newBooksForUser: number
  newStarterBooks: number
  updatedMetadata: number
}

// ---- Minimal File System Access API ambient typings (strict, zero `any`) ----

export interface LocalFileHandle {
  readonly name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>
    close: () => Promise<void>
  }>
  queryPermission?: (desc?: { mode?: "read" | "readwrite" }) => Promise<"granted" | "denied" | "prompt">
  requestPermission?: (desc?: { mode?: "read" | "readwrite" }) => Promise<"granted" | "denied" | "prompt">
}

interface PickerWindow extends Window {
  showSaveFilePicker?: (opts?: {
    suggestedName?: string
    types?: { description?: string; accept: Record<string, string[]> }[]
  }) => Promise<LocalFileHandle>
  showOpenFilePicker?: (opts?: {
    multiple?: boolean
    types?: { description?: string; accept: Record<string, string[]> }[]
  }) => Promise<LocalFileHandle[]>
}

export function supportsFileSystemAccess(): boolean {
  if (typeof window === "undefined") return false
  const w = window as PickerWindow
  return typeof w.showSaveFilePicker === "function" && typeof w.showOpenFilePicker === "function"
}

// ---- Deterministic Catalog Fingerprinting & Safe Opt-In Merge ----

/**
 * Deterministic fingerprint of the deployed static catalog (books, release
 * dates, honors, covers, authors, and genre keys). Changes whenever the
 * maintainer ships new catalog data to GitHub Pages.
 */
export function computeCatalogFingerprint(snapshot: ProfileSnapshot): string {
  const booksPart = (snapshot.booksData.books ?? [])
    .map((b) => [
      b.id,
      b.release_date ?? "",
      b.status ?? "",
      b.cover_url ?? "",
      (b.honors ?? []).length,
      (b.tags ?? []).join(","),
    ])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])))

  const authorsPart = (snapshot.authorsData.authors ?? [])
    .map((a) => a.id)
    .sort()

  const tagsPart = Object.keys(snapshot.tasteData.tag_weights ?? {}).sort()

  const text = JSON.stringify(["catalog-v1", booksPart, authorsPart, tagsPart])
  return fnv1a(text).toString(16).padStart(8, "0")
}

function isPersonalLiveBook(b: BookRecord, userAuthorIds: Set<string>): boolean {
  if (b.is_cataloged) return true
  if (b.source_name && b.source_name.includes("· Live")) return true
  const aid = b.author_id || slugify(b.author)
  return Boolean(aid && userAuthorIds.has(aid))
}

/**
 * Summarize what an upstream catalog update would contribute without mutating
 * local memory.
 */
export function inspectCatalogUpdate(
  local: ProfileSnapshot,
  upstream: ProfileSnapshot,
  includeNewStarterBooks: boolean
): CatalogUpdateDiff {
  const fingerprint = computeCatalogFingerprint(upstream)
  const userAuthorIds = new Set((local.authorsData.authors ?? []).map((a) => a.id))
  const localBooks = local.booksData.books ?? []
  const upstreamBooks = upstream.booksData.books ?? []

  let newBooksForUser = 0
  let newStarterBooks = 0
  let updatedMetadata = 0

  for (const up of upstreamBooks) {
    const match = localBooks.find((loc) => sameBook(loc, up))
    if (match) {
      if (
        match.release_date !== up.release_date ||
        match.cover_url !== up.cover_url ||
        (match.honors?.length ?? 0) !== (up.honors?.length ?? 0) ||
        match.status !== up.status
      ) {
        updatedMetadata++
      }
    } else {
      const aid = up.author_id || slugify(up.author)
      if (userAuthorIds.has(aid)) newBooksForUser++
      else if (includeNewStarterBooks) newStarterBooks++
    }
  }

  return { fingerprint, newBooksForUser, newStarterBooks, updatedMetadata }
}

/**
 * Merge newly deployed upstream catalog metadata/releases into a reader's
 * local memory while strictly preserving:
 *  - All user ratings, wax seals, reading statuses, notes & Bayesian history
 *  - Every custom author the user inscribed
 *  - Every live-fetched book (Open Library / Apple Books) on the user's shelves
 *
 * When `includeNewStarterBooks` is false (custom 20-author shelf), only
 * matching books and brand-new upstream books by the user's own authors are
 * merged in—never dumping unrelated showcase authors onto their shelf.
 */
export function mergeCatalogUpdateSafely(
  local: ProfileSnapshot,
  upstream: ProfileSnapshot,
  opts: { includeNewStarterBooks: boolean }
): ProfileSnapshot {
  const userAuthorIds = new Set((local.authorsData.authors ?? []).map((a) => a.id))
  const merged = mergeProfileData(local, upstream, { addNew: opts.includeNewStarterBooks })

  // 1. Preserve custom authors that do not exist in the upstream starter roster
  const mergedAuthorIds = new Set(merged.authorsData.authors.map((a) => a.id))
  const preservedAuthors = [...merged.authorsData.authors]
  for (const a of local.authorsData.authors ?? []) {
    if (!mergedAuthorIds.has(a.id)) {
      preservedAuthors.push(a)
      mergedAuthorIds.add(a.id)
    }
  }

  // 2. Preserve live-fetched books & books by custom authors even if unrated
  const mergedBooks = [...merged.booksData.books]
  for (const loc of local.booksData.books ?? []) {
    if (!isPersonalLiveBook(loc, userAuthorIds)) continue
    if (!mergedBooks.some((b) => sameBook(b, loc))) {
      mergedBooks.push(loc)
    }
  }

  // 3. When on a custom shelf (includeNewStarterBooks=false), still bring in
  //    brand-new upstream books written by authors on the user's own roster
  if (!opts.includeNewStarterBooks) {
    const mutedIds = new Set(
      (local.authorsData.authors ?? []).filter((a) => a.tier === "muted").map((a) => a.id)
    )
    for (const up of upstream.booksData.books ?? []) {
      const aid = up.author_id || slugify(up.author)
      const isHorizonStretch = up.tier === "discovered" && !mutedIds.has(aid) && !userAuthorIds.has(aid)
      if (!userAuthorIds.has(aid) && !isHorizonStretch) continue
      if (!mergedBooks.some((b) => sameBook(b, up))) {
        if (isHorizonStretch) mergedBooks.push(up)
        else mergedBooks.unshift(up)
      }
    }
  }

  return {
    authorsData: { ...merged.authorsData, authors: preservedAuthors },
    tasteData: merged.tasteData,
    booksData: { ...merged.booksData, books: mergedBooks },
  }
}

// ---- IndexedDB Persistence for Linked FileSystemFileHandle ----

const IDB_STORE = "handles"

function openHandleDb(appId: MemoryAppId): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(`${appId}_memory_handles_v1`, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function loadStoredFileHandle(appId: MemoryAppId): Promise<LocalFileHandle | null> {
  if (typeof indexedDB === "undefined") return null
  try {
    const db = await openHandleDb(appId)
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly")
      const req = tx.objectStore(IDB_STORE).get("primary")
      req.onsuccess = () => resolve((req.result as LocalFileHandle | undefined) ?? null)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return null
  }
}

export async function saveStoredFileHandle(appId: MemoryAppId, handle: LocalFileHandle): Promise<void> {
  if (typeof indexedDB === "undefined") return
  try {
    const db = await openHandleDb(appId)
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite")
      tx.objectStore(IDB_STORE).put(handle, "primary")
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // Ignore IndexedDB quota / private-mode errors
  }
}

export async function clearStoredFileHandle(appId: MemoryAppId): Promise<void> {
  if (typeof indexedDB === "undefined") return
  try {
    const db = await openHandleDb(appId)
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite")
      tx.objectStore(IDB_STORE).delete("primary")
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // Ignore errors
  }
}

// ---- Native File Picker Read / Write Helpers ----

export async function ensureHandlePermission(
  handle: LocalFileHandle,
  mode: "read" | "readwrite",
  allowPrompt: boolean
): Promise<boolean> {
  try {
    if (handle.queryPermission) {
      const cur = await handle.queryPermission({ mode })
      if (cur === "granted") return true
    }
    if (!allowPrompt) return false
    if (handle.requestPermission) {
      const res = await handle.requestPermission({ mode })
      return res === "granted"
    }
    return true
  } catch {
    return false
  }
}

export async function writeEnvelopeToHandle(
  handle: LocalFileHandle,
  envelope: MemoryFileEnvelope,
  allowPrompt = false
): Promise<boolean> {
  const ok = await ensureHandlePermission(handle, "readwrite", allowPrompt)
  if (!ok) return false
  try {
    const writable = await handle.createWritable()
    await writable.write(JSON.stringify(envelope, null, 2) + "\n")
    await writable.close()
    return true
  } catch {
    return false
  }
}

export async function linkNewMemoryFile(
  appId: MemoryAppId,
  envelope: MemoryFileEnvelope
): Promise<LocalFileHandle | null> {
  if (!supportsFileSystemAccess()) return null
  const w = window as PickerWindow
  const nameSlug = envelope.profile_name ? slugify(envelope.profile_name) : ""
  const suggestedName = nameSlug ? `${appId}-${nameSlug}-profile.json` : `${appId}-profile.json`
  try {
    const handle = await w.showSaveFilePicker!({
      suggestedName,
      types: [{ description: "Local Profile Memory File (.json)", accept: { "application/json": [".json"] } }],
    })
    await writeEnvelopeToHandle(handle, envelope, true)
    await saveStoredFileHandle(appId, handle)
    return handle
  } catch {
    return null
  }
}

export async function openLinkedMemoryFile(
  appId: MemoryAppId
): Promise<{ handle: LocalFileHandle; envelope: MemoryFileEnvelope } | null> {
  if (!supportsFileSystemAccess()) return null
  const w = window as PickerWindow
  try {
    const [handle] = await w.showOpenFilePicker!({
      multiple: false,
      types: [{ description: "Local Archive Memory File (.json)", accept: { "application/json": [".json"] } }],
    })
    if (!handle) return null
    const envelope = await readEnvelopeFromHandle(handle, appId, true)
    if (!envelope) return null
    await saveStoredFileHandle(appId, handle)
    return { handle, envelope }
  } catch {
    return null
  }
}

export async function readEnvelopeFromHandle(
  handle: LocalFileHandle,
  appId: MemoryAppId,
  allowPrompt = false
): Promise<MemoryFileEnvelope | null> {
  const ok = await ensureHandlePermission(handle, "read", allowPrompt)
  if (!ok) return null
  try {
    const file = await handle.getFile()
    const text = await file.text()
    return parseMemoryEnvelope(text, appId)
  } catch {
    return null
  }
}

/**
 * Parse a local memory JSON file, accepting both the v1 MemoryFileEnvelope
 * shape and older raw `{ state }` or `{ authorsData, booksData, tasteData }`
 * exports cleanly.
 */
export function parseMemoryEnvelope(
  text: string,
  fallbackApp: MemoryAppId
): MemoryFileEnvelope | null {
  try {
    const raw = safeJsonParse<Record<string, unknown>>(text)
    if (!raw || typeof raw !== "object") return null

    const stateCandidate = (raw.state && typeof raw.state === "object"
      ? raw.state
      : raw) as Partial<ProfileSnapshot>

    const authorsData = stateCandidate.authorsData as AuthorsData | undefined
    const rawBooksData = stateCandidate.booksData as BooksData | undefined
    const tasteData = stateCandidate.tasteData as TasteData | undefined
    if (!authorsData?.authors || !rawBooksData?.books || !tasteData?.tag_weights) return null
    const booksData: BooksData = {
      ...rawBooksData,
      books: rawBooksData.books.map((b) => sanitizeBookRecordUrls(b)),
    }

    return {
      app: raw.app === "emberglass" || raw.app === "perihelion" ? raw.app : fallbackApp,
      schema_version: 1,
      saved_at: typeof raw.saved_at === "string" ? raw.saved_at : new Date().toISOString(),
      profile_name:
        typeof raw.profile_name === "string" && raw.profile_name.trim()
          ? raw.profile_name.trim()
          : undefined,
      preferred_language:
        typeof raw.preferred_language === "string" && raw.preferred_language.trim()
          ? normalizeEditionLanguage(raw.preferred_language)
          : undefined,
      catalog_fingerprint:
        typeof raw.catalog_fingerprint === "string" ? raw.catalog_fingerprint : undefined,
      state: { authorsData, booksData, tasteData },
      follows: raw.follows && typeof raw.follows === "object" ? (raw.follows as FollowState) : undefined,
      seen_honors: Array.isArray(raw.seen_honors)
        ? raw.seen_honors.filter((x): x is string => typeof x === "string")
        : undefined,
      progression: normalizeProgressionRecord(raw.progression),
      marginalia:
        raw.marginalia && typeof raw.marginalia === "object"
          ? (raw.marginalia as Record<string, string>)
          : undefined,
      custom_brews: Array.isArray(raw.custom_brews)
        ? (raw.custom_brews as SavedCrucibleBrew[])
        : undefined,
    }
  } catch {
    return null
  }
}
