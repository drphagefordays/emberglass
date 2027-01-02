/*
 * Client-side RFC 5545 personal release calendar (.ics) generator.
 *
 * Unlike the static repository `releases.ics` (which only reflects the public
 * baseline catalogue), this builds an `.ics` calendar directly in memory from
 * the reader's private followed authors/series, boosted/sealed releases, core
 * roster, and Want-to-Read shelf — zero personal data leaves the device.
 */
import { isBacklist } from "./backlist"
import { PUBLIC_WEB_ORIGINS } from "./cloud-sync"
import { type FollowState, isFollowed, makeAuthorResolver, seriesOf } from "./follows"
import type { MemoryAppId } from "./local-memory"
import { slugify } from "./scoring"
import { sanitizeExternalHttpUrl } from "./security"
import type { Author, BookRecord, ScoredBook } from "./types"

const FULL_ISO_DAY_RE = /^(\d{4})-(\d{2})-(\d{2})/

export interface PersonalCalendarBookEntry {
  book: BookRecord | ScoredBook
  reasons: string[]
  isoDate: string
}

function addDaysIso(isoDay: string, days: number): string {
  const m = FULL_ISO_DAY_RE.exec(isoDay)
  if (!m) return isoDay
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + days * 86_400_000
  return new Date(utc).toISOString().slice(0, 10)
}

function toIcsDate(isoDay: string): string {
  return isoDay.slice(0, 10).replace(/-/g, "")
}

function toIcsTimestamp(iso: string): string {
  const ms = Date.parse(iso)
  const d = Number.isFinite(ms) ? new Date(ms) : new Date()
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")
}

export function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
}

/**
 * RFC 5545 §3.1 content-line folding: max 75 UTF-8 octets per physical line,
 * continued with CRLF + single ASCII space without splitting multi-byte UTF-8 codepoints.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).byteLength <= 75) return line
  const parts: string[] = []
  let current = ""
  let currentBytes = 0
  let limit = 75

  for (const ch of line) {
    const chBytes = encoder.encode(ch).byteLength
    if (currentBytes + chBytes > limit && current.length > 0) {
      parts.push(current)
      current = " " + ch
      currentBytes = 1 + chBytes
      limit = 75
    } else {
      current += ch
      currentBytes += chBytes
    }
  }
  if (current.length > 0) parts.push(current)
  return parts.join("\r\n")
}

export function selectPersonalCalendarBooks(opts: {
  books: (BookRecord | ScoredBook)[]
  authors: Author[]
  follows?: FollowState
  todayIso?: string
}): PersonalCalendarBookEntry[] {
  const todayIso = (opts.todayIso ?? new Date().toISOString()).slice(0, 10)
  const cutoffIso = addDaysIso(todayIso, -30)
  const resolveAuthor = makeAuthorResolver(opts.books, opts.authors)
  const tierById = new Map(opts.authors.map((a) => [a.id, a.tier]))

  const primary: PersonalCalendarBookEntry[] = []
  const fallback: PersonalCalendarBookEntry[] = []

  for (const book of opts.books) {
    if (isBacklist(book)) continue
    if (book.user_signal === "dismissed") continue
    if (book.reading_status === "read" || book.reading_status === "dnf") continue
    const m = FULL_ISO_DAY_RE.exec(book.release_date ?? "")
    if (!m) continue
    const isoDate = `${m[1]}-${m[2]}-${m[3]}`
    if (isoDate < cutoffIso) continue

    const aid = resolveAuthor(book)
    const authorTier = tierById.get(aid)
    if (authorTier === "muted") continue

    const reasons: string[] = []
    if (opts.follows && isFollowed(book, opts.follows, resolveAuthor, opts.books)) {
      reasons.push("Followed")
    }
    if (book.user_signal === "liked") {
      reasons.push("Highlighted")
    }
    if (book.reading_status === "want" || book.reading_status === "reading") {
      reasons.push("Reading List")
    }
    if (authorTier === "core") {
      reasons.push("Core Author")
    }

    if (reasons.length > 0) {
      primary.push({ book, reasons, isoDate })
    } else if (
      authorTier === "watchlist" ||
      ("match_score" in book && typeof book.match_score === "number" && book.match_score >= 73)
    ) {
      fallback.push({
        book,
        reasons: [authorTier === "watchlist" ? "Watchlist Author" : "High-Match Radar"],
        isoDate,
      })
    }
  }

  const chosen = primary.length > 0 ? primary : fallback
  return chosen.sort(
    (a, b) => a.isoDate.localeCompare(b.isoDate) || a.book.title.localeCompare(b.book.title)
  )
}

export function buildPersonalReleaseIcs(opts: {
  app: MemoryAppId
  profileName?: string
  books: (BookRecord | ScoredBook)[]
  authors: Author[]
  follows?: FollowState
  todayIso?: string
  generatedAtIso?: string
}): { ics: string; eventCount: number; filename: string } {
  const generatedAtIso = opts.generatedAtIso ?? new Date().toISOString()
  const dtstamp = toIcsTimestamp(generatedAtIso)
  const entries = selectPersonalCalendarBooks({
    books: opts.books,
    authors: opts.authors,
    follows: opts.follows,
    todayIso: opts.todayIso,
  })

  const appTitle = opts.app === "perihelion" ? "Perihelion Sci-Fi Radar" : "Emberglass Release Sanctum"
  const cleanProfile = opts.profileName?.trim()
  const calName = cleanProfile ? `${cleanProfile} — ${appTitle}` : appTitle
  const nameSlug = cleanProfile ? `-${slugify(cleanProfile)}` : ""
  const filename = `${opts.app}${nameSlug}-releases.ics`
  const domainHost = opts.app === "perihelion" ? "perihelion.davidparker.se" : "emberglass.davidparker.se"

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//David Parker//${appTitle}//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
  ]

  for (const { book, reasons, isoDate } of entries) {
    const dtStart = toIcsDate(isoDate)
    const dtEnd = toIcsDate(addDaysIso(isoDate, 1))
    const ser = seriesOf(book, opts.books)
    const seriesLabel = ser
      ? ser.number != null
        ? `${ser.name} #${ser.number}`
        : ser.name
      : undefined
    const predStars =
      "prediction" in book && book.prediction
        ? `Predicted ${book.prediction.rating.toFixed(1)}★ (${Math.round(book.prediction.pLike * 100)}% match)`
        : "match_score" in book && typeof book.match_score === "number"
          ? `${book.match_score}% match`
          : undefined

    const descParts = [
      `${book.title} by ${book.author}`,
      seriesLabel ? `Series: ${seriesLabel}` : "",
      predStars ?? "",
      `Tracked via: ${reasons.join(", ")}`,
      book.imprint ? `Imprint: ${book.imprint}` : "",
      book.synopsis ? `\n${book.synopsis.trim()}` : "",
    ].filter(Boolean)

    const safeUrl = sanitizeExternalHttpUrl(book.url) ?? PUBLIC_WEB_ORIGINS[opts.app]

    lines.push("BEGIN:VEVENT")
    lines.push(`UID:${escapeIcsText(book.id)}@${domainHost}`)
    lines.push(`DTSTAMP:${dtstamp}`)
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`)
    lines.push(`DTEND;VALUE=DATE:${dtEnd}`)
    lines.push(`SUMMARY:${escapeIcsText(`${book.title} — ${book.author}`)}`)
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`)
    lines.push(`URL:${safeUrl}`)
    lines.push("TRANSP:TRANSPARENT")
    lines.push("END:VEVENT")
  }

  lines.push("END:VCALENDAR")
  const ics = lines.map(foldIcsLine).join("\r\n") + "\r\n"
  return { ics, eventCount: entries.length, filename }
}
