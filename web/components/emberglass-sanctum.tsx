"use client"

import * as React from "react"
import type {
  Author,
  AuthorTier,
  AuthorsData,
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
  recordRating,
} from "@/lib/signals"
import {
  fetchBooksForAuthor,
  fetchBooksForRoster,
  mergeFetchedBooks,
} from "@/lib/live-catalog"
import {
  EMPTY_FOLLOWS,
  type FollowState,
  loadFollows,
  makeAuthorResolver,
  saveFollows,
  toggleAuthor,
  toggleSeries,
} from "@/lib/follows"
import type { AtmosphereMode, SanctumChapter } from "@/lib/tonal-profile"
import { IronBookmarkRail } from "./iron-bookmark-rail"
import { HouseAlcovesGallery } from "./house-alcoves-gallery"
import { TwoPageSpread } from "./two-page-spread"
import { RunicAstrolabe } from "./runic-astrolabe"
import { CorrespondenceTable } from "./correspondence-table"
import { ArchiveLedger } from "./archive-ledger"
import { ScryingLoupe } from "./scrying-loupe"
import { AuthorOnboarding } from "./author-onboarding"
import { SanctumPalette } from "./sanctum-palette"
import { RatePrompt } from "./rate-prompt"
import { LaunchSequence } from "./launch-sequence"

const STATE_KEY = "emberglass_state_v1"
const INITIATED_KEY = "emberglass_initiated_v1"
const MARGINALIA_KEY = "emberglass_marginalia_v1"
const ATMO_KEY = "emberglass_atmosphere_v1"
const PROFILE_ID = "default"

const ATMO_ORDER: AtmosphereMode[] = ["rain", "embers", "moonlight", "still"]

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
  const [atmosphere, setAtmosphere] = React.useState<AtmosphereMode>("rain")
  const [todayIso, setTodayIso] = React.useState<string | null>(null)

  const [activeChapter, setActiveChapter] = React.useState<SanctumChapter>("alcoves")
  const [spreadBookId, setSpreadBookId] = React.useState<string | null>(null)
  const [hoveredBookId, setHoveredBookId] = React.useState<string | null>(null)
  const [loupePinned, setLoupePinned] = React.useState(false)
  const [shiftHeld, setShiftHeld] = React.useState(false)
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const [onboardingOpen, setOnboardingOpen] = React.useState(false)
  const [isFirstLaunch, setIsFirstLaunch] = React.useState(false)
  const [ratePromptBookId, setRatePromptBookId] = React.useState<string | null>(null)
  const [wyrmStirKey, setWyrmStirKey] = React.useState(0)
  const [fetchingStatus, setFetchingStatus] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)

  const latestStateRef = React.useRef<SignalState>({ authorsData, booksData, tasteData })
  React.useEffect(() => {
    latestStateRef.current = { authorsData, booksData, tasteData }
  }, [authorsData, booksData, tasteData])

  const noticeTimerRef = React.useRef<number | null>(null)
  const showNotice = React.useCallback((msg: string) => {
    setNotice(msg)
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2600)
  }, [])

  // Hydrate persisted browser state and trigger boot-first 20-Author Initiation on fresh visit
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTodayIso(localIsoDate())
    try {
      const rawState = localStorage.getItem(STATE_KEY)
      if (rawState) {
        const parsed = JSON.parse(rawState) as Partial<SignalState>
        if (parsed.authorsData?.authors) setAuthorsData(parsed.authorsData)
        if (parsed.booksData?.books) setBooksData(parsed.booksData)
        if (parsed.tasteData?.tag_weights) setTasteData(parsed.tasteData)
      }
      setFollows(loadFollows(PROFILE_ID))
      const rawMarg = localStorage.getItem(MARGINALIA_KEY)
      if (rawMarg) {
        const parsedMarg = JSON.parse(rawMarg)
        if (parsedMarg && typeof parsedMarg === "object" && !Array.isArray(parsedMarg)) {
          setMarginalia(parsedMarg as Record<string, string>)
        }
      }
      const rawAtmo = localStorage.getItem(ATMO_KEY) as AtmosphereMode | null
      if (rawAtmo && ATMO_ORDER.includes(rawAtmo)) setAtmosphere(rawAtmo)

      if (!localStorage.getItem(INITIATED_KEY)) {
        setIsFirstLaunch(true)
        setOnboardingOpen(true)
      }
    } catch {
      // Ignore storage failures and stay on initial static catalog
    }
  }, [])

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

  const persistState = React.useCallback((next: SignalState) => {
    latestStateRef.current = next
    setAuthorsData(next.authorsData)
    setBooksData(next.booksData)
    setTasteData(next.tasteData)
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage quota errors
    }
  }, [])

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
        showNotice(`Wax-sealed "${target.title}"`)
      } else {
        showNotice(`Removed wax seal from "${target.title}"`)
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
      showNotice(`Sealed preference: ${winnerTitle}`)
    },
    [currentSignalState, effectiveToday, persistState, showNotice]
  )

  const handleSaveMarginalia = React.useCallback((bookId: string, text: string) => {
    setMarginalia((prev) => {
      const next = { ...prev, [bookId]: text }
      try {
        localStorage.setItem(MARGINALIA_KEY, JSON.stringify(next))
      } catch {
        // Ignore quota errors
      }
      return next
    })
  }, [])

  const handleToggleFollowAuthor = React.useCallback(
    (authorId: string) => {
      setFollows((prev) => {
        const next = toggleAuthor(prev, authorId, booksData.books, effectiveToday, authorsData.authors)
        saveFollows(PROFILE_ID, next)
        return next
      })
    },
    [booksData.books, authorsData.authors, effectiveToday]
  )

  const handleToggleFollowSeries = React.useCallback(
    (seriesName: string) => {
      setFollows((prev) => {
        const next = toggleSeries(prev, seriesName, booksData.books, effectiveToday, authorsData.authors)
        saveFollows(PROFILE_ID, next)
        return next
      })
    },
    [booksData.books, authorsData.authors, effectiveToday]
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
      const nextAuthors: AuthorsData = {
        ...authorsData,
        updated_at: new Date().toISOString(),
        authors: picked,
      }
      const pickedIds = new Set(picked.map((a) => a.id))
      const nextBooks: BooksData = resetBooks
        ? {
            ...booksData,
            updated_at: new Date().toISOString(),
            books: initialBooks.books.filter((b) => b.author_id && pickedIds.has(b.author_id)),
          }
        : booksData

      persistState({ authorsData: nextAuthors, booksData: nextBooks, tasteData })
      let nextFollows = EMPTY_FOLLOWS
      for (const a of picked) {
        nextFollows = toggleAuthor(nextFollows, a.id, nextBooks.books, effectiveToday, picked)
      }
      setFollows(nextFollows)
      saveFollows(PROFILE_ID, nextFollows)

      try {
        localStorage.setItem(INITIATED_KEY, "custom")
      } catch {
        // Ignore storage errors
      }
      setIsFirstLaunch(false)
      showNotice(`Inscribed ${picked.length} authors — fetching live catalog...`)

      // Immediately fetch real books & covers for all newly inscribed authors
      const knownTags = Object.keys(tasteData.tag_weights ?? {})
      setFetchingStatus(`Fetching books for ${picked.length} authors…`)
      void fetchBooksForRoster(picked, knownTags, {
        maxPerAuthor: 3,
        todayIso: effectiveToday,
        onProgress: (done, total, name) => {
          setFetchingStatus(`Scouring Open Library & Apple Books · ${name} (${done}/${total})`)
        },
      }).then((fetched) => {
        setFetchingStatus(null)
        const latest = latestStateRef.current
        const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, fetched)
        if (addedCount > 0) {
          persistState({
            ...latest,
            booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
          })
          showNotice(`Shelved ${addedCount} live ${addedCount === 1 ? "volume" : "volumes"} for your roster`)
        } else {
          showNotice(`Roster ready (${latest.booksData.books.length} volumes on shelves)`)
        }
      })
    },
    [authorsData, booksData, initialBooks.books, tasteData, effectiveToday, persistState, showNotice]
  )

  const handleAddAuthorLive = React.useCallback(
    (name: string, tier: AuthorTier, tags?: string[]) => {
      const clean = name.trim()
      if (!clean) return
      const res = recordAddAuthor(latestStateRef.current, { name: clean, tier, tags }, effectiveToday)
      const aid = slugify(clean)
      if (res.entry) {
        persistState(res.state)
        setFollows((prev) => {
          const next = toggleAuthor(prev, aid, res.state.booksData.books, effectiveToday, res.state.authorsData.authors)
          saveFollows(PROFILE_ID, next)
          return next
        })
      }
      const knownTags = Object.keys(latestStateRef.current.tasteData.tag_weights ?? {})
      setFetchingStatus(`Fetching books for ${clean}…`)
      void fetchBooksForAuthor(clean, {
        knownTagKeys: knownTags,
        authorId: aid,
        tier,
        fallbackTags: tags,
        maxBooks: 4,
        todayIso: effectiveToday,
      }).then((fetched) => {
        setFetchingStatus(null)
        const latest = latestStateRef.current
        const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, fetched)
        if (addedCount > 0) {
          persistState({
            ...latest,
            booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
          })
          showNotice(`Added ${clean} · fetched ${addedCount} ${addedCount === 1 ? "volume" : "volumes"}`)
        } else {
          showNotice(res.entry ? `Added ${clean} to roster` : `${clean} is already up to date`)
        }
      })
    },
    [effectiveToday, persistState, showNotice]
  )

  const handleRefreshCatalog = React.useCallback(() => {
    const active = latestStateRef.current.authorsData.authors.filter((a) => a.tier !== "muted")
    if (active.length === 0) return
    const knownTags = Object.keys(latestStateRef.current.tasteData.tag_weights ?? {})
    setFetchingStatus(`Refreshing ${active.length} authors…`)
    void fetchBooksForRoster(active, knownTags, {
      maxPerAuthor: 3,
      todayIso: effectiveToday,
      onProgress: (done, total, name) => {
        setFetchingStatus(`Checking releases · ${name} (${done}/${total})`)
      },
    }).then((fetched) => {
      setFetchingStatus(null)
      const latest = latestStateRef.current
      const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, fetched)
      if (addedCount > 0) {
        persistState({
          ...latest,
          booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
        })
        showNotice(`Discovered ${addedCount} new ${addedCount === 1 ? "volume" : "volumes"}`)
      } else {
        showNotice("All followed authors are up to date")
      }
    })
  }, [effectiveToday, persistState, showNotice])

  const handleLoadShowcase = React.useCallback(() => {
    persistState({
      authorsData: initialAuthors,
      booksData: initialBooks,
      tasteData: initialTaste,
    })
    try {
      localStorage.setItem(INITIATED_KEY, "showcase")
    } catch {
      // Ignore storage errors
    }
    setIsFirstLaunch(false)
    showNotice("Loaded curated 22-volume showcase archive")
  }, [initialAuthors, initialBooks, initialTaste, persistState, showNotice])

  const handleExportArchive = React.useCallback(() => {
    const payload = {
      exported_at: new Date().toISOString(),
      state: { authorsData, booksData, tasteData },
      follows,
      marginalia,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `emberglass-archive-${effectiveToday}.json`
    a.click()
    URL.revokeObjectURL(url)
    showNotice("Exported local archive JSON")
  }, [authorsData, booksData, tasteData, follows, marginalia, effectiveToday, showNotice])

  const handleImportArchive = React.useCallback(
    (file: File) => {
      const reader = new FileReader()
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result ?? "")) as {
            state?: SignalState
            follows?: FollowState
            marginalia?: Record<string, string>
          }
          if (parsed.state?.booksData && parsed.state?.authorsData && parsed.state?.tasteData) {
            persistState(parsed.state)
          }
          if (parsed.follows) {
            setFollows(parsed.follows)
            saveFollows(PROFILE_ID, parsed.follows)
          }
          if (parsed.marginalia) {
            setMarginalia(parsed.marginalia)
            localStorage.setItem(MARGINALIA_KEY, JSON.stringify(parsed.marginalia))
          }
          localStorage.setItem(INITIATED_KEY, "custom")
          showNotice("Restored archive backup")
        } catch {
          showNotice("Could not parse archive JSON")
        }
      }
      reader.readAsText(file)
    },
    [persistState, showNotice]
  )

  const loupeActive = loupePinned || shiftHeld
  const sealedCount = React.useMemo(
    () => scoredBooks.filter((b) => b.user_signal === "liked").length,
    [scoredBooks]
  )
  const readingCount = React.useMemo(
    () => scoredBooks.filter((b) => b.reading_status === "reading").length,
    [scoredBooks]
  )

  return (
    <div className="eg-shell">
      {/* Silent Chiaroscuro Atmospheric Layer */}
      <div aria-hidden="true" className="eg-atmosphere">
        {atmosphere === "rain" && <div className="eg-atmo-rain" />}
        {atmosphere === "embers" && <div className="eg-atmo-embers" />}
        {atmosphere === "moonlight" && <div className="eg-atmo-moonlight" />}
      </div>

      {/* Narrow Left Wrought-Iron Bookmark Rail */}
      <IronBookmarkRail
        activeChapter={activeChapter}
        onSelectChapter={setActiveChapter}
        loupeActive={loupeActive}
        onToggleLoupe={() => setLoupePinned((v) => !v)}
        atmosphere={atmosphere}
        onCycleAtmosphere={handleCycleAtmosphere}
        onOpenSearch={() => setPaletteOpen(true)}
        wyrmStirKey={wyrmStirKey}
        sealedCount={sealedCount}
        readingCount={readingCount}
      />

      {/* Main Active Chapter Canvas */}
      <main className="eg-stage-main">
        {activeChapter === "alcoves" && (
          <HouseAlcovesGallery
            books={scoredBooks}
            taste={tasteData}
            follows={follows}
            authorResolver={authorResolver}
            onOpenBook={(b) => setSpreadBookId(b.id)}
            onHoverBookId={setHoveredBookId}
            onToggleSeal={handleToggleSeal}
            onChangeStatus={handleChangeStatus}
            onOpenInitiation={() => {
              setIsFirstLaunch(false)
              setOnboardingOpen(true)
            }}
          />
        )}

        {activeChapter === "astrolabe" && (
          <RunicAstrolabe
            books={scoredBooks}
            taste={tasteData}
            onOpenBook={(b) => setSpreadBookId(b.id)}
            onHoverBookId={setHoveredBookId}
          />
        )}

        {activeChapter === "correspondence" && (
          <CorrespondenceTable
            books={scoredBooks}
            model={model}
            taste={tasteData}
            todayIso={todayIso}
            onRecordMatchup={handleRecordMatchup}
            onOpenBook={(b) => setSpreadBookId(b.id)}
          />
        )}

        {activeChapter === "ledger" && (
          <ArchiveLedger
            books={scoredBooks}
            authors={authorsData.authors}
            taste={tasteData}
            follows={follows}
            marginalia={marginalia}
            fetchingStatus={fetchingStatus}
            onOpenBook={(b) => setSpreadBookId(b.id)}
            onChangeStatus={handleChangeStatus}
            onToggleSeal={handleToggleSeal}
            onToggleFollowAuthor={handleToggleFollowAuthor}
            onAddAuthor={handleAddAuthorLive}
            onRefreshCatalog={handleRefreshCatalog}
            onOpenInitiation={() => {
              setIsFirstLaunch(false)
              setOnboardingOpen(true)
            }}
            onResetShowcase={handleLoadShowcase}
            onImportArchive={handleImportArchive}
            onExportArchive={handleExportArchive}
          />
        )}
      </main>

      {/* Full-Screen 3D Hinged Two-Page 221B Grimoire Spread */}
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
      />

      {/* Smoked-Brass Scrying Loupe (Shift or Rail Toggle) */}
      <ScryingLoupe active={loupeActive} book={hoveredBook} taste={tasteData} />

      {/* Boot-First 20-Author Initiation Folio */}
      <AuthorOnboarding
        open={onboardingOpen}
        isFirstLaunch={isFirstLaunch}
        knownTagKeys={Object.keys(tasteData.tag_weights ?? {})}
        onOpenChange={setOnboardingOpen}
        onComplete={handleCompleteOnboarding}
        onLoadShowcase={handleLoadShowcase}
      />

      {/* Quick Index Palette (Ctrl+K) */}
      <SanctumPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        books={scoredBooks}
        onSelectBook={(id) => setSpreadBookId(id)}
        onSelectChapter={setActiveChapter}
        onToggleLoupe={() => setLoupePinned((v) => !v)}
        onOpenInitiation={() => {
          setIsFirstLaunch(false)
          setOnboardingOpen(true)
        }}
      />

      {/* Rating Prompt when flipping a volume to Read */}
      <RatePrompt
        book={ratePromptBook}
        taste={tasteData}
        model={model}
        onRate={handleRate}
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
