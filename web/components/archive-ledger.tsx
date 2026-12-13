"use client"

import * as React from "react"
import {
  ArrowRightIcon,
  AwardIcon,
  BookmarkCheckIcon,
  BookmarkPlusIcon,
  DownloadIcon,
  FeatherIcon,
  FolderOpenIcon,
  GlobeIcon,
  HardDriveIcon,
  Link2OffIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldIcon,
  SparklesIcon,
  StampIcon,
  UploadIcon,
  UsersIcon,
} from "lucide-react"
import type { Author, AuthorTier, ReadingStatus, ScoredBook, TasteData } from "@/lib/types"
import type { FollowState } from "@/lib/follows"
import { AWARD_CATALOG, awardInfo, honorStageLabel, sortHonors } from "@/lib/honors"
import { EX_LIBRIS_CRESTS } from "@/lib/assets"
import { formatPrediction } from "@/lib/scoring"
import { type LiveAuthorHit, mapSubjectsToTags, searchAuthorsLive } from "@/lib/live-catalog"
import { GuildCoin } from "./guild-coin"

export interface ArchiveLedgerProps {
  books: ScoredBook[]
  authors: Author[]
  taste: TasteData
  follows: FollowState
  marginalia: Record<string, string>
  fetchingStatus: string | null
  linkedFileName: string | null
  linkedFileNeedsReconnect: boolean
  supportsDiskMemory: boolean
  onOpenBook: (book: ScoredBook) => void
  onChangeStatus: (bookId: string, next: ReadingStatus | undefined) => void
  onToggleSeal: (bookId: string) => void
  onToggleFollowAuthor: (authorId: string) => void
  onAddAuthor: (name: string, tier: AuthorTier, tags?: string[]) => void
  onRefreshCatalog: () => void
  onOpenInitiation: () => void
  onResetShowcase: () => void
  onLinkNewMemoryFile: () => void
  onOpenMemoryFile: () => void
  onReconnectMemoryFile: () => void
  onUnlinkMemoryFile: () => void
  onMergeUpstreamCatalog: () => void
  onImportArchive: (file: File) => void
  onExportArchive: () => void
}

type LedgerTab = "queue" | "honors" | "authors" | "exlibris"
type QueueFilter = "active" | "sealed" | "reading" | "want" | "read" | "dnf"

export function ArchiveLedger({
  books,
  authors,
  taste,
  follows,
  marginalia,
  fetchingStatus,
  linkedFileName,
  linkedFileNeedsReconnect,
  supportsDiskMemory,
  onOpenBook,
  onChangeStatus,
  onToggleSeal,
  onToggleFollowAuthor,
  onAddAuthor,
  onRefreshCatalog,
  onOpenInitiation,
  onResetShowcase,
  onLinkNewMemoryFile,
  onOpenMemoryFile,
  onReconnectMemoryFile,
  onUnlinkMemoryFile,
  onMergeUpstreamCatalog,
  onImportArchive,
  onExportArchive,
}: ArchiveLedgerProps) {
  const [tab, setTab] = React.useState<LedgerTab>("authors")
  const [queueFilter, setQueueFilter] = React.useState<QueueFilter>("active")
  const [authorQuery, setAuthorQuery] = React.useState("")
  const [authorTier, setAuthorTier] = React.useState<AuthorTier>("core")
  const [liveHits, setLiveHits] = React.useState<LiveAuthorHit[]>([])
  const [searching, setSearching] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const trimmedAuthorQuery = authorQuery.trim()
  React.useEffect(() => {
    if (tab !== "authors" || trimmedAuthorQuery.length < 2) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      searchAuthorsLive(trimmedAuthorQuery, controller.signal)
        .then((hits) => {
          if (!controller.signal.aborted) {
            setLiveHits(hits)
            setSearching(false)
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setSearching(false)
        })
    }, 240)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [trimmedAuthorQuery, tab])

  const shownLiveHits = tab === "authors" && trimmedAuthorQuery.length >= 2 ? liveHits : []
  const showSpinner = tab === "authors" && trimmedAuthorQuery.length >= 2 && searching

  const knownTagKeys = React.useMemo(() => Object.keys(taste.tag_weights ?? {}), [taste.tag_weights])

  const queueBooks = React.useMemo(() => {
    return books.filter((b) => {
      if (b.user_signal === "dismissed") return false
      switch (queueFilter) {
        case "sealed":
          return b.user_signal === "liked"
        case "reading":
          return b.reading_status === "reading"
        case "want":
          return b.reading_status === "want"
        case "read":
          return b.reading_status === "read"
        case "dnf":
          return b.reading_status === "dnf"
        case "active":
          return b.user_signal === "liked" || Boolean(b.reading_status)
      }
    })
  }, [books, queueFilter])

  const honoredEntries = React.useMemo(() => {
    const rows: { book: ScoredBook; honors: ReturnType<typeof sortHonors> }[] = []
    for (const b of books) {
      const sorted = sortHonors(b.honors)
      if (sorted.length > 0) rows.push({ book: b, honors: sorted })
    }
    return rows.sort((a, b) => (b.honors[0]?.year ?? 0) - (a.honors[0]?.year ?? 0))
  }, [books])

  // Ex Libris milestones derived organically from the reader's archive activity
  const stats = React.useMemo(() => {
    const sealed = books.filter((b) => b.user_signal === "liked").length
    const rated = books.filter((b) => (b.rating ?? 0) > 0).length
    const read = books.filter((b) => b.reading_status === "read").length
    const duels = (taste.feedback_history ?? []).filter((f) => f.action === "matchup").length
    const notes = Object.values(marginalia).filter((v) => v.trim().length > 0).length
    const followedAuthors = Object.keys(follows.authors).length
    return { sealed, rated, read, duels, notes, followedAuthors }
  }, [books, taste.feedback_history, marginalia, follows.authors])

  const crestUnlocks: { id: string; unlocked: boolean; criteria: string }[] = [
    { id: "patch-1", unlocked: stats.sealed >= 1, criteria: "Save your first book to your reading list" },
    { id: "patch-2", unlocked: stats.rated >= 1, criteria: "Rate any book 1–5 stars" },
    { id: "patch-3", unlocked: stats.duels >= 1, criteria: "Complete a pick in the Taste Quiz" },
    { id: "patch-4", unlocked: stats.notes >= 1, criteria: "Write personal reading notes on a book" },
    { id: "patch-5", unlocked: stats.followedAuthors >= 3, criteria: "Follow at least 3 authors" },
    { id: "patch-6", unlocked: stats.read >= 2, criteria: "Mark 2 books as Read" },
  ]

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-8 px-5 pt-2 pb-24 sm:px-9 lg:px-12">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-[#b69872]/20 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="font-mono text-[10px] tracking-[0.22em] text-[#cfa15a] uppercase">
            Authors, Reading List &amp; Local Backup
          </p>
          <h1 className="font-display mt-1 text-4xl font-semibold text-[#f3e9d6]">
            Authors &amp; Library Settings
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#a69b89]">
            Add any author worldwide, check for new releases, manage your reading list, and link a local auto-saving
            memory file on your device.
          </p>
        </div>

        {/* Plain-English Sub-Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "authors", label: `Authors (${authors.length})`, icon: UsersIcon },
              { id: "queue", label: "Reading List", icon: StampIcon },
              { id: "exlibris", label: "Local Backup & Badges", icon: ShieldIcon },
              { id: "honors", label: "Awards", icon: AwardIcon },
            ] as const
          ).map((t) => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  active
                    ? "border-[#d8863c]/75 bg-[#251812] text-[#f5ebd8]"
                    : "border-[#b69872]/22 bg-[#100e0f] text-[#9b907f] hover:border-[#cfa15a]/45 hover:text-[#ece3d2]"
                }`}
              >
                <Icon className="size-3.5" />
                <span>{t.label}</span>
              </button>
            )
          })}
        </div>
      </header>

      {/* ============================================================
          TAB 1: READING QUEUE & WAX-SEALED VOLUMES
          ============================================================ */}
      {tab === "queue" && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "active", label: "All Active" },
                { id: "sealed", label: "Saved to Read" },
                { id: "reading", label: "Reading" },
                { id: "want", label: "Want" },
                { id: "read", label: "Finished" },
                { id: "dnf", label: "DNF" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setQueueFilter(f.id)}
                className={`cursor-pointer rounded border px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                  queueFilter === f.id
                    ? "border-[#cfa15a]/70 bg-[#231912] text-[#f4e6ce]"
                    : "border-[#b69872]/18 text-[#8f8575] hover:text-[#ece3d2]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {queueBooks.length === 0 ? (
            <div className="rounded-lg border border-[#b69872]/20 bg-[#100e0f]/90 px-8 py-16 text-center">
              <FeatherIcon className="mx-auto size-7 text-[#9c7a4c]" />
              <p className="font-display mt-3 text-2xl text-[#f3e8d6]">No entries logged under this filter yet</p>
              <p className="mt-1 text-sm text-[#9b907f]">
                Stamp a Crimson Wax Seal or flip any volume&apos;s reading coin from the Bookshop Shelves to populate
                your ledger.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#b69872]/15 rounded-lg border border-[#b69872]/22 bg-[#0e0c0d]/95">
              {queueBooks.map((book) => {
                const sealed = book.user_signal === "liked"
                const note = marginalia[book.id] ?? book.user_note
                return (
                  <div
                    key={book.id}
                    className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBook(book)}
                      className="group flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left"
                    >
                      <div className="h-16 w-11 shrink-0 overflow-hidden rounded-xs border border-[#b69872]/25 bg-black">
                        {book.cover_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={book.cover_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-mono text-[8px] text-[#cfa15a]">
                            TBA
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h3 className="font-display truncate text-xl font-semibold text-[#f3e8d6] group-hover:text-[#e8be7d]">
                            {book.title}
                          </h3>
                          <span className="font-mono text-[10px] text-[#cfa15a]">
                            {formatPrediction(book.prediction)}
                          </span>
                          {book.rating ? (
                            <span className="font-mono text-[10px] text-[#f0c784]">· Rated {book.rating}★</span>
                          ) : null}
                        </div>
                        <p className="text-xs text-[#a59a88]">
                          {book.author}
                          {book.release_date ? ` · ${book.release_date}` : ""}
                        </p>
                        {note && (
                          <p className="mt-1 line-clamp-1 text-xs italic text-[#b9a4bc]">&ldquo;{note}&rdquo;</p>
                        )}
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleSeal(book.id)}
                        title={sealed ? "Remove Wax Seal" : "Stamp Crimson Wax Seal"}
                        className={`flex size-8 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                          sealed
                            ? "border-[#e28c88]/70 bg-[#8c1d28] text-[#fae6dc]"
                            : "border-[#b69872]/25 text-[#8f8575] hover:border-[#b83240] hover:text-[#f3e8d6]"
                        }`}
                      >
                        <StampIcon className="size-3.5" />
                      </button>

                      <GuildCoin
                        compact
                        status={book.reading_status}
                        onChangeStatus={(next) => onChangeStatus(book.id, next)}
                      />

                      <button
                        type="button"
                        onClick={() => onOpenBook(book)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#b69872]/22 px-2.5 py-1 font-mono text-[10px] text-[#c7bba6] hover:border-[#cfa15a] hover:text-[#f3e8d6]"
                      >
                        <span>Spread</span>
                        <ArrowRightIcon className="size-3" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* ============================================================
          TAB 2: LITERARY HONORS WATCH
          ============================================================ */}
      {tab === "honors" && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {honoredEntries.map(({ book, honors }) => (
              <button
                key={book.id}
                type="button"
                onClick={() => onOpenBook(book)}
                className="group flex cursor-pointer items-start gap-4 rounded-lg border border-[#b69872]/22 bg-[#0e0c0d]/95 p-4 text-left transition-colors hover:border-[#cfa15a]/55"
              >
                <div className="h-20 w-14 shrink-0 overflow-hidden rounded-xs border border-[#b69872]/25 bg-black">
                  {book.cover_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={book.cover_url} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-xl font-semibold text-[#f3e8d6] group-hover:text-[#e8be7d]">
                    {book.title}
                  </h3>
                  <p className="text-xs text-[#a59a88]">{book.author}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {honors.map((h, i) => (
                      <span
                        key={`${h.award}-${i}`}
                        className="inline-flex items-center gap-1 rounded border border-[#cfa15a]/35 bg-[#201710] px-2 py-0.5 font-mono text-[9.5px] text-[#ebd09c]"
                      >
                        <AwardIcon className="size-3" />
                        {awardInfo(h.award).label} {h.year ?? ""} · {honorStageLabel(h)}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-[#b69872]/18 bg-[#0c0a0b] p-5">
            <p className="font-mono text-[10px] tracking-[0.18em] text-[#cfa15a] uppercase">
              Tracked Fantasy &amp; Mystery Prizes ({AWARD_CATALOG.length})
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {AWARD_CATALOG.map((a) => (
                <span
                  key={a.key}
                  className="rounded border border-[#b69872]/20 bg-[#131011] px-2.5 py-1 font-mono text-[10px] text-[#c7bba6]"
                >
                  {a.label}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ============================================================
          TAB 3: 20-AUTHOR ROSTER & INITIATION
          ============================================================ */}
      {tab === "authors" && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#b69872]/25 bg-[#120f10] p-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f3e8d6]">
                Global Author Roster &amp; Live Fetch
              </h2>
              <p className="text-xs text-[#9b907f]">
                Add any author in the world to immediately pull their covers and releases, or refresh your entire roster.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(fetchingStatus)}
                onClick={onRefreshCatalog}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/55 bg-[#221912] px-3.5 py-2 font-mono text-[10px] font-semibold tracking-wider text-[#f3e8d6] uppercase hover:border-[#d8863c] disabled:opacity-55"
              >
                <RefreshCwIcon className={`size-3.5 ${fetchingStatus ? "animate-spin" : ""}`} />
                {fetchingStatus ? "Fetching..." : "Refresh Releases (Live)"}
              </button>
              <button
                type="button"
                onClick={onOpenInitiation}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d8863c]/70 bg-[#2a1a11] px-3.5 py-2 font-mono text-[10px] font-semibold tracking-wider text-[#f5ebd8] uppercase hover:bg-[#382316]"
              >
                <SparklesIcon className="size-3.5" />
                20-Author Wizard
              </button>
              <button
                type="button"
                onClick={onResetShowcase}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b69872]/28 bg-[#171314] px-3 py-2 font-mono text-[10px] tracking-wider text-[#cfc3b0] uppercase hover:border-[#cfa15a] hover:text-white"
              >
                <RotateCcwIcon className="size-3.5" />
                Load Showcase
              </button>
            </div>
          </div>

          {/* Live Global Author Search & Instant Fetch Bar */}
          <div className="rounded-lg border border-[#b69872]/22 bg-[#0e0c0d] p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const clean = authorQuery.trim()
                if (!clean) return
                onAddAuthor(clean, authorTier)
                setAuthorQuery("")
                setLiveHits([])
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#9c7a4c]" />
                <input
                  type="text"
                  value={authorQuery}
                  onChange={(e) => setAuthorQuery(e.target.value)}
                  placeholder="Search any author worldwide to add & fetch their books live..."
                  className="h-9 w-full rounded border border-[#b69872]/28 bg-[#090809] pr-9 pl-9 text-sm text-[#f3e8d6] outline-none placeholder:text-[#756c60] focus:border-[#d8863c]"
                />
                {showSpinner && (
                  <Loader2Icon className="absolute top-1/2 right-3 size-3.5 -translate-y-1/2 animate-spin text-[#cfa15a]" />
                )}
              </div>
              <select
                value={authorTier}
                onChange={(e) => setAuthorTier(e.target.value as AuthorTier)}
                aria-label="Author Tier"
                className="h-9 rounded border border-[#b69872]/28 bg-[#141112] px-2.5 font-mono text-[10.5px] text-[#e5dac6] uppercase"
              >
                <option value="core">Core</option>
                <option value="watchlist">Watchlist</option>
              </select>
              <button
                type="submit"
                disabled={!authorQuery.trim()}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded border border-[#b83240]/70 bg-[#5c141c] px-3.5 font-mono text-[10px] font-semibold tracking-wider text-[#f8eae4] uppercase hover:bg-[#751a24] disabled:opacity-40"
              >
                <PlusIcon className="size-3.5" />
                Add &amp; Fetch
              </button>
            </form>

            {shownLiveHits.length > 0 && (
              <div className="mt-2 max-h-56 overflow-y-auto rounded border border-[#cfa15a]/30 bg-[#0b0a0b] p-1.5">
                <div className="flex items-center gap-1.5 px-2 py-1 font-mono text-[9px] tracking-[0.16em] text-[#cfa15a] uppercase">
                  <GlobeIcon className="size-3" />
                  <span>Select to add &amp; fetch books live</span>
                </div>
                {shownLiveHits.map((hit) => (
                  <button
                    key={hit.key}
                    type="button"
                    onClick={() => {
                      const tags = mapSubjectsToTags(hit.subjects, knownTagKeys)
                      onAddAuthor(hit.name, authorTier, tags)
                      setAuthorQuery("")
                      setLiveHits([])
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded px-2.5 py-2 text-left transition-colors hover:bg-[#1b1516]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#f3e8d6]">{hit.name}</div>
                      <div className="truncate font-mono text-[10px] text-[#9b907f]">
                        {hit.topWork ? `Known for: ${hit.topWork}` : "Published author"}
                        {hit.workCount > 0 ? ` · ${hit.workCount} works` : ""}
                      </div>
                    </div>
                    <PlusIcon className="size-3.5 shrink-0 text-[#cfa15a]" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {authors.map((a) => {
              const followed = Boolean(follows.authors[a.id])
              return (
                <div
                  key={a.id}
                  className="flex flex-col justify-between gap-3 rounded border border-[#b69872]/20 bg-[#0e0c0d] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-xl font-semibold text-[#f3e8d6]">{a.name}</h3>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[9px] uppercase ${
                          a.tier === "core"
                            ? "border-[#8c1d28]/70 bg-[#271014] text-[#f0ced2]"
                            : "border-[#b69872]/25 text-[#a69b89]"
                        }`}
                      >
                        {a.tier}
                      </span>
                    </div>
                    {a.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {a.tags.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className="rounded bg-[#171415] px-2 py-0.5 font-mono text-[9.5px] text-[#9f9584]"
                          >
                            {taste.tag_weights?.[t]?.label ?? t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleFollowAuthor(a.id)}
                    className={`inline-flex w-fit cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[9.5px] tracking-wider uppercase transition-colors ${
                      followed
                        ? "border-[#cfa15a]/65 bg-[#251a12] text-[#f0c784]"
                        : "border-[#b69872]/22 text-[#9a8f7e] hover:text-[#ece3d2]"
                    }`}
                  >
                    {followed ? <BookmarkCheckIcon className="size-3" /> : <BookmarkPlusIcon className="size-3" />}
                    {followed ? "Following" : "Follow"}
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* ============================================================
          TAB 4: EX LIBRIS CRESTS & LOCAL BACKUP
          ============================================================ */}
      {tab === "exlibris" && (
        <section className="space-y-8">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f3e8d6]">Ex Libris Wax Crests</h2>
            <p className="mt-1 text-xs text-[#9b907f]">
              Forged dark-wax crests earned naturally as you curate your archive.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {EX_LIBRIS_CRESTS.map((crest) => {
                const status = crestUnlocks.find((u) => u.id === crest.id)
                const unlocked = Boolean(status?.unlocked)
                return (
                  <div
                    key={crest.id}
                    className={`flex items-center gap-4 rounded-lg border p-4 transition-opacity ${
                      unlocked
                        ? "border-[#cfa15a]/45 bg-[#141010]"
                        : "border-[#b69872]/15 bg-[#0c0a0b] opacity-55"
                    }`}
                  >
                    <div className="neuro-socket size-16 shrink-0 overflow-hidden rounded-full border border-[#cfa15a]/30 p-0.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={crest.src}
                        alt={crest.label}
                        className={`h-full w-full rounded-full object-contain ${unlocked ? "" : "grayscale"}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono text-[9px] tracking-[0.16em] text-[#cfa15a] uppercase">
                        {unlocked ? "Earned Seal" : "Unclaimed"}
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[#f3e8d6]">{crest.label}</h3>
                      <p className="mt-0.5 text-xs text-[#9b907f]">{status?.criteria}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="space-y-4 rounded-lg border border-[#b69872]/25 bg-[#100e0f] p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#f3e8d6]">
                  Local Memory File &amp; Safe Updates
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#9b907f]">
                  Your ratings, wax seals, reading coins, 20 authors, and marginalia stay privately in your browser—and
                  you can link a real <code className="font-mono text-[#cfa15a]">.json</code> memory file on your
                  computer (or iCloud / Dropbox / OneDrive) for automatic disk saves that survive browser clears and app
                  updates.
                </p>
              </div>
              {linkedFileName && (
                <span className="inline-flex items-center gap-1.5 rounded border border-[#cfa15a]/45 bg-[#201710] px-2.5 py-1 font-mono text-[10px] text-[#f0c784]">
                  <HardDriveIcon className="size-3" />
                  <span>{linkedFileName}</span>
                </span>
              )}
            </div>

            {supportsDiskMemory && (
              <div className="flex flex-wrap items-center gap-2.5 rounded border border-[#b69872]/18 bg-[#0b0a0b] p-3.5">
                {linkedFileName ? (
                  <>
                    {linkedFileNeedsReconnect ? (
                      <button
                        type="button"
                        onClick={onReconnectMemoryFile}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d8863c]/75 bg-[#2a1a11] px-3.5 py-2 font-mono text-[10px] font-semibold tracking-wider text-[#f5ebd8] uppercase hover:bg-[#382316]"
                      >
                        <HardDriveIcon className="size-3.5" />
                        Resume Auto-Save ({linkedFileName})
                      </button>
                    ) : (
                      <span className="font-mono text-[10.5px] text-[#8dc79b]">
                        ● Auto-saving live to {linkedFileName}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={onOpenMemoryFile}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b69872]/28 bg-[#151213] px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#cfc3b0] uppercase hover:border-[#cfa15a] hover:text-white"
                    >
                      <FolderOpenIcon className="size-3.5" />
                      Switch File
                    </button>
                    <button
                      type="button"
                      onClick={onUnlinkMemoryFile}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#8c1d28]/50 px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#d99ca2] uppercase hover:bg-[#2a1216]"
                    >
                      <Link2OffIcon className="size-3.5" />
                      Unlink
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onLinkNewMemoryFile}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#d8863c]/70 bg-[#2a1a11] px-3.5 py-2 font-mono text-[10px] font-semibold tracking-wider text-[#f5ebd8] uppercase hover:bg-[#382316]"
                    >
                      <HardDriveIcon className="size-3.5" />
                      Link Local Memory File (Auto-Save)
                    </button>
                    <button
                      type="button"
                      onClick={onOpenMemoryFile}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b69872]/28 bg-[#151213] px-3.5 py-2 font-mono text-[10px] tracking-wider text-[#cfc3b0] uppercase hover:border-[#cfa15a] hover:text-white"
                    >
                      <FolderOpenIcon className="size-3.5" />
                      Open Existing Memory File
                    </button>
                  </>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={onMergeUpstreamCatalog}
                className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#cfa15a]/45 bg-[#1b1511] px-3.5 py-2 font-mono text-[10px] tracking-wider text-[#ebd09c] uppercase hover:border-[#d8863c]"
              >
                <RefreshCwIcon className="size-3.5" />
                Merge Upstream Catalog Updates (Keeps Memory)
              </button>
              <button
                type="button"
                onClick={onExportArchive}
                className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#b69872]/28 bg-[#151213] px-3.5 py-2 font-mono text-[10px] tracking-wider text-[#cfc3b0] uppercase hover:border-[#cfa15a] hover:text-white"
              >
                <DownloadIcon className="size-3.5" />
                Download Memory File (.json)
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#b69872]/28 bg-[#151213] px-3.5 py-2 font-mono text-[10px] tracking-wider text-[#cfc3b0] uppercase hover:border-[#cfa15a] hover:text-white"
              >
                <UploadIcon className="size-3.5" />
                Load Memory File (.json)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onImportArchive(f)
                  e.target.value = ""
                }}
              />
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
