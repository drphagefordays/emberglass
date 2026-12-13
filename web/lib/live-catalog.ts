/*
 * Zero-cost, browser-native live author search & book catalog fetcher.
 *
 * Uses two CORS-enabled public endpoints that require zero API keys and zero
 * paid AI:
 *   1. Open Library Author Search & Works Search (millions of authors worldwide)
 *   2. Apple Books / iTunes Search API (exact ISO release dates including
 *      pre-orders, crisp 600x600 cover artwork, and synopses)
 *
 * Works smoothly for any genre ecosystem (Fantasy/Mystery/Romantasy in
 * EMBERGLASS or Sci-Fi/Speculative in Perihelion) by matching raw subjects
 * against the active app's known tags while preserving clean fluid tags for
 * newly introduced genres.
 */
import type { Author, AuthorTier, BookRecord } from "./types"
import { authorMatches, normalize, stripSeriesSuffix, toIsbn13 } from "./covers"
import { localIsoDate, slugify } from "./scoring"

export interface LiveAuthorHit {
  key: string
  name: string
  topWork?: string
  workCount: number
  subjects: string[]
}

const JUNK_TITLE_RE =
  /\b(box\s*set|boxed\s*set|omnibus|complete\s*series|collection\s*of|study\s*guide|summary\s*of|reading\s*guide|workbook|coloring\s*book|trivia|companion\s*guide|annotated\s*guide|cliff\s*notes|3-book|4-book|5-book|trilogy\s*set|bundle|2-in-1|3-in-1)\b/i

const GENERIC_SUBJECTS = new Set([
  "fiction",
  "books",
  "general",
  "literature",
  "novels",
  "english",
  "american",
  "british",
  "nyt",
  "new york times bestseller",
  "protected daisy",
  "accessible book",
  "in library",
  "lending library",
  "internet archive wishlist",
  "open library staff picks",
  "large type books",
  "audiobooks",
  "ebooks",
  "reading level",
  "juvenile fiction",
  "young adult fiction",
])

/** Strip HTML tags & decode basic entities from Apple Books descriptions. */
function cleanSynopsis(raw?: string): string | undefined {
  if (!raw) return undefined
  const text = raw
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|&#xa0;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim()
  if (text.length < 24) return undefined
  return text.length > 520 ? `${text.slice(0, 517).trimEnd()}…` : text
}

/**
 * Map raw Open Library subjects & Apple Books genres onto whichever tag keys
 * the current app defines (works for both EMBERGLASS and Perihelion), falling
 * back to clean fluid tags when an author spans outside the starter set.
 */
const TAG_KEYWORDS: [string, RegExp][] = [
  // EMBERGLASS tags
  ["dark-romantasy", /\b(romantasy|romantic\s*fantasy|fantasy\s*romance|dark\s*romance|enemies\s*to\s*lovers|fae\s*romance|vampires?\s*romance)\b/i],
  ["dragons-mythic-beasts", /\b(dragon|dragons|wyrm|griffin|mythic\s*beasts?|epic\s*fantasy|high\s*fantasy)\b/i],
  ["elemental-spellcraft", /\b(magic|wizards?|witches?|sorcer|alchem|spellcraft|necromanc|fantasy)\b/i],
  ["arcane-mystery", /\b(occult|supernatural\s*mystery|paranormal\s*mystery|urban\s*fantasy|detective.*fantasy|fantasy.*mystery)\b/i],
  ["locked-room-puzzle", /\b(locked\s*room|detective|whodunit|murder\s*mystery|private\s*investigat|sherlock|agatha)\b/i],
  ["cozy-whodunit", /\b(cozy\s*mystery|amateur\s*sleuth|village\s*mystery|mystery)\b/i],
  ["cozy-tavern-hearth", /\b(cozy\s*fantasy|tavern|coffee|bookshop|slice\s*of\s*life|comfort)\b/i],
  ["whimsical-folklore", /\b(folklore|fairy\s*tale|faerie|faeries|mythology|fable|fey)\b/i],
  ["bibliomystery", /\b(booksellers?|librarians?|libraries|manuscripts?|bookshops?|epistolary)\b/i],
  ["gaslamp-manners", /\b(steampunk|gaslamp|victorian|edwardian|regency|alternate\s*history)\b/i],
  ["historical-mystery", /\b(historical\s*mystery|historical\s*fiction|historical)\b/i],
  ["atmospheric-noir", /\b(gothic|noir|dark\s*fantasy|horror|thriller|suspense|crime|macabre)\b/i],

  // Perihelion SF/Literary tags
  ["hard-sf", /\b(hard\s*science\s*fiction|astrophysics|physics|engineering|orbital)\b/i],
  ["space-opera", /\b(space\s*opera|interstellar|galactic|starships?|space\s*warfare|space\s*exploration)\b/i],
  ["first-contact", /\b(first\s*contact|aliens?|extraterrestrial|xenobiology)\b/i],
  ["cyberpunk", /\b(cyberpunk|artificial\s*intelligence|hackers?|virtual\s*reality|transhuman)\b/i],
  ["climate-sf", /\b(climate\s*fiction|cli-fi|ecological|ecology|post-apocalyptic)\b/i],
  ["military-sf", /\b(military\s*science\s*fiction|space\s*marines?|warfare)\b/i],
  ["literary-sf", /\b(literary\s*science\s*fiction|speculative\s*fiction|dystopia|utopia|science\s*fiction|sci-fi)\b/i],
  ["biopunk", /\b(biopunk|genetics|biotechnology|plague|pandemic)\b/i],
  ["time-travel", /\b(time\s*travel|multiverse|alternate\s*universe)\b/i],
  ["weird-fiction", /\b(weird\s*fiction|new\s*weird|surreal|cosmic\s*horror)\b/i],
  ["near-future", /\b(near\s*future|techno-thriller|future\s*history)\b/i],
]

export function mapSubjectsToTags(rawSubjects: string[], knownTagKeys: string[]): string[] {
  const known = new Set(knownTagKeys)
  const joined = rawSubjects.join(" · ")
  const matched: string[] = []

  for (const [tag, re] of TAG_KEYWORDS) {
    if (known.has(tag) && re.test(joined) && !matched.includes(tag)) {
      matched.push(tag)
      if (matched.length >= 3) break
    }
  }

  // If none of the known tags matched, preserve clean fluid tags from the author's real genres
  if (matched.length === 0) {
    for (const raw of rawSubjects) {
      const clean = raw.replace(/^fiction,\s*/i, "").trim()
      const norm = clean.toLowerCase()
      if (!clean || clean.length < 3 || clean.length > 26 || GENERIC_SUBJECTS.has(norm)) continue
      if (/[0-9()]/.test(clean)) continue
      const slug = slugify(clean)
      if (slug && !matched.includes(slug)) {
        matched.push(slug)
        if (matched.length >= 2) break
      }
    }
  }

  return matched
}

/**
 * Live global author search against Open Library (millions of authors, $0, CORS *).
 */
export async function searchAuthorsLive(
  query: string,
  signal?: AbortSignal
): Promise<LiveAuthorHit[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  const url = `https://openlibrary.org/search/authors.json?q=${encodeURIComponent(trimmed)}&limit=12`
  const res = await fetch(url, { signal })
  if (!res.ok) return []

  const data = (await res.json()) as {
    docs?: {
      key?: string
      name?: string
      top_work?: string
      work_count?: number
      top_subjects?: string[]
    }[]
  }

  const deduped = new Map<string, LiveAuthorHit>()
  for (const d of data.docs ?? []) {
    const name = d.name?.trim()
    if (!name) continue
    const workCount = Number(d.work_count ?? 0)
    if (workCount <= 0 && !d.top_work) continue

    const normKey = normalize(name)
    const subjects = (d.top_subjects ?? [])
      .map((s) => s.trim())
      .filter((s) => s && !GENERIC_SUBJECTS.has(s.toLowerCase()))
      .slice(0, 6)

    const existing = deduped.get(normKey)
    if (!existing || workCount > existing.workCount) {
      deduped.set(normKey, {
        key: d.key ?? slugify(name),
        name,
        topWork: d.top_work?.trim(),
        workCount,
        subjects,
      })
    }
  }

  return [...deduped.values()]
    .sort((a, b) => {
      // Exact prefix matches first, then higher catalog work_count
      const qn = normalize(trimmed)
      const aExact = normalize(a.name).startsWith(qn) ? 1 : 0
      const bExact = normalize(b.name).startsWith(qn) ? 1 : 0
      return bExact - aExact || b.workCount - a.workCount
    })
    .slice(0, 8)
}

interface RawCandidate {
  title: string
  cleanTitle: string
  normTitle: string
  author: string
  releaseDate: string
  releaseYear: number | null
  coverUrl?: string
  synopsis?: string
  pages?: number
  isbn13?: string
  imprint?: string
  olWork?: string
  url?: string
  subjects: string[]
  source: "apple" | "openlibrary"
}

async function fetchAppleAuthorBooks(
  authorName: string,
  signal?: AbortSignal
): Promise<RawCandidate[]> {
  try {
    const url = `https://itunes.apple.com/search?media=ebook&entity=ebook&limit=20&term=${encodeURIComponent(authorName)}`
    const res = await fetch(url, { signal })
    if (!res.ok) return []
    const json = (await res.json()) as {
      results?: {
        trackName?: string
        artistName?: string
        releaseDate?: string
        genres?: string[]
        artworkUrl100?: string
        description?: string
        trackViewUrl?: string
      }[]
    }

    const out: RawCandidate[] = []
    for (const r of json.results ?? []) {
      const title = r.trackName?.trim()
      const artist = r.artistName?.trim()
      if (!title || !artist) continue
      if (!authorMatches(authorName, [artist])) continue
      if (JUNK_TITLE_RE.test(title)) continue

      const cleanTitle = stripSeriesSuffix(title)
      const isoDate = r.releaseDate && r.releaseDate.length >= 10 ? r.releaseDate.slice(0, 10) : ""
      const year = isoDate ? Number(isoDate.slice(0, 4)) : null
      const coverUrl = r.artworkUrl100
        ? r.artworkUrl100.replace(/100x100bb/i, "600x600bb")
        : undefined

      out.push({
        title: cleanTitle,
        cleanTitle,
        normTitle: normalize(cleanTitle),
        author: authorName,
        releaseDate: isoDate,
        releaseYear: Number.isFinite(year) ? year : null,
        coverUrl,
        synopsis: cleanSynopsis(r.description),
        url: r.trackViewUrl,
        subjects: (r.genres ?? []).filter((g) => g && g.toLowerCase() !== "books"),
        source: "apple",
      })
    }
    return out
  } catch {
    return []
  }
}

async function fetchOpenLibraryAuthorBooks(
  authorName: string,
  signal?: AbortSignal
): Promise<RawCandidate[]> {
  try {
    const fields =
      "key,title,author_name,first_publish_year,cover_i,isbn,subject,number_of_pages_median,publisher"
    const url = `https://openlibrary.org/search.json?author=${encodeURIComponent(authorName)}&sort=new&limit=18&fields=${fields}`
    const res = await fetch(url, { signal })
    if (!res.ok) return []
    const json = (await res.json()) as {
      docs?: {
        key?: string
        title?: string
        author_name?: string[]
        first_publish_year?: number
        cover_i?: number
        isbn?: string[]
        subject?: string[]
        number_of_pages_median?: number
        publisher?: string[]
      }[]
    }

    const out: RawCandidate[] = []
    for (const d of json.docs ?? []) {
      const title = d.title?.trim()
      if (!title) continue
      if (!authorMatches(authorName, d.author_name ?? [])) continue
      if (JUNK_TITLE_RE.test(title)) continue

      const cleanTitle = stripSeriesSuffix(title)
      const year = typeof d.first_publish_year === "number" ? d.first_publish_year : null
      const isbn13 = (d.isbn ?? []).map((x) => toIsbn13(x)).find((x): x is string => Boolean(x))
      const coverUrl = d.cover_i
        ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`
        : undefined
      const olWork = d.key?.replace(/^\/works\//, "")

      out.push({
        title: cleanTitle,
        cleanTitle,
        normTitle: normalize(cleanTitle),
        author: authorName,
        releaseDate: year ? `${year}` : "",
        releaseYear: year,
        coverUrl,
        pages: typeof d.number_of_pages_median === "number" ? d.number_of_pages_median : undefined,
        isbn13,
        imprint: d.publisher?.[0]?.trim(),
        olWork,
        url: d.key ? `https://openlibrary.org${d.key}` : undefined,
        subjects: (d.subject ?? []).slice(0, 12),
        source: "openlibrary",
      })
    }
    return out
  } catch {
    return []
  }
}

export interface FetchAuthorBooksOptions {
  knownTagKeys: string[]
  authorId?: string
  tier?: AuthorTier
  fallbackTags?: string[]
  maxBooks?: number
  todayIso?: string
  signal?: AbortSignal
}

/**
 * Fetch real recent & upcoming books for any author in the world directly from
 * Apple Books + Open Library, merging covers, dates, pages, ISBNs & synopses.
 */
export async function fetchBooksForAuthor(
  authorName: string,
  opts: FetchAuthorBooksOptions
): Promise<BookRecord[]> {
  const todayIso = opts.todayIso ?? localIsoDate()
  const maxBooks = opts.maxBooks ?? 4
  const authorId = opts.authorId ?? slugify(authorName)

  const [appleHits, olHits] = await Promise.all([
    fetchAppleAuthorBooks(authorName, opts.signal),
    fetchOpenLibraryAuthorBooks(authorName, opts.signal),
  ])

  // Merge by normalized title so we combine Apple's exact date/cover/synopsis
  // with Open Library's page count, ISBN-13, imprint, and rich subjects.
  const merged = new Map<string, RawCandidate>()
  for (const hit of [...appleHits, ...olHits]) {
    if (!hit.normTitle || hit.normTitle.length < 2) continue
    const cur = merged.get(hit.normTitle)
    if (!cur) {
      merged.set(hit.normTitle, { ...hit, subjects: [...hit.subjects] })
    } else {
      merged.set(hit.normTitle, {
        ...cur,
        // Prefer full YYYY-MM-DD release date over bare year
        releaseDate:
          hit.releaseDate.length > cur.releaseDate.length ? hit.releaseDate : cur.releaseDate,
        releaseYear: cur.releaseYear ?? hit.releaseYear,
        // Prefer Apple's sharp 600x600 cover when available
        coverUrl: cur.source === "apple" && cur.coverUrl ? cur.coverUrl : hit.coverUrl ?? cur.coverUrl,
        synopsis: cur.synopsis ?? hit.synopsis,
        pages: cur.pages ?? hit.pages,
        isbn13: cur.isbn13 ?? hit.isbn13,
        imprint: cur.imprint ?? hit.imprint,
        olWork: cur.olWork ?? hit.olWork,
        url: cur.url ?? hit.url,
        subjects: [...new Set([...cur.subjects, ...hit.subjects])],
      })
    }
  }

  const currentYear = Number(todayIso.slice(0, 4))

  // Prioritize upcoming pre-orders, then recent releases with covers & synopses
  const ranked = [...merged.values()]
    .map((c) => {
      let score = 0
      const isUpcoming = Boolean(c.releaseDate && c.releaseDate.length >= 10 && c.releaseDate >= todayIso)
      if (isUpcoming) score += 100
      if (c.releaseYear && c.releaseYear >= currentYear - 2) score += 36
      else if (c.releaseYear && c.releaseYear >= currentYear - 6) score += 20
      else if (c.releaseYear) score += Math.min(12, Math.max(0, (c.releaseYear - 1970) / 5))
      if (c.coverUrl) score += 18
      if (c.synopsis) score += 12
      if (c.releaseDate.length >= 10) score += 6
      return { c, score, isUpcoming }
    })
    .sort((a, b) => b.score - a.score || (b.c.releaseYear ?? 0) - (a.c.releaseYear ?? 0))
    .slice(0, maxBooks)

  return ranked.map(({ c, isUpcoming }) => {
    const mappedTags = mapSubjectsToTags(c.subjects, opts.knownTagKeys)
    const tags = mappedTags.length > 0 ? mappedTags : (opts.fallbackTags ?? []).slice(0, 2)
    return {
      id: `${authorId}-${slugify(c.cleanTitle)}`,
      author: authorName,
      author_id: authorId,
      title: c.cleanTitle,
      release_date: c.releaseDate,
      status: isUpcoming
        ? "Upcoming Release"
        : c.releaseYear && c.releaseYear >= currentYear - 1
          ? "Recent Release"
          : "Catalog Volume",
      tags,
      imprint: c.imprint,
      pages: c.pages,
      isbn13: c.isbn13,
      ol_work: c.olWork,
      synopsis:
        c.synopsis ??
        `Published work by ${authorName}${c.releaseYear ? ` (${c.releaseYear})` : ""}.`,
      url: c.url,
      cover_url: c.coverUrl,
      tier: opts.tier ?? "watchlist",
      source_name: c.source === "apple" ? "Apple Books · Live" : "Open Library · Live",
      last_reported: todayIso,
    }
  })
}

/**
 * Merge freshly fetched books into an existing book array without overwriting
 * user signals, ratings, reading status, or notes on books already tracked.
 */
export function mergeFetchedBooks(
  existing: BookRecord[],
  fetched: BookRecord[]
): { books: BookRecord[]; addedCount: number } {
  const seenKeys = new Set<string>()
  for (const b of existing) {
    seenKeys.add(b.id)
    seenKeys.add(`${normalize(b.author)}::${normalize(stripSeriesSuffix(b.title))}`)
  }

  const additions: BookRecord[] = []
  for (const f of fetched) {
    const key = `${normalize(f.author)}::${normalize(stripSeriesSuffix(f.title))}`
    if (seenKeys.has(f.id) || seenKeys.has(key)) continue
    seenKeys.add(f.id)
    seenKeys.add(key)
    additions.push(f)
  }

  return {
    books: [...additions, ...existing],
    addedCount: additions.length,
  }
}

/**
 * Concurrency-capped live fetch across an entire roster of authors (max 3
 * authors in parallel so public endpoints stay fast and polite).
 */
export async function fetchBooksForRoster(
  authors: Author[],
  knownTagKeys: string[],
  opts?: {
    maxPerAuthor?: number
    todayIso?: string
    onProgress?: (done: number, total: number, authorName: string) => void
  }
): Promise<BookRecord[]> {
  const active = authors.filter((a) => a.tier !== "muted")
  const total = active.length
  if (total === 0) return []

  const results: BookRecord[] = []
  let completed = 0
  let cursor = 0
  const concurrency = 3

  const worker = async () => {
    while (cursor < total) {
      const idx = cursor++
      const author = active[idx]
      try {
        const list = await fetchBooksForAuthor(author.name, {
          knownTagKeys,
          authorId: author.id,
          tier: author.tier,
          fallbackTags: author.tags,
          maxBooks: opts?.maxPerAuthor ?? 3,
          todayIso: opts?.todayIso,
        })
        results.push(...list)
      } catch {
        // Skip failed author silently so the rest of the roster completes
      }
      completed++
      opts?.onProgress?.(completed, total, author.name)
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()))
  return results
}

/**
 * Free, zero-API-key live book discovery by free-text theme/mood query (used by
 * the Alchemist's Scrying Crucible to summon fresh external reads beyond the
 * reader's current library).
 */
export async function searchBooksLiveByQuery(
  query: string,
  opts: {
    knownTagKeys: string[]
    fallbackTags?: string[]
    excludeIds?: Set<string>
    excludeNormTitles?: Set<string>
    limit?: number
    todayIso?: string
    signal?: AbortSignal
  }
): Promise<BookRecord[]> {
  const cleanQuery = query.trim()
  if (cleanQuery.length < 2) return []
  const todayIso = opts.todayIso ?? localIsoDate()
  const limit = opts.limit ?? 8
  const currentYear = Number(todayIso.slice(0, 4))

  const fetchApple = async (): Promise<RawCandidate[]> => {
    try {
      const url = `https://itunes.apple.com/search?media=ebook&entity=ebook&limit=18&term=${encodeURIComponent(cleanQuery)}`
      const res = await fetch(url, { signal: opts.signal })
      if (!res.ok) return []
      const json = (await res.json()) as {
        results?: {
          trackName?: string
          artistName?: string
          releaseDate?: string
          genres?: string[]
          artworkUrl100?: string
          description?: string
          trackViewUrl?: string
        }[]
      }
      const out: RawCandidate[] = []
      for (const r of json.results ?? []) {
        const title = r.trackName?.trim()
        const artist = r.artistName?.trim()
        if (!title || !artist) continue
        if (JUNK_TITLE_RE.test(title)) continue
        const cleanTitle = stripSeriesSuffix(title)
        const isoDate = r.releaseDate && r.releaseDate.length >= 10 ? r.releaseDate.slice(0, 10) : ""
        const year = isoDate ? Number(isoDate.slice(0, 4)) : null
        const coverUrl = r.artworkUrl100
          ? r.artworkUrl100.replace(/100x100bb/i, "600x600bb")
          : undefined
        out.push({
          title: cleanTitle,
          cleanTitle,
          normTitle: normalize(cleanTitle),
          author: artist,
          releaseDate: isoDate,
          releaseYear: Number.isFinite(year) ? year : null,
          coverUrl,
          synopsis: cleanSynopsis(r.description),
          url: r.trackViewUrl,
          subjects: (r.genres ?? []).filter((g) => g && g.toLowerCase() !== "books"),
          source: "apple",
        })
      }
      return out
    } catch {
      return []
    }
  }

  const fetchOl = async (): Promise<RawCandidate[]> => {
    try {
      const fields =
        "key,title,author_name,first_publish_year,cover_i,isbn,subject,number_of_pages_median,publisher"
      const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(cleanQuery)}&limit=14&fields=${fields}`
      const res = await fetch(url, { signal: opts.signal })
      if (!res.ok) return []
      const json = (await res.json()) as {
        docs?: {
          key?: string
          title?: string
          author_name?: string[]
          first_publish_year?: number
          cover_i?: number
          isbn?: string[]
          subject?: string[]
          number_of_pages_median?: number
          publisher?: string[]
        }[]
      }
      const out: RawCandidate[] = []
      for (const d of json.docs ?? []) {
        const title = d.title?.trim()
        const author = d.author_name?.[0]?.trim()
        if (!title || !author) continue
        if (JUNK_TITLE_RE.test(title)) continue
        const cleanTitle = stripSeriesSuffix(title)
        const year = typeof d.first_publish_year === "number" ? d.first_publish_year : null
        const isbn13 = (d.isbn ?? []).map((x) => toIsbn13(x)).find((x): x is string => Boolean(x))
        const coverUrl = d.cover_i
          ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`
          : undefined
        out.push({
          title: cleanTitle,
          cleanTitle,
          normTitle: normalize(cleanTitle),
          author,
          releaseDate: year ? `${year}` : "",
          releaseYear: year,
          coverUrl,
          pages: typeof d.number_of_pages_median === "number" ? d.number_of_pages_median : undefined,
          isbn13,
          imprint: d.publisher?.[0]?.trim(),
          olWork: d.key?.replace(/^\/works\//, ""),
          url: d.key ? `https://openlibrary.org${d.key}` : undefined,
          subjects: (d.subject ?? []).slice(0, 10),
          source: "openlibrary",
        })
      }
      return out
    } catch {
      return []
    }
  }

  const [appleHits, olHits] = await Promise.all([fetchApple(), fetchOl()])
  const merged = new Map<string, RawCandidate>()
  for (const hit of [...appleHits, ...olHits]) {
    if (!hit.normTitle || hit.normTitle.length < 2) continue
    if (opts.excludeNormTitles?.has(hit.normTitle)) continue
    const key = `${normalize(hit.author)}::${hit.normTitle}`
    const cur = merged.get(key)
    if (!cur) {
      merged.set(key, { ...hit, subjects: [...hit.subjects] })
    } else {
      merged.set(key, {
        ...cur,
        releaseDate:
          hit.releaseDate.length > cur.releaseDate.length ? hit.releaseDate : cur.releaseDate,
        releaseYear: cur.releaseYear ?? hit.releaseYear,
        coverUrl: cur.source === "apple" && cur.coverUrl ? cur.coverUrl : hit.coverUrl ?? cur.coverUrl,
        synopsis: cur.synopsis ?? hit.synopsis,
        pages: cur.pages ?? hit.pages,
        isbn13: cur.isbn13 ?? hit.isbn13,
        imprint: cur.imprint ?? hit.imprint,
        olWork: cur.olWork ?? hit.olWork,
        url: cur.url ?? hit.url,
        subjects: [...new Set([...cur.subjects, ...hit.subjects])],
      })
    }
  }

  const ranked = [...merged.values()]
    .map((c) => {
      let score = 0
      if (c.coverUrl) score += 26
      if (c.synopsis) score += 18
      if (c.releaseYear && c.releaseYear >= currentYear - 4) score += 16
      else if (c.releaseYear && c.releaseYear >= 2015) score += 8
      if (c.source === "apple") score += 6
      return { c, score }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  const out: BookRecord[] = []
  for (const { c } of ranked) {
    const authorId = slugify(c.author)
    const id = `${authorId}-${slugify(c.cleanTitle)}`
    if (opts.excludeIds?.has(id)) continue
    const mappedTags = mapSubjectsToTags(c.subjects, opts.knownTagKeys)
    const tags = mappedTags.length > 0 ? mappedTags : (opts.fallbackTags ?? []).slice(0, 2)
    const isUpcoming = Boolean(c.releaseDate && c.releaseDate.length >= 10 && c.releaseDate >= todayIso)
    out.push({
      id,
      author: c.author,
      author_id: authorId,
      title: c.cleanTitle,
      release_date: c.releaseDate,
      status: isUpcoming
        ? "Upcoming Release"
        : c.releaseYear && c.releaseYear >= currentYear - 1
          ? "Recent Release"
          : "Discovered Online",
      tags,
      imprint: c.imprint,
      pages: c.pages,
      isbn13: c.isbn13,
      ol_work: c.olWork,
      synopsis:
        c.synopsis ??
        `Discovered via live search for "${cleanQuery}" by ${c.author}${c.releaseYear ? ` (${c.releaseYear})` : ""}.`,
      url: c.url,
      cover_url: c.coverUrl,
      tier: "watchlist",
      source_name: c.source === "apple" ? "Apple Books · Live" : "Open Library · Live",
      last_reported: todayIso,
    })
  }
  return out
}
