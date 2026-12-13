"use client"

import * as React from "react"
import type {
  Author,
  AuthorTier,
  AuthorsData,
  BookRecord,
  BooksData,
  PairSide,
  ReadingStatus,
  RunsData,
  ScoredBook,
  TasteData,
  ThemesData,
} from "@/lib/types"
import type { DiscoveryHints } from "@/lib/discovery-hints"
import { awardInfo } from "@/lib/honors"
import { buildModel } from "@/lib/model"
import { localIsoDate, scoreBooks, slugify } from "@/lib/scoring"
import {
  type SignalState,
  recordAddAuthor,
  recordBoost,
  recordDnf,
  recordMatchup,
  recordMoveAuthor,
  recordRating,
  recordRemoveAuthor,
} from "@/lib/signals"
import {
  DEFAULT_EDITION_LANGUAGE,
  type EditionLanguage,
  type LiveAuthorHit,
  canonicalAuthorId,
  dedupeLiveBooks,
  fetchBooksForAuthor,
  fetchBooksForRoster,
  fetchExpansionAuthorsLive,
  findCanonicalAuthor,
  getEditionLanguageOption,
  mergeFetchedBooks,
  normalizeEditionLanguage,
  pruneUntouchedLiveBooks,
} from "@/lib/live-catalog"
import {
  pickExpansionTargetTags,
  seedTasteFromRoster,
  suggestExpansionAuthors,
} from "@/lib/expansion"
import {
  type CatalogUpdateDiff,
  type LocalFileHandle,
  type MemoryFileEnvelope,
  type SavedCrucibleBrew,
  clearStoredFileHandle,
  computeCatalogFingerprint,
  ensureHandlePermission,
  inspectCatalogUpdate,
  linkNewMemoryFile,
  loadStoredFileHandle,
  mergeCatalogUpdateSafely,
  openLinkedMemoryFile,
  parseMemoryEnvelope,
  supportsFileSystemAccess,
  writeEnvelopeToHandle,
} from "@/lib/local-memory"
import {
  EMPTY_FOLLOWS,
  type FollowState,
  followAuthor,
  followAuthors,
  loadFollows,
  makeAuthorResolver,
  sameAuthor,
  saveFollows,
  snapshotFor,
  toggleAuthor,
  toggleSeries,
  unfollowAuthor,
} from "@/lib/follows"
import {
  type AtmosphereMode,
  type SanctumChapter,
  type WeatherPreset,
  deriveWeatherForBook,
} from "@/lib/tonal-profile"
import { getPrimarySubgenre } from "@/lib/subgenres"
import { SanctumCanvas } from "./sanctum-canvas"
import { FloatingTopbar } from "./floating-topbar"
import { CinematicStage } from "./cinematic-stage"
import { HouseAlcovesGallery } from "./house-alcoves-gallery"
import { TwoPageSpread } from "./two-page-spread"
import { ScryingCrucible } from "./scrying-crucible"
import { CorrespondenceTable } from "./correspondence-table"
import { type AddAuthorMeta, ArchiveLedger } from "./archive-ledger"
import { ScryingLoupe } from "./scrying-loupe"
import { AuthorOnboarding, STARTER_POOL } from "./author-onboarding"
import { SanctumPalette } from "./sanctum-palette"
import { RatePrompt } from "./rate-prompt"
import { LaunchSequence } from "./launch-sequence"

const STATE_KEY = "emberglass_state_v1"
const INITIATED_KEY = "emberglass_initiated_v1"
const PROFILE_WIZARD_KEY = "emberglass_profile_wizard_v1"
const SAVE_NUDGE_DISMISSED_KEY = "emberglass_save_nudge_dismissed_v1"
const MARGINALIA_KEY = "emberglass_marginalia_v1"
const CUSTOM_BREWS_KEY = "emberglass_custom_brews_v1"
const PROFILE_NAME_KEY = "emberglass_profile_name_v1"
const PREFERRED_LANGUAGE_KEY = "emberglass_preferred_language_v1"
const DISMISSED_EXPANSION_KEY = "emberglass_dismissed_expansion_v1"
const ATMO_KEY = "emberglass_atmosphere_v1"
const CATALOG_FP_KEY = "emberglass_catalog_fp_v1"
const PROFILE_ID = "default"

const ATMO_ORDER: AtmosphereMode[] = ["auto", "rain", "embers", "moonlight", "still"]

export interface EmberglassSanctumProps {
  initialAuthors: AuthorsData
  initialTaste: TasteData
  initialBooks: BooksData
  initialRuns: RunsData
  discoveryHints?: DiscoveryHints
  themesData?: ThemesData
}

export function EmberglassSanctum({
  initialAuthors,
  initialTaste,
  initialBooks,
  themesData,
}: EmberglassSanctumProps) {
  const [authorsData, setAuthorsData] = React.useState<AuthorsData>(initialAuthors)
  const [tasteData, setTasteData] = React.useState<TasteData>(initialTaste)
  const [booksData, setBooksData] = React.useState<BooksData>(initialBooks)
  const [follows, setFollows] = React.useState<FollowState>(EMPTY_FOLLOWS)
  const [marginalia, setMarginalia] = React.useState<Record<string, string>>({})
  const [customBrews, setCustomBrews] = React.useState<SavedCrucibleBrew[]>([])
  const [atmosphere, setAtmosphere] = React.useState<AtmosphereMode>("auto")
  const [todayIso, setTodayIso] = React.useState<string | null>(null)

  const [activeChapter, setActiveChapter] = React.useState<SanctumChapter>("library")
  const [libraryView, setLibraryView] = React.useState<"stage" | "grid">("stage")
  const [spotlightBook, setSpotlightBook] = React.useState<ScoredBook | null>(null)
  const [crucibleSeedBookId, setCrucibleSeedBookId] = React.useState<string | null>(null)
  const [crucibleSessionKey, setCrucibleSessionKey] = React.useState(0)
  const [crucibleColors, setCrucibleColors] = React.useState<{ primary: string; secondary: string }>({
    primary: "#d8863c",
    secondary: "#8c1d28",
  })
  const [burstKey, setBurstKey] = React.useState(0)
  const [spreadBookId, setSpreadBookId] = React.useState<string | null>(null)
  const [hoveredBookId, setHoveredBookId] = React.useState<string | null>(null)
  const [loupePinned, setLoupePinned] = React.useState(false)
  const [shiftHeld, setShiftHeld] = React.useState(false)
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const [onboardingOpen, setOnboardingOpen] = React.useState(false)
  const [onboardingSessionKey, setOnboardingSessionKey] = React.useState(0)
  const [isFirstLaunch, setIsFirstLaunch] = React.useState(false)
  const [canCloseOnboarding, setCanCloseOnboarding] = React.useState(true)
  const [profileName, setProfileName] = React.useState("")
  const [preferredLanguage, setPreferredLanguage] = React.useState<EditionLanguage>(DEFAULT_EDITION_LANGUAGE)
  const [dismissedSuggestions, setDismissedSuggestions] = React.useState<Set<string>>(() => new Set())
  const [liveExpansionHits, setLiveExpansionHits] = React.useState<(LiveAuthorHit & { matchedTag: string })[]>([])
  const [scoutingExpansion, setScoutingExpansion] = React.useState(false)
  const [ratePromptBookId, setRatePromptBookId] = React.useState<string | null>(null)
  const [wyrmStirKey, setWyrmStirKey] = React.useState(0)
  const [fetchingStatus, setFetchingStatus] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [pendingUpdate, setPendingUpdate] = React.useState<CatalogUpdateDiff | null>(null)
  const [linkedFileName, setLinkedFileName] = React.useState<string | null>(null)
  const [linkedFileNeedsReconnect, setLinkedFileNeedsReconnect] = React.useState(false)
  const [diskSupported, setDiskSupported] = React.useState(false)
  const [handleChecked, setHandleChecked] = React.useState(false)
  const [saveNudgeDismissed, setSaveNudgeDismissed] = React.useState(true)

  const fileHandleRef = React.useRef<LocalFileHandle | null>(null)
  const followsRef = React.useRef<FollowState>(EMPTY_FOLLOWS)
  const marginaliaRef = React.useRef<Record<string, string>>({})
  const customBrewsRef = React.useRef<SavedCrucibleBrew[]>([])
  const profileNameRef = React.useRef<string>("")
  const preferredLanguageRef = React.useRef<EditionLanguage>(DEFAULT_EDITION_LANGUAGE)
  const latestStateRef = React.useRef<SignalState>({ authorsData, booksData, tasteData })
  React.useEffect(() => {
    latestStateRef.current = { authorsData, booksData, tasteData }
  }, [authorsData, booksData, tasteData])
  React.useEffect(() => {
    followsRef.current = follows
  }, [follows])
  React.useEffect(() => {
    marginaliaRef.current = marginalia
  }, [marginalia])
  React.useEffect(() => {
    customBrewsRef.current = customBrews
  }, [customBrews])
  React.useEffect(() => {
    profileNameRef.current = profileName
  }, [profileName])
  React.useEffect(() => {
    preferredLanguageRef.current = preferredLanguage
  }, [preferredLanguage])

  const upstreamSnapshot = React.useMemo<SignalState>(
    () => ({ authorsData: initialAuthors, booksData: initialBooks, tasteData: initialTaste }),
    [initialAuthors, initialBooks, initialTaste]
  )
  const upstreamCatalogFp = React.useMemo(
    () => computeCatalogFingerprint(upstreamSnapshot),
    [upstreamSnapshot]
  )

  const buildEnvelope = React.useCallback(
    (
      state: SignalState,
      nextFollows?: FollowState,
      nextMarg?: Record<string, string>,
      nextProfileName?: string,
      nextLanguage?: EditionLanguage
    ): MemoryFileEnvelope => {
      const cleanName = (nextProfileName ?? profileNameRef.current).trim()
      return {
        app: "emberglass",
        schema_version: 1,
        saved_at: new Date().toISOString(),
        profile_name: cleanName || undefined,
        preferred_language: nextLanguage ?? preferredLanguageRef.current,
        catalog_fingerprint: upstreamCatalogFp,
        state,
        follows: nextFollows ?? followsRef.current,
        marginalia: nextMarg ?? marginaliaRef.current,
        custom_brews: customBrewsRef.current.length > 0 ? customBrewsRef.current : undefined,
      }
    },
    [upstreamCatalogFp]
  )

  const mirrorToLinkedFile = React.useCallback(
    (
      state: SignalState,
      nextFollows?: FollowState,
      nextMarg?: Record<string, string>,
      nextProfileName?: string,
      nextLanguage?: EditionLanguage
    ) => {
      const handle = fileHandleRef.current
      if (!handle) return
      void writeEnvelopeToHandle(
        handle,
        buildEnvelope(state, nextFollows, nextMarg, nextProfileName, nextLanguage),
        false
      ).then((ok) => {
        if (!ok) setLinkedFileNeedsReconnect(true)
      })
    },
    [buildEnvelope]
  )

  const noticeTimerRef = React.useRef<number | null>(null)
  const showNotice = React.useCallback((msg: string) => {
    setNotice(msg)
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2600)
  }, [])

  // Hydrate persisted browser state, check linked disk memory file, and detect opt-in catalog updates
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTodayIso(localIsoDate())
    setDiskSupported(supportsFileSystemAccess())
    try {
      const savedLang = normalizeEditionLanguage(localStorage.getItem(PREFERRED_LANGUAGE_KEY))
      preferredLanguageRef.current = savedLang
      setPreferredLanguage(savedLang)
      try {
        const rawDismissed = JSON.parse(localStorage.getItem(DISMISSED_EXPANSION_KEY) || "[]")
        if (Array.isArray(rawDismissed)) {
          setDismissedSuggestions(new Set(rawDismissed.filter((x): x is string => typeof x === "string")))
        }
      } catch {
        // Ignore storage errors
      }

      let hydratedState: SignalState | null = null
      const rawState = localStorage.getItem(STATE_KEY)
      if (rawState) {
        const parsed = JSON.parse(rawState) as Partial<SignalState>
        if (parsed.authorsData?.authors && parsed.booksData?.books && parsed.tasteData?.tag_weights) {
          const { books: cleanedBooks, removedCount } = dedupeLiveBooks(parsed.booksData.books, savedLang)
          const cleanBooksData =
            removedCount > 0 ? { ...parsed.booksData, books: cleanedBooks } : parsed.booksData
          hydratedState = {
            authorsData: parsed.authorsData,
            booksData: cleanBooksData,
            tasteData: parsed.tasteData,
          }
          latestStateRef.current = hydratedState
          setAuthorsData(parsed.authorsData)
          setBooksData(cleanBooksData)
          setTasteData(parsed.tasteData)
          if (removedCount > 0) {
            try {
              localStorage.setItem(STATE_KEY, JSON.stringify(hydratedState))
            } catch {
              // Ignore storage errors
            }
          }
        }
      }
      const loadedFollows = loadFollows(PROFILE_ID)
      followsRef.current = loadedFollows
      setFollows(loadedFollows)
      const rawMarg = localStorage.getItem(MARGINALIA_KEY)
      if (rawMarg) {
        const parsedMarg = JSON.parse(rawMarg)
        if (parsedMarg && typeof parsedMarg === "object" && !Array.isArray(parsedMarg)) {
          marginaliaRef.current = parsedMarg as Record<string, string>
          setMarginalia(parsedMarg as Record<string, string>)
        }
      }
      const rawBrews = localStorage.getItem(CUSTOM_BREWS_KEY)
      if (rawBrews) {
        const parsedBrews = JSON.parse(rawBrews)
        if (Array.isArray(parsedBrews)) {
          customBrewsRef.current = parsedBrews as SavedCrucibleBrew[]
          setCustomBrews(parsedBrews as SavedCrucibleBrew[])
        }
      }
      const rawAtmo = localStorage.getItem(ATMO_KEY) as AtmosphereMode | null
      if (rawAtmo && ATMO_ORDER.includes(rawAtmo)) setAtmosphere(rawAtmo)
      const savedName = localStorage.getItem(PROFILE_NAME_KEY) ?? ""
      if (savedName) {
        profileNameRef.current = savedName
        setProfileName(savedName)
      }
      const nudgeDismissed = localStorage.getItem(SAVE_NUDGE_DISMISSED_KEY) === "1"
      setSaveNudgeDismissed(nudgeDismissed)

      const initiatedMode = localStorage.getItem(INITIATED_KEY)
      const wizardSeen = localStorage.getItem(PROFILE_WIZARD_KEY) === "done"

      if (!initiatedMode) {
        setIsFirstLaunch(true)
        setCanCloseOnboarding(false)
        setOnboardingSessionKey((k) => k + 1)
        setOnboardingOpen(true)
        localStorage.setItem(CATALOG_FP_KEY, upstreamCatalogFp)
      } else if (hydratedState) {
        const seenFp = localStorage.getItem(CATALOG_FP_KEY)
        if (!seenFp) {
          localStorage.setItem(CATALOG_FP_KEY, upstreamCatalogFp)
        } else if (seenFp !== upstreamCatalogFp) {
          const includeStarter = initiatedMode !== "custom"
          const diff = inspectCatalogUpdate(hydratedState, upstreamSnapshot, includeStarter)
          if (diff.newBooksForUser + diff.newStarterBooks + diff.updatedMetadata > 0) {
            setPendingUpdate(diff)
          } else {
            localStorage.setItem(CATALOG_FP_KEY, upstreamCatalogFp)
          }
        }
      }

      // Restore previously linked local disk file handle if available, and prompt
      // returning pre-profile browsers once to set up their profile & backup.
      void loadStoredFileHandle("emberglass").then(async (handle) => {
        if (handle) {
          fileHandleRef.current = handle
          setLinkedFileName(handle.name)
          const granted = await ensureHandlePermission(handle, "readwrite", false)
          setLinkedFileNeedsReconnect(!granted)
        } else if (initiatedMode && !wizardSeen && !savedName) {
          setIsFirstLaunch(true)
          setCanCloseOnboarding(true)
          setOnboardingSessionKey((k) => k + 1)
          setOnboardingOpen(true)
        }
        setHandleChecked(true)
      })
    } catch {
      setHandleChecked(true)
    }
  }, [upstreamCatalogFp, upstreamSnapshot])

  // Global keyboard shortcuts: Shift (Scrying Loupe) & Ctrl/Cmd+K (Quick Index)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPaletteOpen((v) => !v)
        return
      }
      if (e.key === "Shift") {
        const target = e.target as HTMLElement | null
        const typing =
          target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable
        if (!typing) setShiftHeld(true)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Shift") setShiftHeld(false)
    }
    const onBlur = () => setShiftHeld(false)

    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("keyup", onKeyUp)
    window.addEventListener("blur", onBlur)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
      window.removeEventListener("blur", onBlur)
    }
  }, [])

  const persistState = React.useCallback(
    (next: SignalState) => {
      latestStateRef.current = next
      setAuthorsData(next.authorsData)
      setBooksData(next.booksData)
      setTasteData(next.tasteData)
      try {
        localStorage.setItem(STATE_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage quota errors
      }
      mirrorToLinkedFile(next)
    },
    [mirrorToLinkedFile]
  )

  const currentSignalState = React.useCallback(
    (): SignalState => ({ authorsData, booksData, tasteData }),
    [authorsData, booksData, tasteData]
  )

  // Live Bayesian Model & Scored Catalog
  const effectiveToday = todayIso ?? booksData.updated_at?.slice(0, 10) ?? "2026-12-13"

  const model = React.useMemo(
    () =>
      buildModel({
        books: booksData.books,
        authors: authorsData.authors,
        taste: tasteData,
        awardBoostOf: (k) => awardInfo(k).boost,
        today: effectiveToday,
        themes: themesData,
      }),
    [booksData.books, authorsData.authors, tasteData, effectiveToday, themesData]
  )

  const scoredBooks = React.useMemo<ScoredBook[]>(
    () => scoreBooks(booksData.books, authorsData.authors, tasteData, effectiveToday, model),
    [booksData.books, authorsData.authors, tasteData, effectiveToday, model]
  )

  const authorResolver = React.useMemo(
    () => makeAuthorResolver(booksData.books, authorsData.authors),
    [booksData.books, authorsData.authors]
  )

  const expansionSuggestions = React.useMemo(() => {
    const pool = [
      ...initialAuthors.authors.map((a) => ({
        id: a.id,
        name: a.name,
        tags: a.tags,
        notable_works: a.notable_works,
        similar_to: a.similar_to,
      })),
      ...STARTER_POOL.map((s) => ({
        id: canonicalAuthorId(s.name),
        name: s.name,
        tags: s.tags,
        notableWork: s.notableWork,
      })),
    ]
    return suggestExpansionAuthors({
      model,
      authors: authorsData.authors,
      books: booksData.books,
      taste: tasteData,
      candidatePool: pool,
      dismissedIds: dismissedSuggestions,
      limit: 5,
    })
  }, [model, authorsData.authors, booksData.books, tasteData, initialAuthors.authors, dismissedSuggestions])

  const spreadBook = React.useMemo(
    () => (spreadBookId ? scoredBooks.find((b) => b.id === spreadBookId) ?? null : null),
    [spreadBookId, scoredBooks]
  )

  const hoveredBook = React.useMemo(
    () => (hoveredBookId ? scoredBooks.find((b) => b.id === hoveredBookId) ?? null : null),
    [hoveredBookId, scoredBooks]
  )

  const ratePromptBook = React.useMemo(
    () => (ratePromptBookId ? scoredBooks.find((b) => b.id === ratePromptBookId) ?? null : null),
    [ratePromptBookId, scoredBooks]
  )

  // Signal & Ritual Handlers
  const handleToggleSeal = React.useCallback(
    (bookId: string) => {
      const target = booksData.books.find((b) => b.id === bookId)
      if (!target) return
      const turningOn = target.user_signal !== "liked"
      const res = recordBoost(currentSignalState(), { bookId }, effectiveToday)
      if (!res.entry) return
      persistState(res.state)
      if (turningOn) {
        setWyrmStirKey((k) => k + 1)
        setBurstKey((k) => k + 1)
        showNotice(`Saved "${target.title}" to your reading list`)
      } else {
        showNotice(`Removed "${target.title}" from Saved`)
      }
    },
    [booksData.books, currentSignalState, effectiveToday, persistState, showNotice]
  )

  const handleChangeStatus = React.useCallback(
    (bookId: string, nextStatus: ReadingStatus | undefined) => {
      const target = booksData.books.find((b) => b.id === bookId)
      if (!target) return

      if (nextStatus === "dnf" || target.reading_status === "dnf") {
        if (nextStatus) {
          const res = recordDnf(currentSignalState(), { bookId, status: nextStatus }, effectiveToday)
          if (res.entry) {
            persistState(res.state)
            showNotice(`Marked "${target.title}" as ${nextStatus.toUpperCase()}`)
            return
          }
        }
      }

      const nextBooks: BooksData = {
        ...booksData,
        books: booksData.books.map((b) =>
          b.id === bookId
            ? {
                ...b,
                reading_status: nextStatus,
                dnf_date: nextStatus === "dnf" ? effectiveToday : null,
                started_date: nextStatus === "reading" ? b.started_date ?? effectiveToday : b.started_date,
                read_date: nextStatus === "read" ? b.read_date ?? effectiveToday : b.read_date,
              }
            : b
        ),
      }
      persistState({ authorsData, booksData: nextBooks, tasteData })
      showNotice(nextStatus ? `"${target.title}" → ${nextStatus}` : `Cleared reading status on "${target.title}"`)
      if (nextStatus === "read" && !target.rating) {
        setRatePromptBookId(bookId)
      }
    },
    [authorsData, booksData, tasteData, currentSignalState, effectiveToday, persistState, showNotice]
  )

  const handleRate = React.useCallback(
    (bookId: string, rating: number) => {
      const target = booksData.books.find((b) => b.id === bookId)
      const res = recordRating(currentSignalState(), { bookId, rating }, effectiveToday)
      if (!res.entry) return
      persistState(res.state)
      if (target) {
        showNotice(rating > 0 ? `Rated "${target.title}" ${rating}★` : `Cleared rating for "${target.title}"`)
      }
    },
    [booksData.books, currentSignalState, effectiveToday, persistState, showNotice]
  )

  const handleRecordMatchup = React.useCallback(
    (pair: { a: PairSide; b: PairSide; winner: "a" | "b" }) => {
      const res = recordMatchup(currentSignalState(), pair, effectiveToday)
      if (!res.entry) return
      persistState(res.state)
      const winnerTitle = pair.winner === "a" ? pair.a.title : pair.b.title
      setBurstKey((k) => k + 1)
      showNotice(`Taste updated — favored "${winnerTitle}"`)
    },
    [currentSignalState, effectiveToday, persistState, showNotice]
  )

  const handleSaveMarginalia = React.useCallback(
    (bookId: string, text: string) => {
      setMarginalia((prev) => {
        const next = { ...prev, [bookId]: text }
        marginaliaRef.current = next
        try {
          localStorage.setItem(MARGINALIA_KEY, JSON.stringify(next))
        } catch {
          // Ignore quota errors
        }
        mirrorToLinkedFile(latestStateRef.current, followsRef.current, next)
        return next
      })
    },
    [mirrorToLinkedFile]
  )

  const handleToggleFollowAuthor = React.useCallback(
    (authorId: string) => {
      setFollows((prev) => {
        const next = toggleAuthor(prev, authorId, booksData.books, effectiveToday, authorsData.authors)
        followsRef.current = next
        saveFollows(PROFILE_ID, next)
        mirrorToLinkedFile(latestStateRef.current, next)
        return next
      })
    },
    [booksData.books, authorsData.authors, effectiveToday, mirrorToLinkedFile]
  )

  const handleToggleFollowSeries = React.useCallback(
    (seriesName: string) => {
      setFollows((prev) => {
        const next = toggleSeries(prev, seriesName, booksData.books, effectiveToday, authorsData.authors)
        followsRef.current = next
        saveFollows(PROFILE_ID, next)
        mirrorToLinkedFile(latestStateRef.current, next)
        return next
      })
    },
    [booksData.books, authorsData.authors, effectiveToday, mirrorToLinkedFile]
  )

  const handleCycleAtmosphere = React.useCallback(() => {
    setAtmosphere((prev) => {
      const next = ATMO_ORDER[(ATMO_ORDER.indexOf(prev) + 1) % ATMO_ORDER.length]
      try {
        localStorage.setItem(ATMO_KEY, next)
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }, [])

  const handleCompleteOnboarding = React.useCallback(
    (picked: Author[], resetBooks: boolean) => {
      const cur = latestStateRef.current
      const nowIso = new Date().toISOString()
      const pickedIds = new Set(picked.map((a) => a.id))
      // Keep previously muted authors muted unless explicitly re-picked by the reader
      const preservedMuted = cur.authorsData.authors.filter(
        (a) => a.tier === "muted" && !pickedIds.has(a.id) && !picked.some((p) => sameAuthor(p, a, picked))
      )
      const nextAuthorsList = [...picked, ...preservedMuted]
      const nextAuthors: AuthorsData = {
        ...cur.authorsData,
        updated_at: nowIso,
        authors: nextAuthorsList,
      }

      const matchesPicked = (b: BookRecord) => {
        const aid = b.author_id || canonicalAuthorId(b.author)
        if (pickedIds.has(aid)) return true
        return picked.some((a) => sameAuthor(b.author, a, picked))
      }
      const isPersonalBook = (b: BookRecord) =>
        Boolean(
          b.is_cataloged ||
            (b.rating ?? 0) > 0 ||
            b.reading_status ||
            b.user_signal === "liked" ||
            (b.user_note && b.user_note.trim().length > 0) ||
            (marginaliaRef.current[b.id] && marginaliaRef.current[b.id].trim().length > 0)
        )

      let baseBooks: BookRecord[]
      if (resetBooks) {
        const keptPersonal = cur.booksData.books.filter(isPersonalBook)
        const matchedCurated = initialBooks.books.filter(matchesPicked)
        const existingPickedLive = cur.booksData.books.filter(
          (b) => !isPersonalBook(b) && matchesPicked(b)
        )
        const merged1 = mergeFetchedBooks(keptPersonal, matchedCurated).books
        baseBooks = mergeFetchedBooks(merged1, existingPickedLive).books
      } else {
        const matchedCurated = initialBooks.books.filter(matchesPicked)
        baseBooks = mergeFetchedBooks(cur.booksData.books, matchedCurated).books
      }

      const { books: dedupedBase } = dedupeLiveBooks(baseBooks, preferredLanguageRef.current)
      const nextBooks: BooksData = {
        ...cur.booksData,
        updated_at: nowIso,
        books: dedupedBase,
      }

      // Gently propagate chosen roster subgenres into the Bayesian prior
      const nextTaste = seedTasteFromRoster(cur.tasteData, picked)

      // Sync follows BEFORE persisting so the linked disk memory file captures everything atomically
      const baseFollows: FollowState = {
        ...followsRef.current,
        authors: Object.fromEntries(
          Object.entries(followsRef.current.authors).filter(([id]) => pickedIds.has(id))
        ),
      }
      const nextFollows = followAuthors(
        baseFollows,
        picked.filter((a) => a.tier !== "muted").map((a) => a.id),
        nextBooks.books,
        effectiveToday,
        nextAuthorsList
      )
      followsRef.current = nextFollows
      setFollows(nextFollows)
      saveFollows(PROFILE_ID, nextFollows)

      persistState({ authorsData: nextAuthors, booksData: nextBooks, tasteData: nextTaste })

      try {
        localStorage.setItem(INITIATED_KEY, "custom")
        localStorage.setItem(PROFILE_WIZARD_KEY, "done")
      } catch {
        // Ignore storage errors
      }
      setIsFirstLaunch(false)
      setCanCloseOnboarding(true)
      showNotice(`Inscribed ${picked.length} ${picked.length === 1 ? "author" : "authors"} — fetching live catalog…`)

      // Immediately stream real books & covers for all newly inscribed authors
      const knownTags = Object.keys(nextTaste.tag_weights ?? {})
      let totalStreamed = 0
      setFetchingStatus(`Fetching books for ${picked.length} authors…`)
      void fetchBooksForRoster(picked, knownTags, {
        maxPerAuthor: 3,
        todayIso: effectiveToday,
        language: preferredLanguageRef.current,
        onProgress: (done, total, name) => {
          setFetchingStatus(`Scouring Open Library & Apple Books · ${name} (${done}/${total})`)
        },
        onBatch: (batch) => {
          const latest = latestStateRef.current
          const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, batch)
          if (addedCount > 0) {
            totalStreamed += addedCount
            const snap = snapshotFor(merged, followsRef.current, latest.authorsData.authors)
            const syncedFollows = { ...followsRef.current, ...snap }
            followsRef.current = syncedFollows
            setFollows(syncedFollows)
            saveFollows(PROFILE_ID, syncedFollows)
            persistState({
              ...latest,
              booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
            })
          }
        },
      }).then(() => {
        setFetchingStatus(null)
        const latest = latestStateRef.current
        if (totalStreamed > 0) {
          showNotice(`Shelved ${totalStreamed} live ${totalStreamed === 1 ? "volume" : "volumes"} for your roster`)
        } else {
          showNotice(`Roster ready (${latest.booksData.books.length} volumes on shelves)`)
        }
      })
    },
    [initialBooks.books, effectiveToday, persistState, showNotice]
  )

  const handleAddAuthorLive = React.useCallback(
    (name: string, tier: AuthorTier, tags?: string[], meta?: AddAuthorMeta) => {
      const clean = name.trim()
      if (!clean) return
      const cur = latestStateRef.current
      const knownPool = [...cur.authorsData.authors, ...initialAuthors.authors]
      const canonical = findCanonicalAuthor(clean, knownPool, meta?.aliases ?? [])
      const authorId = canonical?.id ?? canonicalAuthorId(clean, meta?.key)
      const authorName = canonical?.name ?? clean
      const existingEntry = cur.authorsData.authors.find(
        (a) => a.id === authorId || sameAuthor({ id: authorId, name: authorName }, a, cur.authorsData.authors)
      )

      let nextState = cur
      let addedOrRestored = false
      if (existingEntry) {
        if (existingEntry.tier === "muted" || existingEntry.tier !== tier) {
          const moveRes = recordMoveAuthor(cur, { authorId: existingEntry.id, tier }, effectiveToday)
          if (moveRes.entry) {
            nextState = moveRes.state
            addedOrRestored = true
          }
        }
      } else {
        const mergedTags = [...new Set([...(canonical?.tags ?? []), ...(tags ?? [])])]
        const notable = [...new Set([...(canonical?.notable_works ?? []), ...(meta?.notable_works ?? [])])]
        const aliases = [
          ...new Set([
            ...(canonical?.aliases ?? []),
            ...(meta?.aliases ?? []),
            ...(canonical && canonical.name.toLowerCase() !== clean.toLowerCase() ? [clean] : []),
          ]),
        ]
        const addRes = recordAddAuthor(
          cur,
          {
            id: authorId,
            name: authorName,
            tier,
            tags: mergedTags,
            notable_works: notable,
            similar_to: canonical?.similar_to,
            aliases,
          },
          effectiveToday
        )
        if (addRes.entry) {
          nextState = addRes.state
          addedOrRestored = true
        }
      }

      const effectiveId = existingEntry?.id ?? authorId
      const nextFollows = followAuthor(
        followsRef.current,
        effectiveId,
        nextState.booksData.books,
        effectiveToday,
        nextState.authorsData.authors
      )
      followsRef.current = nextFollows
      setFollows(nextFollows)
      saveFollows(PROFILE_ID, nextFollows)
      persistState(nextState)

      setLiveExpansionHits((prev) =>
        prev.filter((h) => !sameAuthor(h.name, { id: effectiveId, name: authorName }, nextState.authorsData.authors))
      )

      if (addedOrRestored) {
        showNotice(`Added ${authorName} (${tier}) — fetching live volumes…`)
      } else {
        showNotice(`${authorName} is already on your roster — checking for books…`)
      }

      const knownTags = Object.keys(nextState.tasteData.tag_weights ?? {})
      const activeAuthor = nextState.authorsData.authors.find((a) => a.id === effectiveId)
      setFetchingStatus(`Fetching books for ${authorName}…`)
      void fetchBooksForAuthor(authorName, {
        knownTagKeys: knownTags,
        authorId: effectiveId,
        aliases: activeAuthor?.aliases ?? meta?.aliases,
        tier,
        fallbackTags: activeAuthor?.tags ?? tags,
        maxBooks: 4,
        todayIso: effectiveToday,
        language: preferredLanguageRef.current,
      }).then((fetched) => {
        setFetchingStatus(null)
        const latest = latestStateRef.current
        const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, fetched)
        if (addedCount > 0) {
          const snap = snapshotFor(merged, followsRef.current, latest.authorsData.authors)
          const syncedFollows = { ...followsRef.current, ...snap }
          followsRef.current = syncedFollows
          setFollows(syncedFollows)
          saveFollows(PROFILE_ID, syncedFollows)
          persistState({
            ...latest,
            booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
          })
          showNotice(`Added ${authorName} · fetched ${addedCount} ${addedCount === 1 ? "volume" : "volumes"}`)
        } else {
          showNotice(addedOrRestored ? `Added ${authorName} to roster` : `${authorName} is already up to date`)
        }
      })
    },
    [initialAuthors.authors, effectiveToday, persistState, showNotice]
  )

  const handleMoveAuthor = React.useCallback(
    (authorId: string, tier: AuthorTier) => {
      const cur = latestStateRef.current
      const target = cur.authorsData.authors.find((a) => a.id === authorId)
      if (!target) return
      if (tier === "muted") {
        const nextFollows = unfollowAuthor(followsRef.current, authorId)
        followsRef.current = nextFollows
        setFollows(nextFollows)
        saveFollows(PROFILE_ID, nextFollows)
      }
      const res = recordMoveAuthor(cur, { authorId, tier }, effectiveToday)
      if (!res.entry) return
      persistState(res.state)
      showNotice(`Moved ${target.name} to ${tier}`)
    },
    [effectiveToday, persistState, showNotice]
  )

  const handleRemoveAuthor = React.useCallback(
    (authorId: string) => {
      const cur = latestStateRef.current
      const target = cur.authorsData.authors.find((a) => a.id === authorId)
      if (!target) return
      const nextFollows = unfollowAuthor(followsRef.current, authorId)
      followsRef.current = nextFollows
      setFollows(nextFollows)
      saveFollows(PROFILE_ID, nextFollows)
      const res = recordRemoveAuthor(cur, { authorId }, effectiveToday)
      if (!res.entry) return
      persistState(res.state)
      showNotice(`Removed ${target.name} from roster`)
    },
    [effectiveToday, persistState, showNotice]
  )

  const handleDismissSuggestion = React.useCallback((authorId: string) => {
    setDismissedSuggestions((prev) => {
      const next = new Set(prev)
      next.add(authorId)
      try {
        localStorage.setItem(DISMISSED_EXPANSION_KEY, JSON.stringify([...next]))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }, [])

  const handleScoutLiveExpansion = React.useCallback(() => {
    if (scoutingExpansion) return
    const cur = latestStateRef.current
    const targetTags = pickExpansionTargetTags({
      model,
      authors: cur.authorsData.authors,
      taste: cur.tasteData,
    })
    if (targetTags.length === 0) return
    setScoutingExpansion(true)
    void fetchExpansionAuthorsLive({
      targetTags,
      excludeAuthors: cur.authorsData.authors,
      knownTagKeys: Object.keys(cur.tasteData.tag_weights ?? {}),
      language: preferredLanguageRef.current,
      limit: 5,
    })
      .then((hits) => {
        setLiveExpansionHits(hits)
        if (hits.length === 0) showNotice("No new Open Library voices found right now — try again shortly")
      })
      .finally(() => setScoutingExpansion(false))
  }, [scoutingExpansion, model, showNotice])

  const handleChangePreferredLanguage = React.useCallback(
    (nextLang: EditionLanguage) => {
      const normalized = normalizeEditionLanguage(nextLang)
      const changed = normalized !== preferredLanguageRef.current
      preferredLanguageRef.current = normalized
      setPreferredLanguage(normalized)
      try {
        localStorage.setItem(PREFERRED_LANGUAGE_KEY, normalized)
      } catch {
        // Ignore storage errors
      }
      const label = getEditionLanguageOption(normalized).shortLabel
      const cur = latestStateRef.current
      const cleanedBooks = pruneUntouchedLiveBooks(cur.booksData.books)
      persistState({
        ...cur,
        booksData: {
          ...cur.booksData,
          updated_at: new Date().toISOString(),
          books: cleanedBooks,
        },
      })

      if (!changed) return
      const activeAuthors = cur.authorsData.authors.filter((a) => a.tier !== "muted")
      if (onboardingOpen || activeAuthors.length === 0) {
        showNotice(`Edition language set to ${label}`)
        return
      }

      const knownTags = Object.keys(cur.tasteData.tag_weights ?? {})
      setFetchingStatus(`Refreshing ${label} editions for ${activeAuthors.length} authors…`)
      showNotice(`Edition language switched to ${label} — refreshing live volumes…`)
      void fetchBooksForRoster(activeAuthors, knownTags, {
        maxPerAuthor: 3,
        todayIso: effectiveToday,
        language: normalized,
        onProgress: (done, total, name) => {
          setFetchingStatus(`Loading ${label} editions · ${name} (${done}/${total})`)
        },
        onBatch: (batch) => {
          const latest = latestStateRef.current
          const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, batch)
          if (addedCount > 0) {
            const snap = snapshotFor(merged, followsRef.current, latest.authorsData.authors)
            const syncedFollows = { ...followsRef.current, ...snap }
            followsRef.current = syncedFollows
            setFollows(syncedFollows)
            saveFollows(PROFILE_ID, syncedFollows)
            persistState({
              ...latest,
              booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
            })
          }
        },
      }).then(() => {
        setFetchingStatus(null)
        const latest = latestStateRef.current
        showNotice(`Updated shelves for ${label} (${latest.booksData.books.length} volumes)`)
      })
    },
    [onboardingOpen, effectiveToday, persistState, showNotice]
  )

  const handleRefreshCatalog = React.useCallback(() => {
    const active = latestStateRef.current.authorsData.authors.filter((a) => a.tier !== "muted")
    if (active.length === 0) return
    const knownTags = Object.keys(latestStateRef.current.tasteData.tag_weights ?? {})
    let totalAdded = 0
    setFetchingStatus(`Refreshing ${active.length} authors…`)
    void fetchBooksForRoster(active, knownTags, {
      maxPerAuthor: 3,
      todayIso: effectiveToday,
      language: preferredLanguageRef.current,
      onProgress: (done, total, name) => {
        setFetchingStatus(`Checking releases · ${name} (${done}/${total})`)
      },
      onBatch: (batch) => {
        const latest = latestStateRef.current
        const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, batch)
        if (addedCount > 0) {
          totalAdded += addedCount
          const snap = snapshotFor(merged, followsRef.current, latest.authorsData.authors)
          const syncedFollows = { ...followsRef.current, ...snap }
          followsRef.current = syncedFollows
          setFollows(syncedFollows)
          saveFollows(PROFILE_ID, syncedFollows)
          persistState({
            ...latest,
            booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
          })
        }
      },
    }).then(() => {
      setFetchingStatus(null)
      if (totalAdded > 0) {
        showNotice(`Discovered ${totalAdded} new ${totalAdded === 1 ? "volume" : "volumes"}`)
      } else {
        showNotice("All followed authors are up to date")
      }
    })
  }, [effectiveToday, persistState, showNotice])

  const handleLoadShowcase = React.useCallback(() => {
    const latestTaste = latestStateRef.current.tasteData
    const keepQuizTaste = (latestTaste.feedback_history?.length ?? 0) > 0
    persistState({
      authorsData: initialAuthors,
      booksData: initialBooks,
      tasteData: keepQuizTaste ? latestTaste : initialTaste,
    })
    try {
      localStorage.setItem(INITIATED_KEY, "showcase")
      localStorage.setItem(PROFILE_WIZARD_KEY, "done")
    } catch {
      // Ignore storage errors
    }
    setIsFirstLaunch(false)
    setBurstKey((k) => k + 1)
    showNotice("Loaded curated 22-book showcase library")
  }, [initialAuthors, initialBooks, initialTaste, persistState, showNotice])

  const handleChangeProfileName = React.useCallback(
    (nextName: string) => {
      profileNameRef.current = nextName
      setProfileName(nextName)
      try {
        localStorage.setItem(PROFILE_NAME_KEY, nextName)
      } catch {
        // Ignore storage errors
      }
      mirrorToLinkedFile(latestStateRef.current, followsRef.current, marginaliaRef.current, nextName)
    },
    [mirrorToLinkedFile]
  )

  const handleExportArchive = React.useCallback(() => {
    const payload = buildEnvelope(latestStateRef.current)
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    const nameSlug = payload.profile_name ? slugify(payload.profile_name) : ""
    a.href = url
    a.download = nameSlug
      ? `emberglass-${nameSlug}-profile-${effectiveToday}.json`
      : `emberglass-profile-${effectiveToday}.json`
    a.click()
    URL.revokeObjectURL(url)
    try {
      localStorage.setItem(SAVE_NUDGE_DISMISSED_KEY, "1")
    } catch {
      // Ignore errors
    }
    setSaveNudgeDismissed(true)
    showNotice("Downloaded local profile backup")
  }, [buildEnvelope, effectiveToday, showNotice])

  const applyMemoryEnvelope = React.useCallback(
    (env: MemoryFileEnvelope) => {
      if (env.profile_name !== undefined) {
        profileNameRef.current = env.profile_name
        setProfileName(env.profile_name)
        try {
          localStorage.setItem(PROFILE_NAME_KEY, env.profile_name)
        } catch {
          // Ignore errors
        }
      }
      if (env.preferred_language) {
        const nextLang = normalizeEditionLanguage(env.preferred_language)
        preferredLanguageRef.current = nextLang
        setPreferredLanguage(nextLang)
        try {
          localStorage.setItem(PREFERRED_LANGUAGE_KEY, nextLang)
        } catch {
          // Ignore errors
        }
      }
      if (env.follows) {
        followsRef.current = env.follows
        setFollows(env.follows)
        saveFollows(PROFILE_ID, env.follows)
      }
      if (env.marginalia) {
        marginaliaRef.current = env.marginalia
        setMarginalia(env.marginalia)
        try {
          localStorage.setItem(MARGINALIA_KEY, JSON.stringify(env.marginalia))
        } catch {
          // Ignore errors
        }
      }
      if (env.custom_brews) {
        customBrewsRef.current = env.custom_brews
        setCustomBrews(env.custom_brews)
        try {
          localStorage.setItem(CUSTOM_BREWS_KEY, JSON.stringify(env.custom_brews))
        } catch {
          // Ignore errors
        }
      }
      persistState(env.state)
      try {
        localStorage.setItem(INITIATED_KEY, "custom")
        localStorage.setItem(PROFILE_WIZARD_KEY, "done")
        localStorage.setItem(SAVE_NUDGE_DISMISSED_KEY, "1")
        if (env.catalog_fingerprint) localStorage.setItem(CATALOG_FP_KEY, env.catalog_fingerprint)
      } catch {
        // Ignore errors
      }
      setSaveNudgeDismissed(true)
      setIsFirstLaunch(false)
      setOnboardingOpen(false)
    },
    [persistState]
  )

  const handleImportArchive = React.useCallback(
    (file: File) => {
      const reader = new FileReader()
      reader.onload = () => {
        const env = parseMemoryEnvelope(String(reader.result ?? ""), "emberglass")
        if (!env) {
          showNotice("Could not parse memory file JSON")
          return
        }
        applyMemoryEnvelope(env)
        showNotice("Loaded local memory file")
      }
      reader.readAsText(file)
    },
    [applyMemoryEnvelope, showNotice]
  )

  const handleLinkNewMemoryFile = React.useCallback(() => {
    void linkNewMemoryFile("emberglass", buildEnvelope(latestStateRef.current)).then((handle) => {
      if (!handle) return
      fileHandleRef.current = handle
      setLinkedFileName(handle.name)
      setLinkedFileNeedsReconnect(false)
      setSaveNudgeDismissed(true)
      try {
        localStorage.setItem(SAVE_NUDGE_DISMISSED_KEY, "1")
      } catch {
        // Ignore errors
      }
      showNotice(`Linked auto-saving memory file: ${handle.name}`)
    })
  }, [buildEnvelope, showNotice])

  const handleOpenMemoryFile = React.useCallback(() => {
    void openLinkedMemoryFile("emberglass").then((res) => {
      if (!res) return
      fileHandleRef.current = res.handle
      setLinkedFileName(res.handle.name)
      setLinkedFileNeedsReconnect(false)
      applyMemoryEnvelope(res.envelope)
      showNotice(`Loaded & linked ${res.handle.name}`)
    })
  }, [applyMemoryEnvelope, showNotice])

  const handleReconnectMemoryFile = React.useCallback(() => {
    const handle = fileHandleRef.current
    if (!handle) return
    void writeEnvelopeToHandle(handle, buildEnvelope(latestStateRef.current), true).then((ok) => {
      if (ok) {
        setLinkedFileNeedsReconnect(false)
        showNotice(`Auto-save resumed on ${handle.name}`)
      }
    })
  }, [buildEnvelope, showNotice])

  const handleUnlinkMemoryFile = React.useCallback(() => {
    fileHandleRef.current = null
    setLinkedFileName(null)
    setLinkedFileNeedsReconnect(false)
    void clearStoredFileHandle("emberglass")
    showNotice("Unlinked local disk file (browser storage remains active)")
  }, [showNotice])

  const handleMergeUpstreamCatalog = React.useCallback(() => {
    const initiatedMode = typeof window !== "undefined" ? localStorage.getItem(INITIATED_KEY) : null
    const includeNewStarterBooks = initiatedMode !== "custom"
    const merged = mergeCatalogUpdateSafely(latestStateRef.current, upstreamSnapshot, {
      includeNewStarterBooks,
    })
    persistState(merged)
    try {
      localStorage.setItem(CATALOG_FP_KEY, upstreamCatalogFp)
    } catch {
      // Ignore storage errors
    }
    setPendingUpdate(null)
    showNotice("Merged archive updates while keeping all your ratings, authors & notes")
  }, [upstreamSnapshot, upstreamCatalogFp, persistState, showNotice])

  const handleDismissUpstreamUpdate = React.useCallback(() => {
    try {
      localStorage.setItem(CATALOG_FP_KEY, upstreamCatalogFp)
    } catch {
      // Ignore storage errors
    }
    setPendingUpdate(null)
    showNotice("Kept your library untouched")
  }, [upstreamCatalogFp, showNotice])

  const handleTriggerBurst = React.useCallback(() => {
    setBurstKey((k) => k + 1)
  }, [])

  const handleMixInCrucible = React.useCallback((book: ScoredBook) => {
    setCrucibleSeedBookId(book.id)
    setCrucibleSessionKey((k) => k + 1)
    setActiveChapter("crucible")
    setBurstKey((k) => k + 1)
  }, [])

  const handleConsumeCrucibleSeed = React.useCallback(() => {
    setCrucibleSeedBookId(null)
  }, [])

  const handleBrewThemeChange = React.useCallback((primary: string, secondary: string) => {
    setCrucibleColors((prev) =>
      prev.primary === primary && prev.secondary === secondary ? prev : { primary, secondary }
    )
  }, [])

  const handleAddDiscoveredBook = React.useCallback(
    (rec: BookRecord) => {
      const latest = latestStateRef.current
      const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, [rec])
      if (addedCount > 0) {
        persistState({
          ...latest,
          booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
        })
        setBurstKey((k) => k + 1)
        showNotice(`Added "${rec.title}" to your library`)
      } else {
        showNotice(`"${rec.title}" is already in your library`)
      }
    },
    [persistState, showNotice]
  )

  const handleSaveCustomBrew = React.useCallback(
    (brew: SavedCrucibleBrew) => {
      setCustomBrews((prev) => {
        if (prev.some((b) => b.id === brew.id)) return prev
        const next = [brew, ...prev].slice(0, 6)
        customBrewsRef.current = next
        try {
          localStorage.setItem(CUSTOM_BREWS_KEY, JSON.stringify(next))
        } catch {
          // Ignore storage errors
        }
        mirrorToLinkedFile(latestStateRef.current)
        return next
      })
      showNotice(`Pinned mix: ${brew.label}`)
    },
    [mirrorToLinkedFile, showNotice]
  )

  const handleDeleteCustomBrew = React.useCallback(
    (brewId: string) => {
      setCustomBrews((prev) => {
        const next = prev.filter((b) => b.id !== brewId)
        customBrewsRef.current = next
        try {
          localStorage.setItem(CUSTOM_BREWS_KEY, JSON.stringify(next))
        } catch {
          // Ignore storage errors
        }
        mirrorToLinkedFile(latestStateRef.current)
        return next
      })
    },
    [mirrorToLinkedFile]
  )

  const openAuthorsSetup = React.useCallback(() => {
    setIsFirstLaunch(false)
    setCanCloseOnboarding(true)
    setOnboardingSessionKey((k) => k + 1)
    setOnboardingOpen(true)
  }, [])

  const loupeActive = loupePinned || shiftHeld
  const sealedCount = React.useMemo(
    () => scoredBooks.filter((b) => b.user_signal === "liked").length,
    [scoredBooks]
  )
  const readingCount = React.useMemo(
    () => scoredBooks.filter((b) => b.reading_status === "reading").length,
    [scoredBooks]
  )

  // Compute live dynamic weather & dual hearth colors from the active book or Crucible brew
  const effectiveWeather = React.useMemo<WeatherPreset>(() => {
    if (atmosphere === "rain") return "rain"
    if (atmosphere === "embers") return "dragonfire"
    if (atmosphere === "moonlight") return "moonlight"
    if (activeChapter === "crucible") return "crucible"
    if (activeChapter === "quiz") return "hearth"
    return deriveWeatherForBook(spotlightBook ?? scoredBooks[0] ?? null)
  }, [atmosphere, activeChapter, spotlightBook, scoredBooks])

  const canvasColors = React.useMemo(() => {
    if (activeChapter === "crucible") {
      return crucibleColors
    }
    const leadBook = spotlightBook ?? scoredBooks[0] ?? null
    const primary = getPrimarySubgenre(leadBook?.tags).style.hex
    const secondary =
      effectiveWeather === "moonlight"
        ? "#8a3c64"
        : effectiveWeather === "rain"
          ? "#3b4e68"
          : "#8c1d28"
    return { primary, secondary }
  }, [activeChapter, crucibleColors, spotlightBook, scoredBooks, effectiveWeather])

  return (
    <div className="eg-shell">
      {/* Silent 60fps Dynamic Reactive Weather, Rolling Mist & Lantern Canvas */}
      <SanctumCanvas
        weather={effectiveWeather}
        still={atmosphere === "still"}
        accentHex={canvasColors.primary}
        secondaryHex={canvasColors.secondary}
        burstKey={burstKey}
        vortexActive={activeChapter === "crucible"}
      />

      {/* Deep Mystical Shadow Vignette & Soft Ground-Fog Veil */}
      <div aria-hidden="true" className="eg-mist-vignette" />

      {/* Full-Bleed Floating Dark-Brass Top Bar */}
      <FloatingTopbar
        activeChapter={activeChapter}
        onSelectChapter={setActiveChapter}
        atmosphere={atmosphere}
        effectiveWeather={effectiveWeather}
        onCycleAtmosphere={handleCycleAtmosphere}
        loupeActive={loupeActive}
        onToggleLoupe={() => setLoupePinned((v) => !v)}
        onOpenSearch={() => setPaletteOpen(true)}
        savedCount={sealedCount}
        readingCount={readingCount}
        profileName={profileName}
        onChangeProfileName={handleChangeProfileName}
        linkedFileName={linkedFileName}
        linkedFileNeedsReconnect={linkedFileNeedsReconnect}
        supportsDiskMemory={diskSupported}
        onLinkNewMemoryFile={handleLinkNewMemoryFile}
        onOpenMemoryFile={handleOpenMemoryFile}
        onReconnectMemoryFile={handleReconnectMemoryFile}
        onUnlinkMemoryFile={handleUnlinkMemoryFile}
        onExportArchive={handleExportArchive}
        onImportArchive={handleImportArchive}
        onOpenWelcomeWizard={() => {
          setIsFirstLaunch(true)
          setCanCloseOnboarding(true)
          setOnboardingSessionKey((k) => k + 1)
          setOnboardingOpen(true)
        }}
      />

      {/* Opt-In Catalog Update Banner */}
      {pendingUpdate && (
        <div
          role="region"
          aria-label="Catalog update available"
          className="fixed top-20 right-5 z-50 flex max-w-md flex-col gap-2.5 rounded border border-[#cfa15a]/55 bg-[#14100f]/96 p-3.5 shadow-2xl backdrop-blur-sm"
        >
          <div className="font-mono text-[10px] tracking-[0.16em] text-[#d8863c] uppercase">
            New Catalog Update Available
          </div>
          <p className="text-xs leading-relaxed text-[#dfd4c2]">
            {pendingUpdate.newBooksForUser + pendingUpdate.newStarterBooks > 0
              ? `${pendingUpdate.newBooksForUser + pendingUpdate.newStarterBooks} new releases`
              : "Updated release dates & awards"}{" "}
            available. Merge catalog updates while preserving all your ratings, saved books, authors &amp; notes?
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleMergeUpstreamCatalog}
              className="cursor-pointer rounded border border-[#d8863c]/75 bg-[#2a1a11] px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#f5ebd8] uppercase hover:bg-[#382316]"
            >
              Merge &amp; Keep Memory
            </button>
            <button
              type="button"
              onClick={handleDismissUpstreamUpdate}
              className="cursor-pointer rounded border border-[#b69872]/25 px-3 py-1 font-mono text-[10px] tracking-wider text-[#a69b89] uppercase hover:text-[#f3e8d6]"
            >
              Keep As-Is
            </button>
          </div>
        </div>
      )}

      {/* Main Active Full-Bleed View */}
      <main className="eg-stage-main">
        {/* Visible Dismissible Save-Profile Nudge (shown when no local backup file is linked yet) */}
        {handleChecked && !onboardingOpen && !linkedFileName && !saveNudgeDismissed && (
          <div
            role="region"
            aria-label="Profile backup reminder"
            className="mx-auto mb-3 max-w-[1380px] px-5 sm:px-9 lg:px-12"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d8863c]/45 bg-gradient-to-r from-[#23150e]/95 via-[#181110]/95 to-[#161012]/95 px-4 py-2.5 shadow-xl backdrop-blur-sm">
              <div className="flex min-w-0 items-center gap-2.5 text-xs text-[#ebd8ba]">
                <span className="size-2 shrink-0 animate-pulse rounded-full bg-[#e6a04c]" />
                <span>
                  <strong className="font-semibold text-[#f8ebd4]">Save your profile locally:</strong>{" "}
                  Link an auto-saving file or download a backup so your authors, ratings, and Taste Quiz stay yours across
                  visits &amp; updates.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsFirstLaunch(true)
                    setCanCloseOnboarding(true)
                    setOnboardingSessionKey((k) => k + 1)
                    setOnboardingOpen(true)
                  }}
                  className="cursor-pointer rounded border border-[#d8863c]/80 bg-[#321e13] px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#f9ebd4] uppercase transition-colors hover:border-[#f0c784] hover:bg-[#412617]"
                >
                  Create Profile &amp; Quiz
                </button>
                <button
                  type="button"
                  onClick={diskSupported ? handleLinkNewMemoryFile : handleExportArchive}
                  className="cursor-pointer rounded border border-[#cfa15a]/45 bg-[#191311] px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#e8d2ad] uppercase transition-colors hover:border-[#e6b669] hover:text-white"
                >
                  {diskSupported ? "Link Save File" : "Download Backup"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaveNudgeDismissed(true)
                    try {
                      localStorage.setItem(SAVE_NUDGE_DISMISSED_KEY, "1")
                    } catch {
                      // Ignore errors
                    }
                  }}
                  aria-label="Dismiss save reminder"
                  className="cursor-pointer rounded px-1.5 py-0.5 font-mono text-xs text-[#9b907f] hover:text-white"
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        )}

        {activeChapter === "library" &&
          (libraryView === "stage" ? (
            <CinematicStage
              books={scoredBooks}
              taste={tasteData}
              follows={follows}
              authorResolver={authorResolver}
              wyrmStirKey={wyrmStirKey}
              onSpotlightChange={setSpotlightBook}
              onOpenBook={(b) => setSpreadBookId(b.id)}
              onHoverBookId={setHoveredBookId}
              onToggleSeal={handleToggleSeal}
              onChangeStatus={handleChangeStatus}
              onRate={handleRate}
              onMixInCrucible={handleMixInCrucible}
              onTriggerBurst={handleTriggerBurst}
              onSwitchToGrid={() => setLibraryView("grid")}
              onOpenInitiation={openAuthorsSetup}
            />
          ) : (
            <HouseAlcovesGallery
              books={scoredBooks}
              taste={tasteData}
              follows={follows}
              authorResolver={authorResolver}
              onOpenBook={(b) => setSpreadBookId(b.id)}
              onHoverBookId={setHoveredBookId}
              onToggleSeal={handleToggleSeal}
              onChangeStatus={handleChangeStatus}
              onSwitchToStage={() => setLibraryView("stage")}
              onOpenInitiation={openAuthorsSetup}
            />
          ))}

        {activeChapter === "crucible" && (
          <ScryingCrucible
            key={crucibleSessionKey}
            books={scoredBooks}
            taste={tasteData}
            todayIso={todayIso}
            preferredLanguage={preferredLanguage}
            seedBookId={crucibleSeedBookId}
            customBrews={customBrews}
            onSaveCustomBrew={handleSaveCustomBrew}
            onDeleteCustomBrew={handleDeleteCustomBrew}
            onConsumeSeedBook={handleConsumeCrucibleSeed}
            onOpenBook={(b) => setSpreadBookId(b.id)}
            onOpenBookById={(id) => setSpreadBookId(id)}
            onHoverBookId={setHoveredBookId}
            onToggleSeal={handleToggleSeal}
            onAddDiscoveredBook={handleAddDiscoveredBook}
            onBrewThemeChange={handleBrewThemeChange}
            onTriggerBurst={handleTriggerBurst}
          />
        )}

        {activeChapter === "quiz" && (
          <CorrespondenceTable
            books={scoredBooks}
            model={model}
            taste={tasteData}
            todayIso={todayIso}
            onRecordMatchup={handleRecordMatchup}
            onOpenBook={(b) => setSpreadBookId(b.id)}
          />
        )}

        {activeChapter === "authors" && (
          <ArchiveLedger
            books={scoredBooks}
            authors={authorsData.authors}
            taste={tasteData}
            follows={follows}
            marginalia={marginalia}
            fetchingStatus={fetchingStatus}
            preferredLanguage={preferredLanguage}
            linkedFileName={linkedFileName}
            linkedFileNeedsReconnect={linkedFileNeedsReconnect}
            supportsDiskMemory={diskSupported}
            expansionSuggestions={expansionSuggestions}
            liveExpansionHits={liveExpansionHits}
            scoutingExpansion={scoutingExpansion}
            onOpenBook={(b) => setSpreadBookId(b.id)}
            onChangeStatus={handleChangeStatus}
            onToggleSeal={handleToggleSeal}
            onToggleFollowAuthor={handleToggleFollowAuthor}
            onAddAuthor={handleAddAuthorLive}
            onMoveAuthor={handleMoveAuthor}
            onRemoveAuthor={handleRemoveAuthor}
            onDismissSuggestion={handleDismissSuggestion}
            onScoutLiveExpansion={handleScoutLiveExpansion}
            onChangePreferredLanguage={handleChangePreferredLanguage}
            onRefreshCatalog={handleRefreshCatalog}
            onOpenInitiation={openAuthorsSetup}
            onResetShowcase={handleLoadShowcase}
            onLinkNewMemoryFile={handleLinkNewMemoryFile}
            onOpenMemoryFile={handleOpenMemoryFile}
            onReconnectMemoryFile={handleReconnectMemoryFile}
            onUnlinkMemoryFile={handleUnlinkMemoryFile}
            onMergeUpstreamCatalog={handleMergeUpstreamCatalog}
            onImportArchive={handleImportArchive}
            onExportArchive={handleExportArchive}
          />
        )}
      </main>

      {/* Full-Screen Hinged Two-Page Book Reader */}
      <TwoPageSpread
        book={spreadBook}
        allBooks={scoredBooks}
        authors={authorsData.authors}
        taste={tasteData}
        follows={follows}
        marginalia={marginalia}
        onClose={() => setSpreadBookId(null)}
        onNavigateBook={(id) => setSpreadBookId(id)}
        onToggleSeal={handleToggleSeal}
        onChangeStatus={handleChangeStatus}
        onRate={handleRate}
        onSaveMarginalia={handleSaveMarginalia}
        onToggleFollowAuthor={handleToggleFollowAuthor}
        onToggleFollowSeries={handleToggleFollowSeries}
        onMixInCrucible={handleMixInCrucible}
      />

      {/* Smoked-Brass Scrying Loupe (Shift or Rail Toggle) */}
      <ScryingLoupe active={loupeActive} book={hoveredBook} taste={tasteData} />

      {/* First-Boot 3-Step Guided Setup (Profile & Save -> Taste Quiz -> Authors) */}
      <AuthorOnboarding
        key={onboardingSessionKey}
        open={onboardingOpen}
        isFirstLaunch={isFirstLaunch}
        canClose={canCloseOnboarding}
        knownTagKeys={Object.keys(tasteData.tag_weights ?? {})}
        taste={tasteData}
        existingAuthors={authorsData.authors}
        catalogAuthors={initialAuthors.authors}
        profileName={profileName}
        preferredLanguage={preferredLanguage}
        linkedFileName={linkedFileName}
        supportsDiskMemory={diskSupported}
        onChangeProfileName={handleChangeProfileName}
        onChangePreferredLanguage={handleChangePreferredLanguage}
        onLinkNewMemoryFile={handleLinkNewMemoryFile}
        onOpenMemoryFile={handleOpenMemoryFile}
        onImportArchive={handleImportArchive}
        onExportArchive={handleExportArchive}
        onRecordMatchup={handleRecordMatchup}
        onOpenChange={(nextOpen) => {
          setOnboardingOpen(nextOpen)
          if (!nextOpen) {
            try {
              localStorage.setItem(PROFILE_WIZARD_KEY, "done")
            } catch {
              // Ignore errors
            }
          }
        }}
        onComplete={handleCompleteOnboarding}
        onLoadShowcase={handleLoadShowcase}
      />

      {/* Quick Index Palette (Ctrl+K) */}
      <SanctumPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        books={scoredBooks}
        onSelectBook={(id) => setSpreadBookId(id)}
        onMixInCrucible={handleMixInCrucible}
        onSelectChapter={setActiveChapter}
        onToggleLoupe={() => setLoupePinned((v) => !v)}
        onOpenInitiation={openAuthorsSetup}
      />

      {/* Rating Prompt when flipping a book to Read */}
      <RatePrompt
        book={ratePromptBook}
        taste={tasteData}
        model={model}
        onRate={handleRate}
        onTriggerBurst={handleTriggerBurst}
        onClose={() => setRatePromptBookId(null)}
      />

      {/* Release-Day Wax-Sealed Parcel Delivery */}
      <LaunchSequence
        books={scoredBooks}
        todayIso={todayIso}
        onOpenBook={(b) => setSpreadBookId(b.id)}
        onWantToRead={(b) => handleChangeStatus(b.id, "want")}
      />

      {/* Live Fetch Progress Whisper */}
      {fetchingStatus && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-20 z-90 flex items-center gap-2.5 rounded border border-[#d8863c]/55 bg-[#15100e]/95 px-4 py-2 font-mono text-[11px] text-[#f3d39b] shadow-2xl md:bottom-5"
        >
          <span className="size-2 animate-pulse rounded-full bg-[#d8863c]" />
          <span>{fetchingStatus}</span>
        </div>
      )}

      {/* Quiet Dark-Vellum Status Whisper */}
      {notice && !fetchingStatus && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-20 z-90 rounded border border-[#cfa15a]/45 bg-[#120e0f]/95 px-4 py-2 font-mono text-[11px] text-[#f0dec0] shadow-2xl md:bottom-5"
        >
          {notice}
        </div>
      )}
    </div>
  )
}
