"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  ArrowRightIcon,
  AwardIcon,
  BookmarkCheckIcon,
  BookmarkPlusIcon,
  CheckIcon,
  ChevronDownIcon,
  CloudIcon,
  CloudOffIcon,
  CompassIcon,
  CopyIcon,
  CrownIcon,
  DownloadIcon,
  FeatherIcon,
  FolderOpenIcon,
  GlobeIcon,
  HardDriveIcon,
  KeyRoundIcon,
  Link2Icon,
  Link2OffIcon,
  Loader2Icon,
  LockIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldIcon,
  SparklesIcon,
  StampIcon,
  Trash2Icon,
  TrophyIcon,
  UploadIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"
import type { Author, AuthorTier, ReadingStatus, ScoredBook, TasteData } from "@/lib/types"
import {
  AUTHOR_GOAL_MIN,
  type AuthorExpansionSuggestion,
  bookEngagementPrompt,
  computeAuthorEngagement,
} from "@/lib/expansion"
import { type FollowState, sameAuthor } from "@/lib/follows"
import { AWARD_CATALOG, awardInfo, honorStageLabel, sortHonors } from "@/lib/honors"
import { EX_LIBRIS_CRESTS } from "@/lib/assets"
import { formatPrediction } from "@/lib/scoring"
import {
  DEFAULT_EDITION_LANGUAGE,
  EDITION_LANGUAGES,
  type EditionLanguage,
  type LiveAuthorHit,
  mapSubjectsToTags,
  searchAuthorsLive,
} from "@/lib/live-catalog"
import { type CloudSyncState, buildMagicSyncLink, isValidSyncKey } from "@/lib/cloud-sync"
import type { ProgressionSummary } from "@/lib/progression"
import { GuildCoin } from "./guild-coin"

export interface AddAuthorMeta {
  key?: string
  notable_works?: string[]
  aliases?: string[]
}

export interface ArchiveLedgerProps {
  books: ScoredBook[]
  authors: Author[]
  taste: TasteData
  follows: FollowState
  marginalia: Record<string, string>
  progression?: ProgressionSummary
  onOpenStandingDrawer?: () => void
  fetchingStatus: string | null
  preferredLanguage?: EditionLanguage
  cloudSyncKey?: string
  cloudSyncStatus?: CloudSyncState
  cloudSyncVersion?: number
  cloudSyncLastAt?: string | null
  cloudSyncError?: string | null
  onSyncCloudNow?: () => void
  onLinkCloudKey?: (rawKey: string) => Promise<boolean>
  steeringEnabled?: boolean
  onToggleSteering?: (enabled: boolean) => void
  lastScanAt?: string | null
  linkedFileName: string | null
  linkedFileNeedsReconnect: boolean
  supportsDiskMemory: boolean
  expansionSuggestions?: AuthorExpansionSuggestion[]
  liveExpansionHits?: (LiveAuthorHit & { matchedTag: string })[]
  scoutingExpansion?: boolean
  onOpenBook: (book: ScoredBook) => void
  onChangeStatus: (bookId: string, next: ReadingStatus | undefined) => void
  onToggleSeal: (bookId: string) => void
  onToggleFollowAuthor: (authorId: string) => void
  onAddAuthor: (name: string, tier: AuthorTier, tags?: string[], meta?: AddAuthorMeta) => void
  onMoveAuthor?: (authorId: string, tier: AuthorTier) => void
  onRemoveAuthor?: (authorId: string) => void
  onDismissSuggestion?: (authorId: string) => void
  onScoutLiveExpansion?: () => void
  onChangePreferredLanguage?: (lang: EditionLanguage) => void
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
  onExportPersonalIcs?: () => void
  importingCrossover?: boolean
  onImportCompanionAuthors?: () => void
  profiles?: { id: string; name: string; createdAt: string }[]
  activeProfileId?: string
  onSwitchProfile?: (profileId: string) => void
  onCreateProfile?: (name: string, mode: "starter" | "blank") => void
  onDeleteProfile?: (profileId: string) => void
}

type LedgerTab = "queue" | "honors" | "authors" | "exlibris"
type QueueFilter = "active" | "sealed" | "reading" | "want" | "read" | "dnf"

export function ArchiveLedger({
  books,
  authors,
  taste,
  follows,
  marginalia,
  progression,
  onOpenStandingDrawer,
  fetchingStatus,
  preferredLanguage = DEFAULT_EDITION_LANGUAGE,
  cloudSyncKey = "",
  cloudSyncStatus = "idle",
  cloudSyncVersion = 0,
  cloudSyncLastAt = null,
  cloudSyncError = null,
  onSyncCloudNow,
  onLinkCloudKey,
  steeringEnabled = true,
  onToggleSteering,
  lastScanAt = null,
  linkedFileName,
  linkedFileNeedsReconnect,
  supportsDiskMemory,
  expansionSuggestions = [],
  liveExpansionHits = [],
  scoutingExpansion = false,
  onOpenBook,
  onChangeStatus,
  onToggleSeal,
  onToggleFollowAuthor,
  onAddAuthor,
  onMoveAuthor,
  onRemoveAuthor,
  onDismissSuggestion,
  onScoutLiveExpansion,
  onChangePreferredLanguage,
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
  onExportPersonalIcs,
  importingCrossover = false,
  onImportCompanionAuthors,
  profiles = [],
  activeProfileId = "default",
  onSwitchProfile,
  onCreateProfile,
  onDeleteProfile,
}: ArchiveLedgerProps) {
  const [tab, setTab] = React.useState<LedgerTab>("authors")
  const [tierFilter, setTierFilter] = React.useState<"all" | "engaged" | AuthorTier>("all")
  const [queueFilter, setQueueFilter] = React.useState<QueueFilter>("active")
  const [authorQuery, setAuthorQuery] = React.useState("")
  const [authorTier, setAuthorTier] = React.useState<AuthorTier>("core")
  const [liveHits, setLiveHits] = React.useState<LiveAuthorHit[]>([])
  const [searchedQuery, setSearchedQuery] = React.useState("")
  const [searching, setSearching] = React.useState(false)
  const [searchError, setSearchError] = React.useState<string | null>(null)
  const [retryNonce, setRetryNonce] = React.useState(0)
  const [activeHitIdx, setActiveHitIdx] = React.useState(0)
  const [copiedCloud, setCopiedCloud] = React.useState<"key" | "link" | null>(null)
  const [cloudKeyInput, setCloudKeyInput] = React.useState("")
  const [linkingCloud, setLinkingCloud] = React.useState(false)
  const [cloudInputErr, setCloudInputErr] = React.useState<string | null>(null)
  const [newProfileName, setNewProfileName] = React.useState("")
  const [newProfileMode, setNewProfileMode] = React.useState<"starter" | "blank">("starter")
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const copyCloudValue = (text: string, which: "key" | "link") => {
    if (!text) return
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedCloud(which)
      window.setTimeout(() => setCopiedCloud((cur) => (cur === which ? null : cur)), 1800)
    })
  }

  const handleLinkCloudSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!onLinkCloudKey) return
    if (!isValidSyncKey(cloudKeyInput)) {
      setCloudInputErr("Paste a valid Sync Key or Magic Sync Link.")
      return
    }
    setLinkingCloud(true)
    setCloudInputErr(null)
    const ok = await onLinkCloudKey(cloudKeyInput)
    setLinkingCloud(false)
    if (ok) {
      setCloudKeyInput("")
    } else {
      setCloudInputErr("Could not unlock vault with that key.")
    }
  }

  const trimmedAuthorQuery = authorQuery.trim()
  React.useEffect(() => {
    if (tab !== "authors" || trimmedAuthorQuery.length < 2) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      setSearchError(null)
      searchAuthorsLive(trimmedAuthorQuery, controller.signal)
        .then((hits) => {
          if (!controller.signal.aborted) {
            setLiveHits(hits)
            setSearchedQuery(trimmedAuthorQuery)
            setActiveHitIdx(0)
            setSearching(false)
          }
        })
        .catch((err) => {
          if (!controller.signal.aborted && (err as Error)?.name !== "AbortError") {
            setLiveHits([])
            setSearchedQuery(trimmedAuthorQuery)
            setSearchError("Open Library busy — retry or click Add & Fetch.")
            setSearching(false)
          }
        })
    }, 220)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [trimmedAuthorQuery, tab, retryNonce])

  const isQueryActive = tab === "authors" && trimmedAuthorQuery.length >= 2
  const shownLiveHits = isQueryActive && searchedQuery === trimmedAuthorQuery ? liveHits : []
  const shownSearchError = isQueryActive && searchedQuery === trimmedAuthorQuery ? searchError : null
  const isSearching = isQueryActive && (searching || searchedQuery !== trimmedAuthorQuery) && !shownSearchError
  const showDropdown =
    isQueryActive &&
    (isSearching || shownLiveHits.length > 0 || Boolean(shownSearchError) || searchedQuery === trimmedAuthorQuery)

  const knownTagKeys = React.useMemo(() => Object.keys(taste.tag_weights ?? {}), [taste.tag_weights])

  const engagementByAuthor = React.useMemo(
    () => computeAuthorEngagement(authors, books, marginalia),
    [authors, books, marginalia]
  )

  const rosterEngagementSummary = React.useMemo(() => {
    const active = authors.filter((a) => a.tier !== "muted")
    let engaged = 0
    let devoted = 0
    for (const a of active) {
      const st = engagementByAuthor.get(a.id)
      if (st?.engaged) engaged++
      if (st?.devoted) devoted++
    }
    const nextGoal =
      active.length < AUTHOR_GOAL_MIN
        ? AUTHOR_GOAL_MIN
        : active.length < 40
          ? 40
          : Math.floor((active.length - 50) / 25) * 25 + 75
    return { activeCount: active.length, engaged, devoted, nextGoal }
  }, [authors, engagementByAuthor])

  const filteredAuthors = React.useMemo(() => {
    const order: Record<string, number> = { core: 0, watchlist: 1, muted: 2 }
    const bondOrder: Record<string, number> = {
      patron: 0,
      devoted: 1,
      explored: 2,
      queued: 3,
      unexplored: 4,
    }
    return authors
      .filter((a) => {
        if (tierFilter === "all") return true
        if (tierFilter === "engaged") return a.tier !== "muted" && Boolean(engagementByAuthor.get(a.id)?.engaged)
        return a.tier === tierFilter
      })
      .sort((a, b) => {
        if (tierFilter === "engaged") {
          const ea = engagementByAuthor.get(a.id)
          const eb = engagementByAuthor.get(b.id)
          return (
            (bondOrder[ea?.bond ?? "unexplored"] ?? 9) - (bondOrder[eb?.bond ?? "unexplored"] ?? 9) ||
            (eb?.readCount ?? 0) - (ea?.readCount ?? 0) ||
            a.name.localeCompare(b.name)
          )
        }
        return (order[a.tier] ?? 9) - (order[b.tier] ?? 9) || a.name.localeCompare(b.name)
      })
  }, [authors, tierFilter, engagementByAuthor])

  const pickLiveHit = (hit: LiveAuthorHit) => {
    const tags = mapSubjectsToTags(hit.subjects, knownTagKeys)
    onAddAuthor(hit.name, authorTier, tags, {
      key: hit.key,
      notable_works: hit.topWork ? [hit.topWork] : undefined,
      aliases: hit.alternateNames,
    })
    setAuthorQuery("")
    setLiveHits([])
    setSearchedQuery("")
    setActiveHitIdx(0)
  }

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
              { id: "exlibris", label: "Cloud Sync & Badges", icon: ShieldIcon },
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
              <p className="font-display mt-3 text-2xl text-[#f3e8d6]">No books under this filter yet</p>
              <p className="mt-1 text-sm text-[#9b907f]">
                Click &ldquo;Save to Read&rdquo; or set a reading status on any book in your Library to track it here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#b69872]/15 rounded-lg border border-[#b69872]/22 bg-[#0e0c0d]/95">
              {queueBooks.map((book) => {
                const sealed = book.user_signal === "liked"
                const note = marginalia[book.id] ?? book.user_note
                const chip = bookEngagementPrompt(book, marginalia[book.id], "ER")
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
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display truncate text-xl font-semibold text-[#f3e8d6] group-hover:text-[#e8be7d]">
                            {book.title}
                          </h3>
                          <span className="font-mono text-[10px] text-[#cfa15a]">
                            {formatPrediction(book.prediction)}
                          </span>
                          {book.rating ? (
                            <span className="font-mono text-[10px] text-[#f0c784]">· Rated {book.rating}★</span>
                          ) : null}
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                              chip.kind === "complete"
                                ? "border-[#5d8c68]/55 bg-[#122016] text-[#9be2aa]"
                                : "border-[#cfa15a]/40 bg-[#201710] text-[#f0c784]"
                            }`}
                          >
                            {chip.label}
                          </span>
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
                        title={sealed ? "Remove from Saved" : "Save to Read"}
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
                        <span>Open</span>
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
          TAB 3: FLEXIBLE AUTHOR ROSTER, EXPANSION & LIVE FETCH
          ============================================================ */}
      {tab === "authors" && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#b69872]/25 bg-[#120f10] p-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f3e8d6]">
                Global Author Roster &amp; Live Fetch
              </h2>
              <p className="text-xs text-[#9b907f]">
                Add any author in the world, refine tiers anytime, check for new releases, or opt into gentle suggestions.
                {lastScanAt
                  ? ` Last scan: ${new Date(lastScanAt).toLocaleDateString([], { month: "short", day: "numeric" })}.`
                  : ""}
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
                Refine Roster Wizard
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
                if (!trimmedAuthorQuery) return
                if (shownLiveHits.length > 0 && activeHitIdx >= 0 && activeHitIdx < shownLiveHits.length) {
                  pickLiveHit(shownLiveHits[activeHitIdx])
                  return
                }
                onAddAuthor(trimmedAuthorQuery, authorTier)
                setAuthorQuery("")
                setLiveHits([])
                setSearchedQuery("")
                setActiveHitIdx(0)
              }}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#9c7a4c]" />
                <input
                  type="text"
                  value={authorQuery}
                  onChange={(e) => {
                    const val = e.target.value
                    setAuthorQuery(val)
                    setActiveHitIdx(0)
                    if (val.trim().length < 2) {
                      setLiveHits([])
                      setSearchedQuery("")
                      setSearchError(null)
                      setSearching(false)
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && authorQuery.length > 0) {
                      e.preventDefault()
                      setAuthorQuery("")
                      setLiveHits([])
                      setSearchedQuery("")
                      return
                    }
                    if (!showDropdown || shownLiveHits.length === 0) return
                    if (e.key === "ArrowDown") {
                      e.preventDefault()
                      setActiveHitIdx((i) => (i + 1) % shownLiveHits.length)
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault()
                      setActiveHitIdx((i) => (i - 1 + shownLiveHits.length) % shownLiveHits.length)
                    }
                  }}
                  placeholder="Search any author worldwide to add & fetch their books live..."
                  className="h-9 w-full rounded border border-[#b69872]/28 bg-[#090809] pr-9 pl-9 text-sm text-[#f3e8d6] outline-none placeholder:text-[#756c60] focus:border-[#d8863c]"
                />
                {isSearching && (
                  <Loader2Icon className="absolute top-1/2 right-3 size-3.5 -translate-y-1/2 animate-spin text-[#cfa15a]" />
                )}
              </div>
              <div className="relative shrink-0">
                <select
                  value={authorTier}
                  onChange={(e) => setAuthorTier(e.target.value as AuthorTier)}
                  aria-label="Author Tier"
                  className="h-9 appearance-none rounded border border-[#b69872]/28 bg-[#141112] pr-7 pl-2.5 font-mono text-[10.5px] text-[#e5dac6] uppercase outline-none focus:border-[#d8863c]"
                >
                  <option value="core">Core</option>
                  <option value="watchlist">Watchlist</option>
                </select>
                <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-[#b69872]" />
              </div>
              <button
                type="submit"
                disabled={!trimmedAuthorQuery}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded border border-[#b83240]/70 bg-[#5c141c] px-3.5 font-mono text-[10px] font-semibold tracking-wider text-[#f8eae4] uppercase hover:bg-[#751a24] disabled:opacity-40"
              >
                <PlusIcon className="size-3.5" />
                Add &amp; Fetch
              </button>
            </form>

            {showDropdown && (
              <div className="mt-2 max-h-56 overflow-y-auto rounded border border-[#cfa15a]/30 bg-[#0b0a0b] p-1.5">
                <div className="flex items-center justify-between gap-1.5 px-2 py-1 font-mono text-[9px] tracking-[0.16em] text-[#cfa15a] uppercase">
                  <span className="inline-flex items-center gap-1.5">
                    <GlobeIcon className="size-3" />
                    <span>Open Library Matches (adds &amp; fetches books)</span>
                  </span>
                  <span className="text-[#8a7f70]">Click or Enter</span>
                </div>

                {isSearching && shownLiveHits.length === 0 && (
                  <div className="flex items-center gap-2 px-2.5 py-2 text-xs text-[#9b907f]">
                    <Loader2Icon className="size-3.5 animate-spin text-[#cfa15a]" />
                    <span>Searching Open Library…</span>
                  </div>
                )}

                {shownSearchError && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs text-[#f0d3a5]">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertCircleIcon className="size-3.5 shrink-0 text-[#d8863c]" />
                      {shownSearchError}
                    </span>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setSearchError(null)
                        setSearchedQuery("")
                        setRetryNonce((n) => n + 1)
                      }}
                      className="cursor-pointer font-mono text-[10px] text-[#f5ebd8] underline"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {!isSearching && !shownSearchError && shownLiveHits.length === 0 && searchedQuery === trimmedAuthorQuery && (
                  <div className="px-2.5 py-2 text-xs text-[#9b907f]">
                    No Open Library match — click Add &amp; Fetch to track &ldquo;{trimmedAuthorQuery}&rdquo; directly.
                  </div>
                )}

                {shownLiveHits.map((hit, idx) => {
                  const existing = authors.find((a) => a.tier !== "muted" && sameAuthor(hit.name, a, authors))
                  const highlighted = idx === activeHitIdx
                  return (
                    <button
                      key={`${hit.key}-${idx}`}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActiveHitIdx(idx)}
                      onClick={() => pickLiveHit(hit)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded px-2.5 py-2 text-left transition-colors ${
                        highlighted ? "bg-[#251912]" : "hover:bg-[#1b1516]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#f3e8d6]">{hit.name}</div>
                        <div className="truncate font-mono text-[10px] text-[#9b907f]">
                          {hit.topWork ? `Known for: ${hit.topWork}` : "Published author"}
                          {hit.workCount > 0 ? ` · ${hit.workCount} works` : ""}
                        </div>
                      </div>
                      {existing ? (
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[9.5px] text-[#9be2aa] uppercase">
                          <CheckIcon className="size-3" />
                          In roster
                        </span>
                      ) : (
                        <PlusIcon className="size-3.5 shrink-0 text-[#cfa15a]" />
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Roster Engagement Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#cfa15a]/30 bg-[#15100f] px-4 py-3">
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#f0c784] uppercase">
                {rosterEngagementSummary.engaged} Engaged Voices · {rosterEngagementSummary.devoted} Devoted Patronage
              </div>
              <p className="mt-0.5 text-xs text-[#a69b89]">
                Electing any new author&apos;s volume to read or seal automatically inscribes them here (+10 ER per
                engaged author, +25 ER at 2+ volumes).
              </p>
            </div>
            <span className="shrink-0 rounded border border-[#cfa15a]/40 bg-[#211711] px-2.5 py-1 font-mono text-[10px] text-[#f3d49c]">
              {rosterEngagementSummary.activeCount}/{rosterEngagementSummary.nextGoal} next circle milestone
            </span>
          </div>

          {/* Tier Filter Pills for Flexible Roster Refinement */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: `All (${authors.length})` },
                  { id: "engaged", label: `Engaged (${rosterEngagementSummary.engaged})` },
                  { id: "core", label: `Core (${authors.filter((a) => a.tier === "core").length})` },
                  { id: "watchlist", label: `Watchlist (${authors.filter((a) => a.tier === "watchlist").length})` },
                  { id: "muted", label: `Muted (${authors.filter((a) => a.tier === "muted").length})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTierFilter(f.id)}
                  className={`cursor-pointer rounded border px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                    tierFilter === f.id
                      ? "border-[#cfa15a]/70 bg-[#231912] text-[#f4e6ce]"
                      : "border-[#b69872]/18 text-[#8f8575] hover:text-[#ece3d2]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredAuthors.map((a) => {
              const followed = Boolean(follows.authors[a.id])
              const stats = engagementByAuthor.get(a.id)
              const count = stats?.totalBooks ?? 0
              const engageBits: string[] = []
              if (stats?.readCount) engageBits.push(`${stats.readCount} read`)
              if (stats?.readingCount) engageBits.push(`${stats.readingCount} reading`)
              if (stats?.queuedCount) engageBits.push(`${stats.queuedCount} saved`)
              if (stats?.avgRating) engageBits.push(`${stats.avgRating.toFixed(1)}★ avg`)
              if (stats?.reviewCount) engageBits.push(`${stats.reviewCount} notes`)
              const bondTone =
                stats?.bond === "patron"
                  ? "border-[#f0c784]/60 bg-[#2b1e11] text-[#f6d08a]"
                  : stats?.bond === "devoted"
                    ? "border-[#5d8c68]/60 bg-[#122016] text-[#9be2aa]"
                    : stats?.bond === "explored"
                      ? "border-[#cfa15a]/50 bg-[#221810] text-[#f0c784]"
                      : stats?.bond === "queued"
                        ? "border-[#b83240]/50 bg-[#261115] text-[#f2c4c9]"
                        : ""
              return (
                <div
                  key={a.id}
                  className="flex flex-col justify-between gap-3 rounded border border-[#b69872]/20 bg-[#0e0c0d] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-display truncate text-xl font-semibold text-[#f3e8d6]">{a.name}</h3>
                          {stats && stats.bond !== "unexplored" && (
                            <span
                              className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[8.5px] font-semibold uppercase ${bondTone}`}
                            >
                              {stats.bondLabel}
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[10px] text-[#8d8374]">
                          {count} {count === 1 ? "volume" : "volumes"} on shelf
                          {engageBits.length > 0
                            ? ` · ${engageBits.join(" · ")}`
                            : a.notable_works?.[0]
                              ? ` · ${a.notable_works[0]}`
                              : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[9px] uppercase ${
                          a.tier === "core"
                            ? "border-[#8c1d28]/70 bg-[#271014] text-[#f0ced2]"
                            : a.tier === "muted"
                              ? "border-[#b69872]/15 bg-[#121011] text-[#6d655b]"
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

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {a.tier !== "muted" && (
                      <button
                        type="button"
                        onClick={() => onToggleFollowAuthor(a.id)}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 font-mono text-[9.5px] tracking-wider uppercase transition-colors ${
                          followed
                            ? "border-[#cfa15a]/65 bg-[#251a12] text-[#f0c784]"
                            : "border-[#b69872]/22 text-[#9a8f7e] hover:text-[#ece3d2]"
                        }`}
                      >
                        {followed ? <BookmarkCheckIcon className="size-3" /> : <BookmarkPlusIcon className="size-3" />}
                        {followed ? "Following" : "Follow"}
                      </button>
                    )}
                    {onMoveAuthor && a.tier !== "core" && (
                      <button
                        type="button"
                        onClick={() => onMoveAuthor(a.id, "core")}
                        className="cursor-pointer rounded border border-[#b69872]/25 px-2 py-1 font-mono text-[9.5px] text-[#cfc3b0] uppercase hover:border-[#cfa15a] hover:text-white"
                      >
                        Core
                      </button>
                    )}
                    {onMoveAuthor && a.tier !== "watchlist" && (
                      <button
                        type="button"
                        onClick={() => onMoveAuthor(a.id, "watchlist")}
                        className="cursor-pointer rounded border border-[#b69872]/25 px-2 py-1 font-mono text-[9.5px] text-[#cfc3b0] uppercase hover:border-[#cfa15a] hover:text-white"
                      >
                        Watchlist
                      </button>
                    )}
                    {onMoveAuthor && a.tier !== "muted" && (
                      <button
                        type="button"
                        onClick={() => onMoveAuthor(a.id, "muted")}
                        className="cursor-pointer rounded border border-transparent px-2 py-1 font-mono text-[9.5px] text-[#8d8374] uppercase hover:text-[#dfd4c2]"
                      >
                        Mute
                      </button>
                    )}
                    {onRemoveAuthor && (
                      <button
                        type="button"
                        onClick={() => onRemoveAuthor(a.id)}
                        aria-label={`Remove ${a.name}`}
                        title="Remove from roster"
                        className="ml-auto cursor-pointer rounded p-1 text-[#7f7568] hover:bg-[#2a1216] hover:text-[#e9a3a8]"
                      >
                        <Trash2Icon className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Gentle Opt-In Taste Expansion Panel */}
          {(expansionSuggestions.length > 0 || liveExpansionHits.length > 0 || onScoutLiveExpansion) && (
            <div className="space-y-3 rounded-lg border border-dashed border-[#cfa15a]/35 bg-[#110d0e]/95 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-[#cfa15a] uppercase">
                    <CompassIcon className="size-3.5 text-[#d8863c]" />
                    <span>Expand Your Shelves · Optional Voices</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#9b907f]">
                    Curated from your taste vector and under-explored corners—never added unless you invite them.
                  </p>
                </div>
                {onScoutLiveExpansion && (
                  <div className="flex flex-wrap items-center gap-2">
                    {onImportCompanionAuthors && (
                      <button
                        type="button"
                        disabled={importingCrossover}
                        onClick={onImportCompanionAuthors}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#5d8c68]/55 bg-[#122016] px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#b4e7bf] uppercase hover:border-[#8dc79b] disabled:opacity-55"
                      >
                        {importingCrossover ? (
                          <Loader2Icon className="size-3 animate-spin" />
                        ) : (
                          <DownloadIcon className="size-3" />
                        )}
                        {importingCrossover ? "Importing…" : "Import from Perihelion"}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={scoutingExpansion}
                      onClick={onScoutLiveExpansion}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/45 bg-[#1d1511] px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#ebd09c] uppercase hover:border-[#d8863c] disabled:opacity-55"
                    >
                      <GlobeIcon className={`size-3 ${scoutingExpansion ? "animate-spin" : ""}`} />
                      {scoutingExpansion ? "Scouting Open Library…" : "Scout Open Library"}
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {expansionSuggestions.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between gap-2 rounded border border-[#b69872]/20 bg-[#0c0a0b] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display truncate text-lg font-semibold text-[#f3e8d6]">{s.name}</div>
                        <div className="text-[11px] leading-snug text-[#9b907f]">{s.reason}</div>
                      </div>
                      {onDismissSuggestion && (
                        <button
                          type="button"
                          onClick={() => onDismissSuggestion(s.id)}
                          aria-label={`Dismiss suggestion ${s.name}`}
                          className="cursor-pointer rounded p-1 text-[#7f7568] hover:text-[#f3e8d6]"
                        >
                          <XIcon className="size-3" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onAddAuthor(s.name, "watchlist", s.tags, {
                            notable_works: s.notableWork ? [s.notableWork] : undefined,
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/45 bg-[#201712] px-2.5 py-1 font-mono text-[9.5px] text-[#f3e8d6] uppercase hover:border-[#d8863c]"
                      >
                        <PlusIcon className="size-3" />
                        Watchlist
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAddAuthor(s.name, "core", s.tags, {
                            notable_works: s.notableWork ? [s.notableWork] : undefined,
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#8c1d28]/60 bg-[#251014] px-2.5 py-1 font-mono text-[9.5px] text-[#f2dede] uppercase hover:border-[#b83240]"
                      >
                        <PlusIcon className="size-3" />
                        Core
                      </button>
                    </div>
                  </div>
                ))}

                {liveExpansionHits.map((hit) => (
                  <div
                    key={`live-${hit.key}`}
                    className="flex flex-col justify-between gap-2 rounded border border-[#d8863c]/35 bg-[#150f0d] p-3"
                  >
                    <div className="min-w-0">
                      <div className="font-display truncate text-lg font-semibold text-[#f3e8d6]">{hit.name}</div>
                      <div className="text-[11px] leading-snug text-[#b6a48f]">
                        Open Library · {taste.tag_weights?.[hit.matchedTag]?.label ?? hit.matchedTag.replace(/-/g, " ")}
                        {hit.topWork ? ` · ${hit.topWork}` : ""}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onAddAuthor(hit.name, "watchlist", mapSubjectsToTags(hit.subjects, knownTagKeys), {
                            key: hit.key,
                            notable_works: hit.topWork ? [hit.topWork] : undefined,
                            aliases: hit.alternateNames,
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/55 bg-[#241911] px-2.5 py-1 font-mono text-[9.5px] text-[#f5ebd8] uppercase hover:border-[#d8863c]"
                      >
                        <PlusIcon className="size-3" />
                        Watchlist
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ============================================================
          TAB 4: EX LIBRIS CRESTS & LOCAL BACKUP
          ============================================================ */}
      {tab === "exlibris" && (
        <section className="space-y-8">
          {progression && (
            <div
              className="flex flex-col gap-4 rounded-lg border p-6 sm:flex-row sm:items-center sm:justify-between"
              style={{
                borderColor: `${progression.rank.accentHex}55`,
                background: `linear-gradient(135deg, ${progression.rank.accentHex}1c, rgba(16,12,13,0.96) 62%)`,
              }}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div
                  className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] uppercase"
                  style={{ color: progression.rank.accentHex }}
                >
                  <CrownIcon className="size-3.5" />
                  <span>
                    Archivist Standing · Rank {progression.rank.index + 1} ·{" "}
                    {progression.points.toLocaleString()} ER
                  </span>
                </div>
                <h2 className="font-display text-3xl font-semibold text-[#f8ecd6]">
                  {progression.rank.title}
                </h2>
                <p className="text-xs text-[#cfc3b0]">
                  {progression.rank.motto}{" "}
                  <span className="font-mono text-[#f0c784]">
                    ({progression.pointsToNextRank.toLocaleString()} ER to {progression.nextRank.title})
                  </span>
                </p>
                <div className="mt-2 h-1.5 max-w-md overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${progression.progressPct}%`,
                      backgroundColor: progression.rank.accentHex,
                    }}
                  />
                </div>
              </div>
              {onOpenStandingDrawer && (
                <button
                  type="button"
                  onClick={onOpenStandingDrawer}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded border border-[#cfa15a]/65 bg-[#241810] px-4 py-2 font-mono text-[10px] font-semibold tracking-wider text-[#f8ecd6] uppercase hover:border-[#f0c784] hover:bg-[#322115]"
                >
                  <TrophyIcon className="size-3.5 text-[#f0c784]" />
                  <span>View Order Ladder &amp; Replay</span>
                </button>
              )}
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f3e8d6]">Ex Libris Wax Crests</h2>
            <p className="mt-1 text-xs text-[#9b907f]">
              Forged dark-wax crests earned naturally as you curate your archive (+25–35 ER each, plus veteran &amp;
              endless milestones in the Standing Ledger).
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {EX_LIBRIS_CRESTS.map((crest) => {
                const status = crestUnlocks.find((u) => u.id === crest.id)
                const crestBonus = progression?.crests.find((c) => c.id === `crest-${crest.id}`)?.bonusPoints ?? 25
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
                      <div className="flex items-center gap-2 font-mono text-[9px] tracking-[0.16em] text-[#cfa15a] uppercase">
                        <span>{unlocked ? "Earned Seal" : "Unclaimed"}</span>
                        <span className="text-[#f0c784]">· +{crestBonus} ER</span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[#f3e8d6]">{crest.label}</h3>
                      <p className="mt-0.5 text-xs text-[#9b907f]">{status?.criteria}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {cloudSyncKey && (
            <div className="space-y-4 rounded-lg border border-[#5d8c68]/45 bg-[#101612] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#8dc79b] uppercase">
                    <LockIcon className="size-3.5" />
                    <span>Zero-Knowledge E2E Encrypted</span>
                  </div>
                  <h2 className="font-display mt-1 text-2xl font-semibold text-[#f3e8d6]">
                    Automatic Cloud Sync
                  </h2>
                  <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#a69b89]">
                    Your ratings, wax seals, author roster, marginalia, Archivist Rank &amp; Ember Renown, and custom
                    Crucible mixes are encrypted in your browser before syncing to Cloudflare Workers—no account or save
                    files needed.
                    {cloudSyncLastAt
                      ? ` Last synced ${new Date(cloudSyncLastAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`
                      : ""}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded border border-[#5d8c68]/50 bg-[#132116] px-2.5 py-1 font-mono text-[10px] text-[#b4e7bf]">
                  {cloudSyncStatus === "syncing" ? (
                    <Loader2Icon className="size-3 animate-spin text-[#f0c784]" />
                  ) : cloudSyncStatus === "offline" || cloudSyncStatus === "error" ? (
                    <CloudOffIcon className="size-3 text-[#e6a04c]" />
                  ) : (
                    <CloudIcon className="size-3" />
                  )}
                  <span>
                    {cloudSyncStatus === "syncing"
                      ? "Syncing…"
                      : cloudSyncStatus === "offline"
                        ? "Offline"
                        : cloudSyncVersion > 0
                          ? `Synced · v${cloudSyncVersion}`
                          : "Ready"}
                  </span>
                </span>
              </div>

              {cloudSyncError && (
                <p className="rounded border border-[#d8863c]/40 bg-[#26170f] px-3 py-2 text-xs text-[#f5cfa0]">
                  {cloudSyncError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded border border-[#b69872]/28 bg-[#090809] px-3 py-2">
                  <code className="truncate font-mono text-xs tracking-wider text-[#f0c784] select-all">
                    {cloudSyncKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyCloudValue(cloudSyncKey, "key")}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded bg-[#271b12] px-2 py-1 font-mono text-[10px] text-[#f0c784] uppercase hover:bg-[#372416]"
                  >
                    {copiedCloud === "key" ? <CheckIcon className="size-3 text-[#78d28e]" /> : <CopyIcon className="size-3" />}
                    {copiedCloud === "key" ? "Copied" : "Copy Key"}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => copyCloudValue(buildMagicSyncLink(cloudSyncKey), "link")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/55 bg-[#251a11] px-3.5 py-2 font-mono text-[10px] font-semibold tracking-wider text-[#f8ead2] uppercase hover:border-[#f0c784]"
                >
                  {copiedCloud === "link" ? <CheckIcon className="size-3.5 text-[#78d28e]" /> : <Link2Icon className="size-3.5" />}
                  {copiedCloud === "link" ? "Magic Link Copied!" : "Copy Magic Sync Link"}
                </button>

                {onSyncCloudNow && (
                  <button
                    type="button"
                    disabled={cloudSyncStatus === "syncing"}
                    onClick={onSyncCloudNow}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#5d8c68]/55 bg-[#132116] px-3.5 py-2 font-mono text-[10px] tracking-wider text-[#b4e7bf] uppercase hover:border-[#8dc79b] disabled:opacity-50"
                  >
                    <RefreshCwIcon className={`size-3.5 ${cloudSyncStatus === "syncing" ? "animate-spin" : ""}`} />
                    Sync Now
                  </button>
                )}
              </div>

              {onToggleSteering && (
                <div className="flex items-start justify-between gap-4 rounded border border-[#5d8c68]/35 bg-[#0c120e] p-3.5">
                  <div>
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#b4e7bf] uppercase">
                      <SparklesIcon className="size-3.5 text-[#cfa15a]" />
                      <span>Guide Weekly Scans with Calibrated Taste</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#a69b89]">
                      Shares only anonymized genre weights &amp; followed author names with your private scan worker so
                      weekly drops match your calibration. Ratings, reading log, and marginalia stay zero-knowledge encrypted.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={steeringEnabled}
                    onClick={() => onToggleSteering(!steeringEnabled)}
                    className={`mt-1 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors ${
                      steeringEnabled
                        ? "justify-end border-[#5d8c68] bg-[#2a5c37]"
                        : "justify-start border-[#6f665a] bg-[#221d1e]"
                    }`}
                  >
                    <span
                      className={`size-3.5 rounded-full transition-colors ${
                        steeringEnabled ? "bg-[#8dc79b]" : "bg-[#9b907f]"
                      }`}
                    />
                  </button>
                </div>
              )}

              {onLinkCloudKey && (
                <form onSubmit={handleLinkCloudSubmit} className="space-y-2 border-t border-[#5d8c68]/25 pt-4">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-[#cfa15a] uppercase">
                    <KeyRoundIcon className="size-3.5" />
                    <span>Link Another Device / Restore from Sync Key</span>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={cloudKeyInput}
                      onChange={(e) => {
                        setCloudKeyInput(e.target.value)
                        setCloudInputErr(null)
                      }}
                      placeholder="Paste Sync Key or Magic Sync Link..."
                      className="h-9 min-w-0 flex-1 rounded border border-[#b69872]/30 bg-[#090809] px-3 font-mono text-xs text-[#f5ebd8] outline-none placeholder:text-[#6f665a] focus:border-[#d8863c]"
                    />
                    <button
                      type="submit"
                      disabled={linkingCloud || !cloudKeyInput.trim()}
                      className="h-9 shrink-0 cursor-pointer rounded border border-[#d8863c]/75 bg-[#2a1a11] px-4 font-mono text-[10px] font-semibold tracking-wider text-[#f5ebd8] uppercase hover:bg-[#382316] disabled:opacity-50"
                    >
                      {linkingCloud ? "Restoring…" : "Restore Profile"}
                    </button>
                  </div>
                  {cloudInputErr && <p className="text-xs text-[#e5929a]">{cloudInputErr}</p>}
                </form>
              )}
            </div>
          )}

          <div className="space-y-4 rounded-lg border border-[#b69872]/25 bg-[#100e0f] p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#f3e8d6]">
                  Offline File Backup &amp; Safe Updates
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#9b907f]">
                  Your ratings, wax seals, reading coins, author roster, and marginalia stay privately in your browser—and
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

            {onChangePreferredLanguage && (
              <div className="flex flex-col gap-2 rounded border border-[#b69872]/20 bg-[#0b0a0b] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <label
                    htmlFor="eg-settings-language"
                    className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#cfa15a] uppercase"
                  >
                    <GlobeIcon className="size-3.5" />
                    <span>Reading &amp; Edition Language</span>
                  </label>
                  <p id="eg-settings-language-help" className="mt-0.5 text-[11px] leading-snug text-[#9b907f]">
                    Filters live Open Library &amp; Apple Books lookups and cleans up untouched foreign-edition duplicates.
                  </p>
                </div>
                <select
                  id="eg-settings-language"
                  aria-describedby="eg-settings-language-help"
                  value={preferredLanguage}
                  onChange={(e) => onChangePreferredLanguage(e.target.value as EditionLanguage)}
                  className="h-9 shrink-0 cursor-pointer rounded border border-[#cfa15a]/40 bg-[#141112] px-2.5 text-xs text-[#f5ebd8] outline-none focus:border-[#d8863c] sm:w-56"
                >
                  <option value="eng">English (Default)</option>
                  <optgroup label="Nordic Languages">
                    {EDITION_LANGUAGES.filter((l) => l.group === "nordic").map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="More Languages">
                    {EDITION_LANGUAGES.filter((l) => l.group === "more").map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Multi-language">
                    {EDITION_LANGUAGES.filter((l) => l.group === "all").map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            )}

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
              {onExportPersonalIcs && (
                <button
                  type="button"
                  onClick={onExportPersonalIcs}
                  className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#d8863c]/65 bg-[#261810] px-3.5 py-2 font-mono text-[10px] font-semibold tracking-wider text-[#f8ead2] uppercase hover:border-[#f0c784]"
                >
                  <DownloadIcon className="size-3.5" />
                  Export My Release Calendar (.ics)
                </button>
              )}
              {onImportCompanionAuthors && (
                <button
                  type="button"
                  disabled={importingCrossover}
                  onClick={onImportCompanionAuthors}
                  className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#5d8c68]/55 bg-[#122016] px-3.5 py-2 font-mono text-[10px] tracking-wider text-[#b4e7bf] uppercase hover:border-[#8dc79b] disabled:opacity-55"
                >
                  {importingCrossover ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : (
                    <UsersIcon className="size-3.5" />
                  )}
                  {importingCrossover ? "Importing…" : "Import Crossover Authors (Perihelion)"}
                </button>
              )}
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

          {onSwitchProfile && onCreateProfile && (
            <div className="space-y-4 rounded-lg border border-[#b69872]/25 bg-[#100e0f] p-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#f3e8d6]">
                  Local Reader Profiles ({Math.max(1, profiles.length)})
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#9b907f]">
                  Maintain separate shelves, Archivist Standing, Cloud Sync keys, and weekly scan steering on the same device.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {profiles.map((p) => {
                  const active = p.id === activeProfileId
                  const label = p.name.trim() || (p.id === "default" ? "Primary Sanctum" : p.id)
                  return (
                    <div
                      key={p.id}
                      className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 font-mono text-[10.5px] ${
                        active
                          ? "border-[#cfa15a]/75 bg-[#271a11] text-[#f8ead2]"
                          : "border-[#b69872]/25 bg-[#151112] text-[#cfc3b0]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!active) onSwitchProfile(p.id)
                        }}
                        className="cursor-pointer font-medium hover:text-white"
                      >
                        {label}
                        {active ? " (Active)" : ""}
                      </button>
                      {p.id !== "default" && onDeleteProfile && (
                        <button
                          type="button"
                          onClick={() => onDeleteProfile(p.id)}
                          aria-label={`Delete profile ${label}`}
                          className="cursor-pointer text-[#8f8575] hover:text-[#e5929a]"
                        >
                          <Trash2Icon className="size-3" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!newProfileName.trim()) return
                  onCreateProfile(newProfileName.trim(), newProfileMode)
                  setNewProfileName("")
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="text"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="Create another local profile (e.g. Guest Reader)..."
                  className="h-9 min-w-0 flex-1 rounded border border-[#b69872]/28 bg-[#090809] px-3 text-xs text-[#f5ebd8] outline-none placeholder:text-[#6f665a] focus:border-[#d8863c]"
                />
                <select
                  value={newProfileMode}
                  onChange={(e) => setNewProfileMode(e.target.value as "starter" | "blank")}
                  aria-label="New profile mode"
                  className="h-9 rounded border border-[#b69872]/28 bg-[#141112] px-2.5 font-mono text-[10px] text-[#e5dac6] uppercase outline-none"
                >
                  <option value="starter">Starter Shelves</option>
                  <option value="blank">Blank Archive</option>
                </select>
                <button
                  type="submit"
                  disabled={!newProfileName.trim()}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded border border-[#cfa15a]/65 bg-[#251a11] px-4 font-mono text-[10px] font-semibold tracking-wider text-[#f8ead2] uppercase hover:border-[#f0c784] disabled:opacity-45"
                >
                  <PlusIcon className="size-3.5" />
                  Create Profile
                </button>
              </form>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
