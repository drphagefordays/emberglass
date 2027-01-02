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
import { NO_HINTS, type DiscoveryHints } from "@/lib/discovery-hints"
import { screenScouted } from "@/lib/discovery"
import {
  awardInfo,
  collectHonorAlerts,
  groupHonorAlertsByBook,
  honorStageLabel,
  isWin,
  seenAlertKeys,
  unseenHonorAlerts,
} from "@/lib/honors"
import { buildModel, type ThemeDecisionArgs } from "@/lib/model"
import { computeDiscoveryFocus, localIsoDate, scoreBooks, slugify } from "@/lib/scoring"
import {
  type SignalState,
  nextUserTimestamp,
  recordAddAuthor,
  recordBoost,
  recordDnf,
  recordMatchup,
  recordMoveAuthor,
  recordRating,
  recordRemoveAuthor,
  recordThemeDecision,
} from "@/lib/signals"
import {
  checkLiveUpstreamCatalog,
  loadUpstreamOtaMeta,
  saveUpstreamOtaMeta,
} from "@/lib/upstream-ota"
import { buildPersonalReleaseIcs } from "@/lib/personal-ics"
import { fetchCompanionCrossoverAuthors } from "@/lib/crossover-bridge"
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
  searchBooksLiveByQuery,
} from "@/lib/live-catalog"
import { normalize, stripSeriesSuffix } from "@/lib/covers"
import {
  buildDynamicThemes,
  ensureHorizonSeed,
  horizonCutoff,
  pickHorizonNudges,
  slugifyTheme,
  themeSearchQuery,
} from "@/lib/themes"
import {
  exportViaAndroidBridge,
  getSharedAndroidSyncKey,
  isAndroidPortal,
  publishSkinSummaryToPortal,
  registerAndroidBackHandler,
  syncSharedAndroidVaultKey,
} from "@/lib/android-bridge"
import { isoWeek } from "@/lib/similarity"
import {
  type BookAuthorEngagementReason,
  expandAuthorFromBook,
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
  type CloudSyncMeta,
  type CloudSyncState,
  cloudSyncStorageKey,
  ensureCloudSyncMeta,
  extractSyncKeyFromHash,
  mergeMemoryEnvelopes,
  normalizeSyncKey,
  pullCloudProfile,
  pushCloudProfile,
  requestPersistentStorage,
  saveCloudSyncMeta,
} from "@/lib/cloud-sync"
import {
  EMPTY_FOLLOWS,
  type FollowState,
  collectFollowAlerts,
  followAuthor,
  followAuthors,
  followsStorageKey,
  loadFollows,
  makeAuthorResolver,
  markAlertsSeen,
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
import {
  type ScanSteeringPref,
  buildAnonymizedSteeringSignal,
  deleteScanSteering,
  loadScanSteeringPref,
  pullPrivateScanDrop,
  pushScanSteering,
  saveScanSteeringPref,
  scanSteeringPrefKey,
  steeringSignalFingerprint,
} from "@/lib/scan-steering"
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
import { AwardWatchDrawer, type EmberglassAlertTab } from "./award-watch-drawer"
import { SanctumPalette } from "./sanctum-palette"
import { RatePrompt } from "./rate-prompt"
import { LaunchSequence } from "./launch-sequence"
import {
  computeEmberglassProgression,
  createBaselineProgressionRecord,
  detectProgressionEvents,
  loadProgressionRecord,
  progressionStorageKey,
  saveProgressionRecord,
  syncProgressionRecord,
  type ArchivistRank,
  type ProgressionRecord,
} from "@/lib/progression"
import {
  SanctumCelebrationOverlay,
  SanctumStandingDrawer,
  eventToSanctumCelebration,
  type SanctumCelebrationPayload,
} from "./progression-celebration"

const STATE_KEY = "emberglass_state_v1"
const PROFILES_INDEX_KEY = "emberglass_profiles_index_v1"
const ACTIVE_PROFILE_KEY = "emberglass_active_profile_v1"
const INITIATED_KEY = "emberglass_initiated_v1"
const PROFILE_WIZARD_KEY = "emberglass_profile_wizard_v1"
const SAVE_NUDGE_DISMISSED_KEY = "emberglass_save_nudge_dismissed_v1"
const MARGINALIA_KEY = "emberglass_marginalia_v1"
const CUSTOM_BREWS_KEY = "emberglass_custom_brews_v1"
const PROFILE_NAME_KEY = "emberglass_profile_name_v1"
const PREFERRED_LANGUAGE_KEY = "emberglass_preferred_language_v1"
const DISMISSED_EXPANSION_KEY = "emberglass_dismissed_expansion_v1"
const HONOR_SEEN_KEY = "emberglass_honor_seen_v1"
const ATMO_KEY = "emberglass_atmosphere_v1"
const CATALOG_FP_KEY = "emberglass_catalog_fp_v1"

export interface SanctumProfileMeta {
  id: string
  name: string
  createdAt: string
}

const DEFAULT_SANCTUM_PROFILE: SanctumProfileMeta = {
  id: "default",
  name: "",
  createdAt: "2026-12-13",
}

function stateStorageKey(profileId: string): string {
  return profileId === "default" ? STATE_KEY : `emberglass_state_${profileId}_v1`
}
function marginaliaStorageKey(profileId: string): string {
  return profileId === "default" ? MARGINALIA_KEY : `emberglass_marginalia_${profileId}_v1`
}
function customBrewsStorageKey(profileId: string): string {
  return profileId === "default" ? CUSTOM_BREWS_KEY : `emberglass_custom_brews_${profileId}_v1`
}
function catalogFpStorageKey(profileId: string): string {
  return profileId === "default" ? CATALOG_FP_KEY : `emberglass_catalog_fp_${profileId}_v1`
}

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
  discoveryHints = NO_HINTS,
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
  const [scoutingThemeKey, setScoutingThemeKey] = React.useState<string | null>(null)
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
  const [awardsDrawerOpen, setAwardsDrawerOpen] = React.useState(false)
  const [alertTab, setAlertTab] = React.useState<EmberglassAlertTab>("awards")
  const [seenHonors, setSeenHonors] = React.useState<Set<string> | null>(null)
  const [dismissedAlertSig, setDismissedAlertSig] = React.useState<string | null>(null)
  const [onboardingOpen, setOnboardingOpen] = React.useState(false)
  const [onboardingSessionKey, setOnboardingSessionKey] = React.useState(0)
  const [isFirstLaunch, setIsFirstLaunch] = React.useState(false)
  const [canCloseOnboarding, setCanCloseOnboarding] = React.useState(true)
  const [profiles, setProfiles] = React.useState<SanctumProfileMeta[]>([DEFAULT_SANCTUM_PROFILE])
  const [activeProfileId, setActiveProfileId] = React.useState<string>("default")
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
  const [cloudSyncKey, setCloudSyncKey] = React.useState<string>("")
  const [cloudSyncStatus, setCloudSyncStatus] = React.useState<CloudSyncState>("idle")
  const [cloudSyncVersion, setCloudSyncVersion] = React.useState<number>(0)
  const [cloudSyncLastAt, setCloudSyncLastAt] = React.useState<string | null>(null)
  const [cloudSyncError, setCloudSyncError] = React.useState<string | null>(null)
  const [steeringEnabled, setSteeringEnabled] = React.useState<boolean>(true)
  const [lastScanAt, setLastScanAt] = React.useState<string | null>(null)
  const [standingDrawerOpen, setStandingDrawerOpen] = React.useState(false)
  const [activeCelebration, setActiveCelebration] = React.useState<SanctumCelebrationPayload | null>(null)
  const [floatingEr, setFloatingEr] = React.useState<{ delta: number; seq: number } | null>(null)
  const [androidPortal, setAndroidPortal] = React.useState(false)
  const [liveUpstreamOverride, setLiveUpstreamOverride] = React.useState<SignalState | null>(null)
  const [liveThemesOverride, setLiveThemesOverride] = React.useState<ThemesData | undefined>(undefined)
  const [liveHintsOverride, setLiveHintsOverride] = React.useState<DiscoveryHints | null>(null)
  const [importingCrossover, setImportingCrossover] = React.useState(false)

  const fileHandleRef = React.useRef<LocalFileHandle | null>(null)
  const progressionRecordRef = React.useRef<ProgressionRecord | null>(null)
  const progressionHydratedRef = React.useRef<boolean>(false)
  const prevPointsRef = React.useRef<number | null>(null)
  const celebrationSeqRef = React.useRef<number>(1)
  const cloudMetaRef = React.useRef<CloudSyncMeta | null>(null)
  const cloudTimerRef = React.useRef<number | null>(null)
  const cloudInFlightRef = React.useRef<boolean>(false)
  const cloudPendingRef = React.useRef<boolean>(false)
  const steeringPrefRef = React.useRef<ScanSteeringPref>({
    enabled: true,
    lastPushedFp: null,
    lastDropSeenAt: null,
    lastLiveScanAt: null,
  })
  const flushCloudSyncRef = React.useRef<((silent?: boolean) => Promise<void>) | null>(null)
  const applyEnvelopeRef = React.useRef<((env: MemoryFileEnvelope, opts?: { skipCloudPush?: boolean }) => void) | null>(null)
  const followsRef = React.useRef<FollowState>(EMPTY_FOLLOWS)
  const seenHonorsRef = React.useRef<Set<string>>(new Set())
  const marginaliaRef = React.useRef<Record<string, string>>({})
  const customBrewsRef = React.useRef<SavedCrucibleBrew[]>([])
  const profilesRef = React.useRef<SanctumProfileMeta[]>([DEFAULT_SANCTUM_PROFILE])
  const activeProfileIdRef = React.useRef<string>("default")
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
    profilesRef.current = profiles
  }, [profiles])
  React.useEffect(() => {
    activeProfileIdRef.current = activeProfileId
  }, [activeProfileId])
  React.useEffect(() => {
    profileNameRef.current = profileName
  }, [profileName])
  React.useEffect(() => {
    preferredLanguageRef.current = preferredLanguage
  }, [preferredLanguage])

  const buildUpstreamSnapshot = React.useMemo<SignalState>(
    () => ({ authorsData: initialAuthors, booksData: initialBooks, tasteData: initialTaste }),
    [initialAuthors, initialBooks, initialTaste]
  )
  const buildCatalogFp = React.useMemo(
    () => computeCatalogFingerprint(buildUpstreamSnapshot),
    [buildUpstreamSnapshot]
  )
  const upstreamSnapshot = React.useMemo<SignalState>(
    () => liveUpstreamOverride ?? buildUpstreamSnapshot,
    [liveUpstreamOverride, buildUpstreamSnapshot]
  )
  const effectiveThemesData = liveThemesOverride ?? themesData
  const effectiveDiscoveryHints = liveHintsOverride ?? discoveryHints
  const upstreamCatalogFp = React.useMemo(
    () => computeCatalogFingerprint(upstreamSnapshot),
    [upstreamSnapshot]
  )

  const noticeTimerRef = React.useRef<number | null>(null)
  const showNotice = React.useCallback((msg: string) => {
    setNotice(msg)
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2600)
  }, [])

  const buildEnvelope = React.useCallback(
    (
      state: SignalState,
      nextFollows?: FollowState,
      nextMarg?: Record<string, string>,
      nextProfileName?: string,
      nextLanguage?: EditionLanguage
    ): MemoryFileEnvelope => {
      const cleanName = (nextProfileName ?? profileNameRef.current).trim()
      const effFollows = nextFollows ?? followsRef.current
      const effMarg = nextMarg ?? marginaliaRef.current
      const liveSummary = computeEmberglassProgression({
        authors: state.authorsData.authors,
        books: state.booksData.books,
        taste: state.tasteData,
        follows: effFollows,
        marginalia: effMarg,
        customBrews: customBrewsRef.current,
      })
      const progressionSnapshot = syncProgressionRecord(progressionRecordRef.current, liveSummary)
      return {
        app: "emberglass",
        schema_version: 1,
        saved_at: new Date().toISOString(),
        profile_name: cleanName || undefined,
        preferred_language: nextLanguage ?? preferredLanguageRef.current,
        catalog_fingerprint: upstreamCatalogFp,
        state,
        follows: effFollows,
        seen_honors: [...seenHonorsRef.current],
        progression: progressionSnapshot,
        marginalia: effMarg,
        custom_brews: customBrewsRef.current.length > 0 ? customBrewsRef.current : undefined,
      }
    },
    [upstreamCatalogFp]
  )

  const flushCloudSyncNow = React.useCallback(
    async (silent = true) => {
      const meta = cloudMetaRef.current
      if (!meta || !meta.enabled || !meta.syncKey) return
      if (cloudInFlightRef.current) {
        cloudPendingRef.current = true
        return
      }
      cloudInFlightRef.current = true
      setCloudSyncStatus("syncing")
      setCloudSyncError(null)
      const pid = activeProfileIdRef.current
      const envelope = buildEnvelope(latestStateRef.current)

      const res = await pushCloudProfile({
        app: "emberglass",
        syncKey: meta.syncKey,
        envelope,
        expectedVersion: meta.version,
      })

      cloudInFlightRef.current = false
      if (res.status === "ok") {
        const nextMeta: CloudSyncMeta = {
          ...meta,
          version: res.version,
          lastSyncedAt: res.updatedAt,
        }
        cloudMetaRef.current = nextMeta
        saveCloudSyncMeta(cloudSyncStorageKey("emberglass", pid), nextMeta)
        setCloudSyncVersion(res.version)
        setCloudSyncLastAt(res.updatedAt)
        setCloudSyncStatus("synced")
        setCloudSyncError(null)
        if (res.mergedEnvelope) {
          applyEnvelopeRef.current?.(res.mergedEnvelope, { skipCloudPush: true })
        }
        // Silently refresh anonymized weekly scan steering if enabled & initiated
        let initiated = false
        try {
          initiated = Boolean(localStorage.getItem(INITIATED_KEY))
        } catch {
          // Ignore storage errors
        }
        if (initiated && steeringPrefRef.current.enabled) {
          const latestNow = latestStateRef.current
          const signal = buildAnonymizedSteeringSignal(
            latestNow.authorsData.authors,
            latestNow.tasteData,
            preferredLanguageRef.current
          )
          const fp = steeringSignalFingerprint(signal)
          if (fp !== steeringPrefRef.current.lastPushedFp) {
            void pushScanSteering({
              app: "emberglass",
              syncKey: meta.syncKey,
              signal,
            }).then((stRes) => {
              if (stRes.ok) {
                const updatedPref: ScanSteeringPref = {
                  ...steeringPrefRef.current,
                  lastPushedFp: fp,
                  lastLiveScanAt: stRes.lastScannedAt ?? steeringPrefRef.current.lastLiveScanAt,
                }
                steeringPrefRef.current = updatedPref
                saveScanSteeringPref("emberglass", updatedPref, pid)
                if (stRes.lastScannedAt) setLastScanAt(stRes.lastScannedAt)
              }
            })
          }
        }
        if (!silent) {
          showNotice(`Encrypted cloud profile synced (v${res.version})`)
        }
      } else {
        setCloudSyncStatus(res.offline ? "offline" : "error")
        setCloudSyncError(res.offline ? null : res.message)
        if (!silent) {
          showNotice(`Cloud sync paused: ${res.message}`)
        }
      }

      if (cloudPendingRef.current) {
        cloudPendingRef.current = false
        if (cloudTimerRef.current) window.clearTimeout(cloudTimerRef.current)
        cloudTimerRef.current = window.setTimeout(() => {
          cloudTimerRef.current = null
          void flushCloudSyncRef.current?.(true)
        }, 500)
      }
    },
    [buildEnvelope, showNotice]
  )
  React.useEffect(() => {
    flushCloudSyncRef.current = flushCloudSyncNow
  }, [flushCloudSyncNow])

  const scheduleCloudPush = React.useCallback(
    (delayMs = 1500) => {
      const meta = cloudMetaRef.current
      if (!meta || !meta.enabled || !meta.syncKey) return
      if (cloudTimerRef.current) window.clearTimeout(cloudTimerRef.current)
      cloudTimerRef.current = window.setTimeout(() => {
        cloudTimerRef.current = null
        void flushCloudSyncNow(true)
      }, delayMs)
    },
    [flushCloudSyncNow]
  )

  const checkPrivateScanDrop = React.useCallback(
    async (syncKey: string, pid = activeProfileIdRef.current) => {
      if (!syncKey || !steeringPrefRef.current.enabled) return
      const res = await pullPrivateScanDrop({
        app: "emberglass",
        syncKey,
        sinceIso: steeringPrefRef.current.lastDropSeenAt,
      })
      if (res.status !== "ok") return
      if (res.scannedAt) {
        setLastScanAt((prev) => (!prev || res.scannedAt! > prev ? res.scannedAt! : prev))
      }
      if (!res.hasDrop || res.books.length === 0) return

      const cur = latestStateRef.current
      const { books: merged, addedCount } = mergeFetchedBooks(cur.booksData.books, res.books)
      const nextPref: ScanSteeringPref = {
        ...steeringPrefRef.current,
        lastDropSeenAt: res.scannedAt ?? new Date().toISOString(),
        lastLiveScanAt: res.scannedAt ?? steeringPrefRef.current.lastLiveScanAt,
      }
      steeringPrefRef.current = nextPref
      saveScanSteeringPref("emberglass", nextPref, pid)

      if (addedCount > 0) {
        const nextBooksData: BooksData = {
          ...cur.booksData,
          updated_at: new Date().toISOString(),
          books: merged,
        }
        const snap = snapshotFor(merged, followsRef.current, cur.authorsData.authors)
        const syncedFollows = { ...followsRef.current, ...snap }
        followsRef.current = syncedFollows
        setFollows(syncedFollows)
        saveFollows(pid, syncedFollows)
        const nextState: SignalState = { ...cur, booksData: nextBooksData }
        latestStateRef.current = nextState
        setBooksData(nextBooksData)
        try {
          localStorage.setItem(stateStorageKey(pid), JSON.stringify(nextState))
        } catch {
          // Ignore storage quota errors
        }
        scheduleCloudPush(2000)
        showNotice(`Weekly private scan added ${addedCount} new ${addedCount === 1 ? "volume" : "volumes"}`)
      }
    },
    [scheduleCloudPush, showNotice]
  )

  const handleToggleSteering = React.useCallback(
    (enabled: boolean) => {
      const pid = activeProfileIdRef.current
      const meta = cloudMetaRef.current
      const nextPref: ScanSteeringPref = {
        ...steeringPrefRef.current,
        enabled,
        lastPushedFp: enabled ? steeringPrefRef.current.lastPushedFp : null,
      }
      steeringPrefRef.current = nextPref
      saveScanSteeringPref("emberglass", nextPref, pid)
      setSteeringEnabled(enabled)

      if (!meta?.syncKey) return
      if (enabled) {
        const cur = latestStateRef.current
        const signal = buildAnonymizedSteeringSignal(
          cur.authorsData.authors,
          cur.tasteData,
          preferredLanguageRef.current
        )
        const fp = steeringSignalFingerprint(signal)
        void pushScanSteering({
          app: "emberglass",
          syncKey: meta.syncKey,
          signal,
        }).then((stRes) => {
          if (stRes.ok) {
            const updated: ScanSteeringPref = { ...steeringPrefRef.current, lastPushedFp: fp }
            steeringPrefRef.current = updated
            saveScanSteeringPref("emberglass", updated, pid)
          }
        })
        showNotice("Weekly private scan steering enabled")
      } else {
        void deleteScanSteering({ app: "emberglass", syncKey: meta.syncKey })
        showNotice("Weekly scan steering turned off & cleared from server")
      }
    },
    [showNotice]
  )

  const handleLinkCloudKey = React.useCallback(
    async (rawKey: string): Promise<boolean> => {
      const normalized = normalizeSyncKey(rawKey)
      if (!normalized) return false
      const pid = activeProfileIdRef.current
      setCloudSyncStatus("syncing")
      setCloudSyncError(null)
      const res = await pullCloudProfile({ app: "emberglass", syncKey: normalized })
      if (res.status === "ok") {
        const nextMeta: CloudSyncMeta = {
          syncKey: normalized,
          version: res.version,
          lastSyncedAt: res.updatedAt,
          enabled: true,
        }
        cloudMetaRef.current = nextMeta
        saveCloudSyncMeta(cloudSyncStorageKey("emberglass", pid), nextMeta)
        if (pid === "default") syncSharedAndroidVaultKey(normalized)
        setCloudSyncKey(normalized)
        setCloudSyncVersion(res.version)
        setCloudSyncLastAt(res.updatedAt)
        setCloudSyncStatus("synced")
        setCloudSyncError(null)
        applyEnvelopeRef.current?.(res.envelope, { skipCloudPush: true })
        void checkPrivateScanDrop(normalized, pid)
        showNotice(`Restored encrypted archive from Cloud Sync (v${res.version})`)
        return true
      }
      if (res.status === "error") {
        setCloudSyncStatus(res.offline ? "offline" : "error")
        setCloudSyncError(res.message)
      } else {
        setCloudSyncStatus(cloudMetaRef.current?.version ? "synced" : "idle")
      }
      return false
    },
    [checkPrivateScanDrop, showNotice]
  )

  const mirrorToLinkedFile = React.useCallback(
    (
      state: SignalState,
      nextFollows?: FollowState,
      nextMarg?: Record<string, string>,
      nextProfileName?: string,
      nextLanguage?: EditionLanguage,
      opts?: { skipCloudPush?: boolean }
    ) => {
      const handle = fileHandleRef.current
      if (handle) {
        void writeEnvelopeToHandle(
          handle,
          buildEnvelope(state, nextFollows, nextMarg, nextProfileName, nextLanguage),
          false
        ).then((ok) => {
          if (!ok) setLinkedFileNeedsReconnect(true)
        })
      }
      if (!opts?.skipCloudPush) {
        scheduleCloudPush()
      }
    },
    [buildEnvelope, scheduleCloudPush]
  )

  const loadProfileSlot = React.useCallback(
    (profileId: string, savedLang: EditionLanguage): SignalState | null => {
      let hydratedState: SignalState | null = null
      const rawState = localStorage.getItem(stateStorageKey(profileId))
      if (rawState) {
        const parsed = JSON.parse(rawState) as Partial<SignalState>
        if (parsed.authorsData?.authors && parsed.booksData?.books && parsed.tasteData?.tag_weights) {
          const { books: cleanedBooks, removedCount } = dedupeLiveBooks(parsed.booksData.books, savedLang)
          const cleanBooksData =
            removedCount > 0 ? { ...parsed.booksData, books: cleanedBooks } : parsed.booksData
          const seeded = ensureHorizonSeed(
            {
              authorsData: parsed.authorsData,
              booksData: cleanBooksData,
              tasteData: parsed.tasteData,
            },
            initialTaste,
            initialBooks,
            { skipIfBlank: true }
          )
          hydratedState = seeded.state
          latestStateRef.current = hydratedState
          setAuthorsData(hydratedState.authorsData)
          setBooksData(hydratedState.booksData)
          setTasteData(hydratedState.tasteData)
          if (removedCount > 0 || seeded.addedThemes > 0 || seeded.addedBooks > 0) {
            try {
              localStorage.setItem(stateStorageKey(profileId), JSON.stringify(hydratedState))
            } catch {
              // Ignore storage errors
            }
          }
        }
      }
      if (!hydratedState) {
        latestStateRef.current = buildUpstreamSnapshot
        setAuthorsData(initialAuthors)
        setBooksData(initialBooks)
        setTasteData(initialTaste)
      }

      const loadedFollows = loadFollows(profileId)
      followsRef.current = loadedFollows
      setFollows(loadedFollows)
      progressionRecordRef.current = loadProgressionRecord(profileId)
      progressionHydratedRef.current = false
      prevPointsRef.current = null

      const rawMarg = localStorage.getItem(marginaliaStorageKey(profileId))
      let nextMarg: Record<string, string> = {}
      if (rawMarg) {
        try {
          const parsedMarg = JSON.parse(rawMarg)
          if (parsedMarg && typeof parsedMarg === "object" && !Array.isArray(parsedMarg)) {
            nextMarg = parsedMarg as Record<string, string>
          }
        } catch {
          nextMarg = {}
        }
      }
      marginaliaRef.current = nextMarg
      setMarginalia(nextMarg)

      const rawBrews = localStorage.getItem(customBrewsStorageKey(profileId))
      let nextBrews: SavedCrucibleBrew[] = []
      if (rawBrews) {
        try {
          const parsedBrews = JSON.parse(rawBrews)
          if (Array.isArray(parsedBrews)) nextBrews = parsedBrews as SavedCrucibleBrew[]
        } catch {
          nextBrews = []
        }
      }
      customBrewsRef.current = nextBrews
      setCustomBrews(nextBrews)

      const initSteering = loadScanSteeringPref("emberglass", profileId)
      steeringPrefRef.current = initSteering
      setSteeringEnabled(initSteering.enabled)
      setLastScanAt(initSteering.lastLiveScanAt ?? initSteering.lastDropSeenAt)
      return hydratedState
    },
    [buildUpstreamSnapshot, initialAuthors, initialBooks, initialTaste]
  )

  // Hydrate persisted browser state, check linked disk memory file, and detect opt-in catalog updates
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTodayIso(localIsoDate())
    setDiskSupported(supportsFileSystemAccess())
    setAndroidPortal(isAndroidPortal())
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

      const savedName = localStorage.getItem(PROFILE_NAME_KEY) ?? ""
      let profileList: SanctumProfileMeta[] = [{ ...DEFAULT_SANCTUM_PROFILE, name: savedName }]
      try {
        const rawProfiles = JSON.parse(localStorage.getItem(PROFILES_INDEX_KEY) || "null")
        if (Array.isArray(rawProfiles) && rawProfiles.length > 0) {
          profileList = rawProfiles.filter(
            (p): p is SanctumProfileMeta =>
              Boolean(p && typeof p === "object" && typeof p.id === "string" && typeof p.name === "string")
          )
        }
      } catch {
        // Keep default list
      }
      if (!profileList.some((p) => p.id === "default")) {
        profileList = [{ ...DEFAULT_SANCTUM_PROFILE, name: savedName }, ...profileList]
      }
      profilesRef.current = profileList
      setProfiles(profileList)

      const savedActive = localStorage.getItem(ACTIVE_PROFILE_KEY) || "default"
      const validActive = profileList.some((p) => p.id === savedActive) ? savedActive : "default"
      activeProfileIdRef.current = validActive
      setActiveProfileId(validActive)

      const hydratedState = loadProfileSlot(validActive, savedLang)

      try {
        const rawSeen = localStorage.getItem(HONOR_SEEN_KEY)
        if (rawSeen === null) {
          // Baseline-seed existing showcase honors on first visit so they appear
          // cleanly under Award Watch ("Earlier") without an immediate popup.
          const baseline = collectHonorAlerts(initialBooks.books).map((a) => a.key)
          const baselineSet = new Set(baseline)
          seenHonorsRef.current = baselineSet
          setSeenHonors(baselineSet)
          try {
            localStorage.setItem(HONOR_SEEN_KEY, JSON.stringify(baseline))
          } catch {
            // Ignore storage errors
          }
        } else {
          const parsedSeen = JSON.parse(rawSeen)
          const loadedSeen = new Set<string>(
            Array.isArray(parsedSeen) ? parsedSeen.filter((x): x is string => typeof x === "string") : []
          )
          seenHonorsRef.current = loadedSeen
          setSeenHonors(loadedSeen)
        }
      } catch {
        const baselineSet = new Set(collectHonorAlerts(initialBooks.books).map((a) => a.key))
        seenHonorsRef.current = baselineSet
        setSeenHonors(baselineSet)
      }

      const rawAtmo = localStorage.getItem(ATMO_KEY) as AtmosphereMode | null
      if (rawAtmo && ATMO_ORDER.includes(rawAtmo)) setAtmosphere(rawAtmo)
      const activeMeta = profileList.find((p) => p.id === validActive)
      const effectiveName = validActive === "default" ? activeMeta?.name || savedName : activeMeta?.name ?? ""
      if (effectiveName) {
        profileNameRef.current = effectiveName
        setProfileName(effectiveName)
      }
      const nudgeDismissed = localStorage.getItem(SAVE_NUDGE_DISMISSED_KEY) === "1"
      setSaveNudgeDismissed(nudgeDismissed)

      const initiatedMode = localStorage.getItem(INITIATED_KEY)
      const hashSyncKey = extractSyncKeyFromHash(window.location.hash)
      const fpKey = catalogFpStorageKey(validActive)

      if (!initiatedMode && !hashSyncKey && validActive === "default") {
        setIsFirstLaunch(true)
        setCanCloseOnboarding(false)
        setOnboardingSessionKey((k) => k + 1)
        setOnboardingOpen(true)
        localStorage.setItem(fpKey, buildCatalogFp)
      } else if (hydratedState) {
        const seenFp = localStorage.getItem(fpKey)
        if (!seenFp) {
          localStorage.setItem(fpKey, buildCatalogFp)
        } else if (seenFp !== buildCatalogFp) {
          const includeStarter = validActive === "default" && initiatedMode !== "custom"
          const diff = inspectCatalogUpdate(hydratedState, buildUpstreamSnapshot, includeStarter)
          if (diff.newBooksForUser + diff.newStarterBooks + diff.updatedMetadata > 0) {
            setPendingUpdate(diff)
          } else {
            localStorage.setItem(fpKey, buildCatalogFp)
          }
        }
      }

      // Restore previously linked local disk file handle if available
      void loadStoredFileHandle("emberglass").then(async (handle) => {
        if (handle) {
          fileHandleRef.current = handle
          setLinkedFileName(handle.name)
          const granted = await ensureHandlePermission(handle, "readwrite", false)
          setLinkedFileNeedsReconnect(!granted)
        }
        setHandleChecked(true)
      })

      // Initialize zero-knowledge encrypted Cloud Sync (auto-generates Sync Key or imports #sync= link)
      void requestPersistentStorage()
      if (hashSyncKey) {
        try {
          window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`)
        } catch {
          // Ignore history errors
        }
        void handleLinkCloudKey(hashSyncKey).then((found) => {
          if (!found) {
            const nextMeta: CloudSyncMeta = {
              syncKey: hashSyncKey,
              version: 0,
              lastSyncedAt: null,
              enabled: true,
            }
            cloudMetaRef.current = nextMeta
            saveCloudSyncMeta(cloudSyncStorageKey("emberglass", validActive), nextMeta)
            if (validActive === "default") syncSharedAndroidVaultKey(hashSyncKey)
            setCloudSyncKey(hashSyncKey)
            setCloudSyncVersion(0)
            setCloudSyncLastAt(null)
            scheduleCloudPush(400)
          }
        })
      } else {
        const storageKey = cloudSyncStorageKey("emberglass", validActive)
        const sharedAndroidKey = validActive === "default" ? getSharedAndroidSyncKey() : null
        let meta = ensureCloudSyncMeta(storageKey)
        if (sharedAndroidKey && meta.version === 0 && meta.syncKey !== sharedAndroidKey) {
          meta = { ...meta, syncKey: sharedAndroidKey }
          saveCloudSyncMeta(storageKey, meta)
        }
        if (validActive === "default") syncSharedAndroidVaultKey(meta.syncKey)
        cloudMetaRef.current = meta
        setCloudSyncKey(meta.syncKey)
        setCloudSyncVersion(meta.version)
        setCloudSyncLastAt(meta.lastSyncedAt)
        setCloudSyncStatus(meta.version > 0 ? "synced" : "idle")

        if (meta.version > 0 || Boolean(sharedAndroidKey)) {
          void pullCloudProfile({ app: "emberglass", syncKey: meta.syncKey }).then((res) => {
            if (res.status === "ok" && res.version > meta.version) {
              const localEnv = buildEnvelope(latestStateRef.current)
              const merged = mergeMemoryEnvelopes(res.envelope, localEnv)
              const nextMeta: CloudSyncMeta = {
                ...meta,
                version: res.version,
                lastSyncedAt: res.updatedAt,
              }
              cloudMetaRef.current = nextMeta
              saveCloudSyncMeta(cloudSyncStorageKey("emberglass", validActive), nextMeta)
              setCloudSyncVersion(res.version)
              setCloudSyncLastAt(res.updatedAt)
              setCloudSyncStatus("synced")
              applyEnvelopeRef.current?.(merged, { skipCloudPush: true })
            }
            if (initiatedMode && steeringPrefRef.current.enabled) {
              void checkPrivateScanDrop(meta.syncKey, validActive)
              const latestAfter = latestStateRef.current
              const sig = buildAnonymizedSteeringSignal(
                latestAfter.authorsData.authors,
                latestAfter.tasteData,
                preferredLanguageRef.current
              )
              const fp = steeringSignalFingerprint(sig)
              if (fp !== steeringPrefRef.current.lastPushedFp) {
                void pushScanSteering({ app: "emberglass", syncKey: meta.syncKey, signal: sig }).then((st) => {
                  if (st.ok) {
                    const updatedPref: ScanSteeringPref = {
                      ...steeringPrefRef.current,
                      lastPushedFp: fp,
                      lastLiveScanAt: st.lastScannedAt ?? steeringPrefRef.current.lastLiveScanAt,
                    }
                    steeringPrefRef.current = updatedPref
                    saveScanSteeringPref("emberglass", updatedPref, validActive)
                    if (st.lastScannedAt) setLastScanAt(st.lastScannedAt)
                  }
                })
              }
            }
          })
        } else if (initiatedMode) {
          scheduleCloudPush(1600)
        }
      }
    } catch {
      setHandleChecked(true)
    }
  }, [buildCatalogFp, buildEnvelope, buildUpstreamSnapshot, checkPrivateScanDrop, handleLinkCloudKey, initialBooks.books, loadProfileSlot, scheduleCloudPush])

  // Live OTA shared-catalogue poller (24h ETag-cached; refreshes frozen Android APK assets)
  React.useEffect(() => {
    if (onboardingOpen) return
    const timer = window.setTimeout(() => {
      let initiated = false
      try {
        initiated = Boolean(localStorage.getItem(INITIATED_KEY))
      } catch {
        initiated = false
      }
      if (!initiated) return
      const otaMeta = loadUpstreamOtaMeta("emberglass")
      const pid = activeProfileIdRef.current
      const currentFp = localStorage.getItem(catalogFpStorageKey(pid)) || upstreamCatalogFp
      void checkLiveUpstreamCatalog({
        app: "emberglass",
        currentFingerprint: currentFp,
        lastCheckedAt: otaMeta.lastCheckedAt,
        etag: otaMeta.etag,
        commitSha: otaMeta.commitSha,
      }).then((res) => {
        if (res.status === "unchanged") {
          saveUpstreamOtaMeta("emberglass", {
            lastCheckedAt: res.checkedAt,
            etag: res.etag,
            commitSha: res.commitSha,
            lastFingerprint: res.fingerprint,
          })
          return
        }
        if (res.status === "updated") {
          saveUpstreamOtaMeta("emberglass", {
            lastCheckedAt: res.checkedAt,
            etag: res.etag,
            commitSha: res.commitSha,
            lastFingerprint: res.fingerprint,
          })
          setLiveUpstreamOverride(res.snapshot)
          if (res.themesData) setLiveThemesOverride(res.themesData)
          setLiveHintsOverride(res.discoveryHints)
          const includeStarter = pid === "default" && localStorage.getItem(INITIATED_KEY) !== "custom"
          const diff = inspectCatalogUpdate(latestStateRef.current, res.snapshot, includeStarter)
          if (diff.newBooksForUser + diff.newStarterBooks + diff.updatedMetadata > 0) {
            setPendingUpdate(diff)
          }
        }
      })
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [onboardingOpen, upstreamCatalogFp])

  // Flush pending encrypted cloud sync on tab hide or network reconnect
  React.useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && cloudTimerRef.current) {
        window.clearTimeout(cloudTimerRef.current)
        cloudTimerRef.current = null
        void flushCloudSyncNow(true)
      }
    }
    const onOnline = () => {
      if (cloudMetaRef.current?.enabled) {
        void flushCloudSyncNow(true)
      }
    }
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("online", onOnline)
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("online", onOnline)
    }
  }, [flushCloudSyncNow])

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
    (next: SignalState, opts?: { skipCloudPush?: boolean; profileId?: string }) => {
      const pid = opts?.profileId ?? activeProfileIdRef.current
      latestStateRef.current = next
      setAuthorsData(next.authorsData)
      setBooksData(next.booksData)
      setTasteData(next.tasteData)
      try {
        localStorage.setItem(stateStorageKey(pid), JSON.stringify(next))
      } catch {
        // Ignore storage quota errors
      }
      mirrorToLinkedFile(next, undefined, undefined, undefined, undefined, opts)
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
        themes: effectiveThemesData,
      }),
    [booksData.books, authorsData.authors, tasteData, effectiveToday, effectiveThemesData]
  )

  const scoredBooks = React.useMemo<ScoredBook[]>(
    () => scoreBooks(booksData.books, authorsData.authors, tasteData, effectiveToday, model),
    [booksData.books, authorsData.authors, tasteData, effectiveToday, model]
  )

  const authorResolver = React.useMemo(
    () => makeAuthorResolver(booksData.books, authorsData.authors),
    [booksData.books, authorsData.authors]
  )

  const dynamicThemes = React.useMemo(
    () => buildDynamicThemes(tasteData, scoredBooks, authorsData.authors),
    [tasteData, scoredBooks, authorsData.authors]
  )
  const horizonNudges = React.useMemo(
    () =>
      pickHorizonNudges(scoredBooks, authorsData.authors, tasteData, 6, horizonCutoff(scoredBooks), {
        model,
        week: isoWeek(effectiveToday),
        themes: model.themes,
        hints: effectiveDiscoveryHints,
      }),
    [scoredBooks, authorsData.authors, tasteData, model, effectiveToday, effectiveDiscoveryHints]
  )
  const themeCandidates = React.useMemo(
    () => (model.themes ?? []).filter((t) => t.status === "candidate"),
    [model.themes]
  )

  const honorAlerts = React.useMemo(() => collectHonorAlerts(scoredBooks), [scoredBooks])
  const unreadHonors = React.useMemo(
    () => (seenHonors ? unseenHonorAlerts(honorAlerts, seenHonors) : []),
    [honorAlerts, seenHonors]
  )
  const unreadHonorGroups = React.useMemo(() => groupHonorAlertsByBook(unreadHonors), [unreadHonors])
  const seenHonorKeys = React.useMemo(
    () => seenAlertKeys(honorAlerts, seenHonors ?? new Set()),
    [honorAlerts, seenHonors]
  )

  const followAlerts = React.useMemo(
    () => collectFollowAlerts(scoredBooks, follows, authorsData.authors),
    [scoredBooks, follows, authorsData.authors]
  )
  const unreadFollows = React.useMemo(() => {
    const seen = new Set(follows.seen)
    return followAlerts.filter((a) => !seen.has(a.key))
  }, [followAlerts, follows.seen])

  const unreadAlertsCount = unreadHonorGroups.length + unreadFollows.length

  // Archivist Ember Renown (ER) & Illuminated Order progression
  const progression = React.useMemo(
    () =>
      computeEmberglassProgression({
        authors: authorsData.authors,
        books: booksData.books,
        taste: tasteData,
        follows,
        marginalia,
        customBrews,
      }),
    [authorsData.authors, booksData.books, tasteData, follows, marginalia, customBrews]
  )

  React.useEffect(() => {
    if (seenHonors === null) return
    const pid = activeProfileIdRef.current
    if (!progressionHydratedRef.current) {
      const existing = progressionRecordRef.current ?? loadProgressionRecord(pid)
      const synced = syncProgressionRecord(existing, progression)
      progressionRecordRef.current = synced
      saveProgressionRecord(synced, pid)
      prevPointsRef.current = progression.points
      progressionHydratedRef.current = true
      return
    }
    if (onboardingOpen) return

    const prevPts = prevPointsRef.current ?? progression.points
    const curRec = progressionRecordRef.current ?? createBaselineProgressionRecord(progression)
    const ev = detectProgressionEvents(prevPts, progression, curRec)
    const nextRec = syncProgressionRecord(curRec, progression)
    progressionRecordRef.current = nextRec
    prevPointsRef.current = progression.points
    saveProgressionRecord(nextRec, pid)

    if (!ev) return
    const seq = ++celebrationSeqRef.current
    const payload = eventToSanctumCelebration(ev, seq)
    const triggerTimer = window.setTimeout(() => {
      if (ev.pointDelta > 0) {
        setFloatingEr({ delta: ev.pointDelta, seq })
      }
      if (payload) {
        setActiveCelebration(payload)
        setBurstKey((k) => k + 1)
        if (ev.stirWyrm) {
          setWyrmStirKey((k) => k + 1)
        }
      }
    }, 0)
    const clearFloatTimer =
      ev.pointDelta > 0
        ? window.setTimeout(() => {
            setFloatingEr((cur) => (cur?.seq === seq ? null : cur))
          }, 2200)
        : null
    return () => {
      window.clearTimeout(triggerTimer)
      if (clearFloatTimer !== null) window.clearTimeout(clearFloatTimer)
    }
  }, [progression, seenHonors, onboardingOpen])

  const handlePreviewRankAnimation = React.useCallback(
    (rank: ArchivistRank) => {
      const seq = ++celebrationSeqRef.current
      setStandingDrawerOpen(false)
      setBurstKey((k) => k + 1)
      if (rank.index >= 7) {
        setWyrmStirKey((k) => k + 1)
      }
      setActiveCelebration({
        id: seq,
        title: rank.title,
        subtitle: rank.motto,
        badgeLabel: `Rank ${rank.index + 1} Replay · ${rank.animationLabel}`,
        accentHex: rank.accentHex,
        animation: rank.animation === "none" ? "hearth-burst" : rank.animation,
        points: progression.points,
      })
    },
    [progression.points]
  )

  const markHonorsSeen = React.useCallback((keys: string[]) => {
    setSeenHonors((prev) => {
      const next = new Set(prev ?? [])
      for (const k of keys) next.add(k)
      seenHonorsRef.current = next
      try {
        localStorage.setItem(HONOR_SEEN_KEY, JSON.stringify([...next]))
      } catch {
        // Ignore storage errors
      }
      return next
    })
    scheduleCloudPush()
  }, [scheduleCloudPush])

  const alertSig = React.useMemo(
    () =>
      [
        ...unreadHonorGroups.flatMap((g) => g.keys),
        ...unreadFollows.map((f) => f.key),
      ].join(","),
    [unreadHonorGroups, unreadFollows]
  )

  const alertWhisper = React.useMemo<{
    title: string
    detail: string
    tab: EmberglassAlertTab
  } | null>(() => {
    if (seenHonors === null || onboardingOpen || awardsDrawerOpen || !alertSig || dismissedAlertSig === alertSig) {
      return null
    }
    if (unreadHonorGroups.length > 0) {
      const firstGroup = unreadHonorGroups[0]
      const lead = firstGroup.alerts[0].honor
      const verb = isWin(lead) ? "Won" : honorStageLabel(lead)
      const names = [...new Set(firstGroup.alerts.map((a) => awardInfo(a.honor.award).short))]
      return {
        title:
          unreadHonorGroups.length === 1
            ? `${verb}: ${names.length === 1 ? awardInfo(lead.award).label : names.join(" & ")}`
            : `${unreadHonorGroups.length} volumes with new award alerts`,
        detail:
          unreadHonorGroups.length === 1
            ? `"${firstGroup.book.title}" by ${firstGroup.book.author}`
            : `Latest: "${firstGroup.book.title}", ${verb.toLowerCase()} ${names.join(" & ")}`,
        tab: "awards",
      }
    }
    if (unreadFollows.length > 0) {
      const first = unreadFollows[0]
      return {
        title:
          unreadFollows.length === 1
            ? first.kind === "announced"
              ? "New release announced"
              : "Release date updated"
            : `${unreadFollows.length} updates from followed authors`,
        detail: `"${first.book.title}" via ${first.via}`,
        tab: "following",
      }
    }
    return null
  }, [seenHonors, onboardingOpen, awardsDrawerOpen, alertSig, dismissedAlertSig, unreadHonorGroups, unreadFollows])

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

  /**
   * Automatically inscribe or promote an author whenever a reader elects a
   * volume to read (Want, Reading, Read, Wax Seal/Save, Crucible Discovery, or
   * Rate >= 3.5★). Respects explicit Muted authors and quietly fetches extra
   * titles in the background for brand-new voices.
   */
  const maybeExpandAuthorForBook = React.useCallback(
    (
      book: BookRecord,
      reason: BookAuthorEngagementReason,
      opts?: { rating?: number; baseState?: SignalState }
    ): { action: "none" | "added" | "promoted"; authorName?: string; tier?: AuthorTier } => {
      const base = opts?.baseState ?? latestStateRef.current
      const res = expandAuthorFromBook(base, {
        book,
        reason,
        todayIso: effectiveToday,
        catalogAuthors: initialAuthors.authors,
        rating: opts?.rating,
      })
      if (res.action === "none" || !res.author) {
        return { action: "none" }
      }
      const author = res.author
      if (res.action === "added") {
        const nextFollows = followAuthor(
          followsRef.current,
          author.id,
          res.state.booksData.books,
          effectiveToday,
          res.state.authorsData.authors
        )
        followsRef.current = nextFollows
        setFollows(nextFollows)
        saveFollows(activeProfileIdRef.current, nextFollows)
      }
      persistState(res.state)

      if (res.action === "added") {
        const knownTags = Object.keys(res.state.tasteData.tag_weights ?? {})
        void fetchBooksForAuthor(author.name, {
          knownTagKeys: knownTags,
          authorId: author.id,
          aliases: author.aliases,
          tier: author.tier,
          fallbackTags: author.tags,
          maxBooks: 3,
          todayIso: effectiveToday,
          language: preferredLanguageRef.current,
        }).then((fetched) => {
          const latest = latestStateRef.current
          const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, fetched)
          if (addedCount > 0) {
            const snap = snapshotFor(merged, followsRef.current, latest.authorsData.authors)
            const syncedFollows = { ...followsRef.current, ...snap }
            followsRef.current = syncedFollows
            setFollows(syncedFollows)
            saveFollows(activeProfileIdRef.current, syncedFollows)
            persistState({
              ...latest,
              booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
            })
          }
        })
      }

      return { action: res.action, authorName: author.name, tier: author.tier }
    },
    [effectiveToday, initialAuthors.authors, persistState]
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
        const exp = maybeExpandAuthorForBook(target, "save", { baseState: res.state })
        setWyrmStirKey((k) => k + 1)
        setBurstKey((k) => k + 1)
        showNotice(
          exp.action === "added" && exp.authorName
            ? `Saved "${target.title}" · Inscribed ${exp.authorName} to Watchlist`
            : `Saved "${target.title}" to your reading list`
        )
      } else {
        showNotice(`Removed "${target.title}" from Saved`)
      }
    },
    [booksData.books, currentSignalState, effectiveToday, maybeExpandAuthorForBook, persistState, showNotice]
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
                user_updated_at: nextUserTimestamp(b.user_updated_at),
              }
            : b
        ),
      }
      const nextState = { authorsData, booksData: nextBooks, tasteData }
      persistState(nextState)
      const exp =
        nextStatus === "want" || nextStatus === "reading" || nextStatus === "read"
          ? maybeExpandAuthorForBook(target, nextStatus, { baseState: nextState })
          : { action: "none" as const }
      const suffix =
        exp.action === "added" && exp.authorName
          ? ` · Inscribed ${exp.authorName} to ${exp.tier === "core" ? "Core" : "Watchlist"}`
          : exp.action === "promoted" && exp.authorName
            ? ` · Promoted ${exp.authorName} to Core Authors`
            : ""
      showNotice(
        nextStatus
          ? `"${target.title}" → ${nextStatus}${suffix}`
          : `Cleared reading status on "${target.title}"`
      )
      if (nextStatus === "read" && !target.rating) {
        setRatePromptBookId(bookId)
      }
    },
    [authorsData, booksData, tasteData, currentSignalState, effectiveToday, maybeExpandAuthorForBook, persistState, showNotice]
  )

  const handleRate = React.useCallback(
    (bookId: string, rating: number) => {
      const target = booksData.books.find((b) => b.id === bookId)
      const res = recordRating(currentSignalState(), { bookId, rating }, effectiveToday)
      if (!res.entry) return
      persistState(res.state)
      const exp =
        target && rating >= 3.5
          ? maybeExpandAuthorForBook(target, "rate", { rating, baseState: res.state })
          : { action: "none" as const }
      if (target) {
        const suffix =
          exp.action === "added" && exp.authorName
            ? ` · Inscribed ${exp.authorName} (${exp.tier === "core" ? "Core" : "Watchlist"})`
            : exp.action === "promoted" && exp.authorName
              ? ` · Promoted ${exp.authorName} to Core`
              : ""
        showNotice(
          rating > 0
            ? `Rated "${target.title}" ${rating}★${suffix}`
            : `Cleared rating for "${target.title}"`
        )
      }
    },
    [booksData.books, currentSignalState, effectiveToday, maybeExpandAuthorForBook, persistState, showNotice]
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
          localStorage.setItem(marginaliaStorageKey(activeProfileIdRef.current), JSON.stringify(next))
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
        saveFollows(activeProfileIdRef.current, next)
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
        saveFollows(activeProfileIdRef.current, next)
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
      const rawBooks: BooksData = {
        ...cur.booksData,
        updated_at: nowIso,
        books: dedupedBase,
      }

      // Gently propagate chosen roster subgenres into the Bayesian prior and
      // seed curated <75% horizon stretch volumes by untracked voices
      const seededTaste = seedTasteFromRoster(cur.tasteData, picked)
      const horizonSeeded = ensureHorizonSeed(
        { authorsData: nextAuthors, tasteData: seededTaste, booksData: rawBooks },
        initialTaste,
        initialBooks
      ).state
      const nextBooks = horizonSeeded.booksData
      const nextTaste = horizonSeeded.tasteData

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
      saveFollows(activeProfileIdRef.current, nextFollows)

      if (isFirstLaunch && picked.length > 0) {
        const zeroSummary = computeEmberglassProgression({
          authors: [],
          books: [],
          taste: { ...initialTaste, feedback_history: [] },
          follows: EMPTY_FOLLOWS,
          marginalia: {},
          customBrews: [],
        })
        progressionRecordRef.current = createBaselineProgressionRecord(zeroSummary)
        prevPointsRef.current = 0
        progressionHydratedRef.current = true
      }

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
            saveFollows(activeProfileIdRef.current, syncedFollows)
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
    [initialBooks, initialTaste, isFirstLaunch, effectiveToday, persistState, showNotice]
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
      saveFollows(activeProfileIdRef.current, nextFollows)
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
          saveFollows(activeProfileIdRef.current, syncedFollows)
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
        saveFollows(activeProfileIdRef.current, nextFollows)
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
      saveFollows(activeProfileIdRef.current, nextFollows)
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
            saveFollows(activeProfileIdRef.current, syncedFollows)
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
    const pid = activeProfileIdRef.current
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
          saveFollows(pid, syncedFollows)
          persistState({
            ...latest,
            booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
          })
        }
      },
    }).then(() => {
      setFetchingStatus(null)
      const scannedIso = new Date().toISOString()
      const nextPref: ScanSteeringPref = { ...steeringPrefRef.current, lastLiveScanAt: scannedIso }
      steeringPrefRef.current = nextPref
      saveScanSteeringPref("emberglass", nextPref, pid)
      setLastScanAt(scannedIso)
      if (totalAdded > 0) {
        showNotice(`Discovered ${totalAdded} new ${totalAdded === 1 ? "volume" : "volumes"}`)
      } else {
        showNotice("All followed authors are up to date")
      }
    })
  }, [effectiveToday, persistState, showNotice])

  const handleSwitchProfile = React.useCallback(
    (profileId: string) => {
      if (cloudTimerRef.current) {
        window.clearTimeout(cloudTimerRef.current)
        cloudTimerRef.current = null
      }
      activeProfileIdRef.current = profileId
      setActiveProfileId(profileId)
      try {
        localStorage.setItem(ACTIVE_PROFILE_KEY, profileId)
      } catch {
        // Ignore storage errors
      }
      setActiveCelebration(null)
      setFloatingEr(null)
      setSpreadBookId(null)
      loadProfileSlot(profileId, preferredLanguageRef.current)
      const found = profilesRef.current.find((p) => p.id === profileId)
      const nextName =
        profileId === "default"
          ? found?.name || localStorage.getItem(PROFILE_NAME_KEY) || ""
          : found?.name ?? ""
      profileNameRef.current = nextName
      setProfileName(nextName)
      const nextCloud = ensureCloudSyncMeta(cloudSyncStorageKey("emberglass", profileId))
      cloudMetaRef.current = nextCloud
      setCloudSyncKey(nextCloud.syncKey)
      setCloudSyncVersion(nextCloud.version)
      setCloudSyncLastAt(nextCloud.lastSyncedAt)
      setCloudSyncStatus(nextCloud.version > 0 ? "synced" : "idle")
      setCloudSyncError(null)
      showNotice(`Switched profile to ${nextName || "Primary Sanctum"}`)
    },
    [loadProfileSlot, showNotice]
  )

  const handleCreateProfile = React.useCallback(
    (rawName: string, mode: "starter" | "blank") => {
      const cleanName = rawName.trim()
      if (!cleanName) return
      if (cloudTimerRef.current) {
        window.clearTimeout(cloudTimerRef.current)
        cloudTimerRef.current = null
      }
      const baseSlug = slugify(cleanName) || "reader"
      const baseId = baseSlug === "default" ? `reader-${Date.now().toString(36).slice(-3)}` : baseSlug
      const id = profilesRef.current.some((p) => p.id === baseId)
        ? `${baseId}-${Date.now().toString(36).slice(-3)}`
        : baseId
      const meta: SanctumProfileMeta = {
        id,
        name: cleanName,
        createdAt: effectiveToday,
      }
      const nextProfiles = [...profilesRef.current, meta]
      profilesRef.current = nextProfiles
      setProfiles(nextProfiles)
      activeProfileIdRef.current = id
      setActiveProfileId(id)
      profileNameRef.current = cleanName
      setProfileName(cleanName)
      try {
        localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(nextProfiles))
        localStorage.setItem(ACTIVE_PROFILE_KEY, id)
        localStorage.setItem(INITIATED_KEY, mode === "starter" ? "showcase" : "custom")
        localStorage.setItem(catalogFpStorageKey(id), upstreamCatalogFp)
      } catch {
        // Ignore storage errors
      }

      const nextAuthors: AuthorsData =
        mode === "starter"
          ? structuredClone(initialAuthors)
          : { schema_version: 2, updated_at: new Date().toISOString(), authors: [] }
      const nextBooks: BooksData =
        mode === "starter"
          ? structuredClone(initialBooks)
          : { schema_version: 2, updated_at: new Date().toISOString(), books: [] }
      const nextTaste: TasteData = structuredClone(initialTaste)
      nextTaste.feedback_history = [
        {
          date: meta.createdAt,
          action: "init",
          target: cleanName,
          note: `Created ${mode} Emberglass profile for ${cleanName}`,
        },
      ]

      const freshFollows = EMPTY_FOLLOWS
      followsRef.current = freshFollows
      setFollows(freshFollows)
      saveFollows(id, freshFollows)
      marginaliaRef.current = {}
      setMarginalia({})
      customBrewsRef.current = []
      setCustomBrews([])

      const freshSummary = computeEmberglassProgression({
        authors: nextAuthors.authors,
        books: nextBooks.books,
        taste: nextTaste,
        follows: freshFollows,
        marginalia: {},
        customBrews: [],
      })
      const freshProg = createBaselineProgressionRecord(freshSummary)
      progressionRecordRef.current = freshProg
      prevPointsRef.current = freshSummary.points
      progressionHydratedRef.current = true
      saveProgressionRecord(freshProg, id)
      setActiveCelebration(null)
      setFloatingEr(null)

      const nextCloud = ensureCloudSyncMeta(cloudSyncStorageKey("emberglass", id))
      cloudMetaRef.current = nextCloud
      setCloudSyncKey(nextCloud.syncKey)
      setCloudSyncVersion(nextCloud.version)
      setCloudSyncLastAt(nextCloud.lastSyncedAt)
      setCloudSyncStatus("idle")
      setCloudSyncError(null)
      const nextSteering = loadScanSteeringPref("emberglass", id)
      steeringPrefRef.current = nextSteering
      setSteeringEnabled(nextSteering.enabled)
      setLastScanAt(nextSteering.lastLiveScanAt ?? nextSteering.lastDropSeenAt)

      persistState({ authorsData: nextAuthors, booksData: nextBooks, tasteData: nextTaste }, { profileId: id })
      showNotice(
        mode === "starter"
          ? `Created "${cleanName}" with starter Fantasy & Mystery shelves`
          : `Created blank archive "${cleanName}"`
      )
    },
    [effectiveToday, initialAuthors, initialBooks, initialTaste, persistState, showNotice, upstreamCatalogFp]
  )

  const handleDeleteProfile = React.useCallback(
    (profileId: string) => {
      if (profileId === "default") return
      const next = profilesRef.current.filter((p) => p.id !== profileId)
      profilesRef.current = next
      setProfiles(next)
      try {
        localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(next))
        localStorage.removeItem(stateStorageKey(profileId))
        localStorage.removeItem(marginaliaStorageKey(profileId))
        localStorage.removeItem(customBrewsStorageKey(profileId))
        localStorage.removeItem(catalogFpStorageKey(profileId))
        localStorage.removeItem(followsStorageKey(profileId))
        localStorage.removeItem(progressionStorageKey(profileId))
        localStorage.removeItem(cloudSyncStorageKey("emberglass", profileId))
        localStorage.removeItem(scanSteeringPrefKey("emberglass", profileId))
      } catch {
        // Ignore storage errors
      }
      if (activeProfileIdRef.current === profileId) {
        handleSwitchProfile("default")
      } else {
        showNotice("Deleted local profile")
      }
    },
    [handleSwitchProfile, showNotice]
  )

  const handleExportPersonalIcs = React.useCallback(() => {
    const { ics, eventCount, filename } = buildPersonalReleaseIcs({
      app: "emberglass",
      profileName: profileNameRef.current || undefined,
      books: scoredBooks,
      authors: authorsData.authors,
      follows: followsRef.current,
      todayIso: effectiveToday,
    })
    if (!exportViaAndroidBridge(filename, "text/calendar", ics)) {
      const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    }
    showNotice(
      eventCount > 0
        ? `Exported ${eventCount} upcoming ${eventCount === 1 ? "release" : "releases"} (.ics)`
        : "Exported calendar (.ics) — follow authors or wax-seal upcoming books to populate events"
    )
  }, [authorsData.authors, effectiveToday, scoredBooks, showNotice])

  const handleImportCompanionAuthors = React.useCallback(async () => {
    if (importingCrossover) return
    const syncKey = cloudMetaRef.current?.syncKey || cloudSyncKey
    if (!syncKey) {
      showNotice("Connect Cloud Sync first so Emberglass can decrypt your Perihelion vault")
      return
    }
    setImportingCrossover(true)
    try {
      const cur = latestStateRef.current
      const allowedKeys = Object.keys(cur.tasteData.tag_weights ?? {})
      const res = await fetchCompanionCrossoverAuthors({
        currentApp: "emberglass",
        syncKey,
        existingAuthors: cur.authorsData.authors,
        allowedTagKeys: allowedKeys,
      })
      if (res.status !== "ok") {
        showNotice(res.message)
        return
      }
      if (res.candidates.length === 0) {
        showNotice("All active authors from your Perihelion vault are already inscribed here")
        return
      }
      let working: SignalState = cur
      const importedAuthors: Author[] = []
      for (const cand of res.candidates) {
        const added = recordAddAuthor(
          working,
          {
            id: cand.id,
            name: cand.name,
            tier: cand.tier,
            tags: cand.mappedTags,
            notable_works: cand.notable_works,
            aliases: cand.aliases,
          },
          effectiveToday
        )
        if (added.entry) {
          working = added.state
          const inserted = working.authorsData.authors.at(-1)
          if (inserted) importedAuthors.push(inserted)
        }
      }
      if (importedAuthors.length === 0) {
        showNotice("Crossover roster is already up to date")
        return
      }
      const pid = activeProfileIdRef.current
      const nextFollows = followAuthors(
        followsRef.current,
        importedAuthors.map((a) => a.id),
        working.booksData.books,
        effectiveToday,
        working.authorsData.authors
      )
      followsRef.current = nextFollows
      setFollows(nextFollows)
      saveFollows(pid, nextFollows)
      persistState(working)
      showNotice(
        `Imported ${importedAuthors.length} crossover ${importedAuthors.length === 1 ? "author" : "authors"} from Perihelion — fetching live volumes…`
      )
      setFetchingStatus(`Fetching volumes for ${importedAuthors.length} crossover authors…`)
      void fetchBooksForRoster(importedAuthors, allowedKeys, {
        maxPerAuthor: 3,
        todayIso: effectiveToday,
        language: preferredLanguageRef.current,
        onBatch: (batch) => {
          const latest = latestStateRef.current
          const { books: merged, addedCount } = mergeFetchedBooks(latest.booksData.books, batch)
          if (addedCount > 0) {
            const snap = snapshotFor(merged, followsRef.current, latest.authorsData.authors)
            const syncedFollows = { ...followsRef.current, ...snap }
            followsRef.current = syncedFollows
            setFollows(syncedFollows)
            saveFollows(pid, syncedFollows)
            persistState({
              ...latest,
              booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
            })
          }
        },
      }).finally(() => setFetchingStatus(null))
    } finally {
      setImportingCrossover(false)
    }
  }, [cloudSyncKey, effectiveToday, importingCrossover, persistState, showNotice])

  const handleLoadShowcase = React.useCallback(() => {
    progressionHydratedRef.current = false
    prevPointsRef.current = null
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
      const pid = activeProfileIdRef.current
      profileNameRef.current = nextName
      setProfileName(nextName)
      const nextProfiles = profilesRef.current.map((p) => (p.id === pid ? { ...p, name: nextName } : p))
      profilesRef.current = nextProfiles
      setProfiles(nextProfiles)
      let initiated = false
      try {
        localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(nextProfiles))
        if (pid === "default") localStorage.setItem(PROFILE_NAME_KEY, nextName)
        initiated = Boolean(localStorage.getItem(INITIATED_KEY))
      } catch {
        // Ignore storage errors
      }
      // Never push an un-quizzed default vault to Cloud Sync while Step 1 onboarding is still open.
      if (initiated) {
        mirrorToLinkedFile(latestStateRef.current, followsRef.current, marginaliaRef.current, nextName)
      }
    },
    [mirrorToLinkedFile]
  )

  const handleExportArchive = React.useCallback(() => {
    const payload = buildEnvelope(latestStateRef.current)
    const jsonText = JSON.stringify(payload, null, 2)
    const nameSlug = payload.profile_name ? slugify(payload.profile_name) : ""
    const filename = nameSlug
      ? `emberglass-${nameSlug}-profile-${effectiveToday}.json`
      : `emberglass-profile-${effectiveToday}.json`
    if (!exportViaAndroidBridge(filename, "application/json", jsonText)) {
      const blob = new Blob([jsonText], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    }
    try {
      localStorage.setItem(SAVE_NUDGE_DISMISSED_KEY, "1")
    } catch {
      // Ignore errors
    }
    setSaveNudgeDismissed(true)
    showNotice("Downloaded local profile backup")
  }, [buildEnvelope, effectiveToday, showNotice])

  const applyMemoryEnvelope = React.useCallback(
    (env: MemoryFileEnvelope, opts?: { skipCloudPush?: boolean }) => {
      const pid = activeProfileIdRef.current
      if (env.profile_name !== undefined) {
        profileNameRef.current = env.profile_name
        setProfileName(env.profile_name)
        const nextProfiles = profilesRef.current.map((p) =>
          p.id === pid ? { ...p, name: env.profile_name ?? p.name } : p
        )
        profilesRef.current = nextProfiles
        setProfiles(nextProfiles)
        try {
          localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(nextProfiles))
          if (pid === "default") localStorage.setItem(PROFILE_NAME_KEY, env.profile_name)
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
        saveFollows(pid, env.follows)
      }
      if (env.seen_honors) {
        const nextSeen = new Set(env.seen_honors)
        seenHonorsRef.current = nextSeen
        setSeenHonors(nextSeen)
        try {
          localStorage.setItem(HONOR_SEEN_KEY, JSON.stringify(env.seen_honors))
        } catch {
          // Ignore storage errors
        }
      }
      if (env.marginalia) {
        marginaliaRef.current = env.marginalia
        setMarginalia(env.marginalia)
        try {
          localStorage.setItem(marginaliaStorageKey(pid), JSON.stringify(env.marginalia))
        } catch {
          // Ignore errors
        }
      }
      if (env.custom_brews) {
        customBrewsRef.current = env.custom_brews
        setCustomBrews(env.custom_brews)
        try {
          localStorage.setItem(customBrewsStorageKey(pid), JSON.stringify(env.custom_brews))
        } catch {
          // Ignore errors
        }
      }
      if (env.progression) {
        progressionRecordRef.current = env.progression
        saveProgressionRecord(env.progression, pid)
      }
      progressionHydratedRef.current = false
      prevPointsRef.current = null
      const seededState = ensureHorizonSeed(env.state, initialTaste, initialBooks, { skipIfBlank: true }).state
      persistState(seededState, opts)
      try {
        localStorage.setItem(INITIATED_KEY, "custom")
        localStorage.setItem(PROFILE_WIZARD_KEY, "done")
        localStorage.setItem(SAVE_NUDGE_DISMISSED_KEY, "1")
        if (env.catalog_fingerprint) localStorage.setItem(catalogFpStorageKey(pid), env.catalog_fingerprint)
      } catch {
        // Ignore errors
      }
      setSaveNudgeDismissed(true)
      setIsFirstLaunch(false)
      setOnboardingOpen(false)
    },
    [persistState, initialTaste, initialBooks]
  )
  React.useEffect(() => {
    applyEnvelopeRef.current = applyMemoryEnvelope
  }, [applyMemoryEnvelope])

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
    const pid = activeProfileIdRef.current
    const initiatedMode = typeof window !== "undefined" ? localStorage.getItem(INITIATED_KEY) : null
    const includeNewStarterBooks = pid === "default" && initiatedMode !== "custom"
    const merged = mergeCatalogUpdateSafely(latestStateRef.current, upstreamSnapshot, {
      includeNewStarterBooks,
    })
    persistState(merged)
    try {
      localStorage.setItem(catalogFpStorageKey(pid), upstreamCatalogFp)
    } catch {
      // Ignore storage errors
    }
    setPendingUpdate(null)
    showNotice("Merged archive updates while keeping all your ratings, authors & notes")
  }, [upstreamSnapshot, upstreamCatalogFp, persistState, showNotice])

  const handleDismissUpstreamUpdate = React.useCallback(() => {
    try {
      localStorage.setItem(catalogFpStorageKey(activeProfileIdRef.current), upstreamCatalogFp)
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
        const nextState: SignalState = {
          ...latest,
          booksData: { ...latest.booksData, updated_at: new Date().toISOString(), books: merged },
        }
        persistState(nextState)
        const exp = maybeExpandAuthorForBook(rec, "discover", { baseState: nextState })
        setBurstKey((k) => k + 1)
        showNotice(
          exp.action === "added" && exp.authorName
            ? `Added "${rec.title}" · Inscribed ${exp.authorName} to Watchlist`
            : `Added "${rec.title}" to your library`
        )
      } else {
        showNotice(`"${rec.title}" is already in your library`)
      }
    },
    [maybeExpandAuthorForBook, persistState, showNotice]
  )

  const handleThemeDecision = React.useCallback(
    (args: ThemeDecisionArgs) => {
      const r = recordThemeDecision(latestStateRef.current, args, effectiveToday, effectiveThemesData)
      if (!r.entry) return
      persistState(r.state)
      const label = themeCandidates.find((t) => t.key === args.theme)?.label ?? args.theme
      showNotice(
        args.decision === "accept"
          ? `Accepted theme "${label}" into your archive`
          : args.decision === "reject"
            ? `Dismissed theme "${label}"`
            : `Updated theme "${label}"`
      )
    },
    [effectiveToday, effectiveThemesData, persistState, themeCandidates, showNotice]
  )

  const handleAddCustomTheme = React.useCallback(
    (rawName: string) => {
      const clean = rawName.trim()
      if (!clean) return
      const key = slugifyTheme(clean)
      if (!key) return
      const latest = latestStateRef.current
      if (latest.tasteData.tag_weights[key]) {
        showNotice(`Theme "${clean}" is already tracked`)
        return
      }
      const nextTaste: TasteData = {
        ...latest.tasteData,
        tag_weights: {
          ...latest.tasteData.tag_weights,
          [key]: {
            label: clean,
            weight: 1.08,
            description: `Custom horizon theme added by reader`,
          },
        },
        feedback_history: [
          {
            date: effectiveToday,
            action: "theme_add",
            target: clean,
            note: `Added custom horizon theme "${clean}" (1.08×)`,
          },
          ...latest.tasteData.feedback_history,
        ],
      }
      nextTaste.discovery_focus = computeDiscoveryFocus(nextTaste)
      persistState({ ...latest, tasteData: nextTaste })
      setBurstKey((k) => k + 1)
      showNotice(`Tracking new theme "${clean}" — click Scout to pull books live`)
    },
    [effectiveToday, persistState, showNotice]
  )

  const handleScoutThemeLive = React.useCallback(
    async (themeKey: string, label: string) => {
      if (scoutingThemeKey) return
      setScoutingThemeKey(themeKey)
      try {
        const latest = latestStateRef.current
        const excludeIds = new Set(latest.booksData.books.map((b) => b.id))
        const excludeNormTitles = new Set(
          latest.booksData.books.map((b) => normalize(stripSeriesSuffix(b.title)))
        )
        const query = themeSearchQuery(themeKey, label)
        const raw = await searchBooksLiveByQuery(query, {
          knownTagKeys: Object.keys(latest.tasteData.tag_weights ?? {}),
          fallbackTags: [themeKey],
          excludeIds,
          excludeNormTitles,
          limit: 12,
          todayIso: effectiveToday,
          language: preferredLanguageRef.current,
        })
        // J11: drop query-only matches and confident dislikes, keep the 5 with the most upside.
        const found = screenScouted(model, raw, { fallbackTags: [themeKey], limit: 5 })
        if (found.length === 0) {
          showNotice(`No fresh volumes returned right now for ${label}`)
          return
        }
        const cur = latestStateRef.current
        const { books: merged, addedCount } = mergeFetchedBooks(cur.booksData.books, found)
        if (addedCount > 0) {
          persistState({
            ...cur,
            booksData: { ...cur.booksData, updated_at: new Date().toISOString(), books: merged },
          })
          setBurstKey((k) => k + 1)
          showNotice(
            `Scouted ${addedCount} fresh ${addedCount === 1 ? "volume" : "volumes"} for ${label} (<75% Horizons)`
          )
        } else {
          showNotice(`Top volumes for ${label} are already in your archive`)
        }
      } finally {
        setScoutingThemeKey(null)
      }
    },
    [scoutingThemeKey, effectiveToday, persistState, showNotice, model]
  )

  const handleSaveCustomBrew = React.useCallback(
    (brew: SavedCrucibleBrew) => {
      setCustomBrews((prev) => {
        if (prev.some((b) => b.id === brew.id)) return prev
        const next = [brew, ...prev].slice(0, 6)
        customBrewsRef.current = next
        try {
          localStorage.setItem(customBrewsStorageKey(activeProfileIdRef.current), JSON.stringify(next))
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
          localStorage.setItem(customBrewsStorageKey(activeProfileIdRef.current), JSON.stringify(next))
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

  // Publish live rank & archive summary to the Android Compose Portal card
  React.useEffect(() => {
    if (!androidPortal) return
    const nextUpcoming = scoredBooks
      .filter((b) => b.user_signal !== "dismissed" && b.days_until_release !== null && b.days_until_release >= 0)
      .sort((a, b) => (a.days_until_release ?? 0) - (b.days_until_release ?? 0))[0]
    publishSkinSummaryToPortal({
      skin: "emberglass",
      profileName: profileName.trim() || "Sanctum Keeper",
      rankTitle: progression.rank.title,
      points: progression.points,
      pointsUnit: "ER",
      accentHex: progression.rank.accentHex,
      authorsCount: authorsData.authors.filter((a) => a.tier !== "muted").length,
      booksCount: booksData.books.filter((b) => b.user_signal !== "dismissed").length,
      nextReleaseTitle: nextUpcoming?.title,
    })
  }, [
    androidPortal,
    profileName,
    progression.rank.title,
    progression.points,
    progression.rank.accentHex,
    authorsData.authors,
    booksData.books,
    scoredBooks,
  ])

  // Layered Android hardware/gesture Back navigation before returning to Skin Portal
  React.useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (activeCelebration) {
        setActiveCelebration(null)
        return true
      }
      if (onboardingOpen && canCloseOnboarding) {
        setOnboardingOpen(false)
        return true
      }
      if (paletteOpen) {
        setPaletteOpen(false)
        return true
      }
      if (ratePromptBookId) {
        setRatePromptBookId(null)
        return true
      }
      if (standingDrawerOpen) {
        setStandingDrawerOpen(false)
        return true
      }
      if (awardsDrawerOpen) {
        setAwardsDrawerOpen(false)
        return true
      }
      if (spreadBookId) {
        setSpreadBookId(null)
        return true
      }
      if (loupePinned) {
        setLoupePinned(false)
        return true
      }
      if (activeChapter !== "library") {
        setActiveChapter("library")
        return true
      }
      return false
    })
  }, [
    activeCelebration,
    onboardingOpen,
    canCloseOnboarding,
    paletteOpen,
    ratePromptBookId,
    standingDrawerOpen,
    awardsDrawerOpen,
    spreadBookId,
    loupePinned,
    activeChapter,
  ])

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
        unreadAlertsCount={unreadAlertsCount}
        onOpenAlerts={() => {
          setAlertTab(unreadHonorGroups.length === 0 && unreadFollows.length > 0 ? "following" : "awards")
          if (alertSig) setDismissedAlertSig(alertSig)
          setAwardsDrawerOpen(true)
        }}
        progression={progression}
        floatingEr={floatingEr}
        onOpenStanding={() => setStandingDrawerOpen(true)}
        profileName={profileName}
        onChangeProfileName={handleChangeProfileName}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onSwitchProfile={handleSwitchProfile}
        onCreateProfile={handleCreateProfile}
        onDeleteProfile={handleDeleteProfile}
        onExportPersonalIcs={handleExportPersonalIcs}
        cloudSyncKey={cloudSyncKey}
        cloudSyncStatus={cloudSyncStatus}
        cloudSyncVersion={cloudSyncVersion}
        cloudSyncLastAt={cloudSyncLastAt}
        cloudSyncError={cloudSyncError}
        onSyncCloudNow={() => {
          void flushCloudSyncNow(false)
        }}
        onLinkCloudKey={handleLinkCloudKey}
        linkedFileName={linkedFileName}
        linkedFileNeedsReconnect={linkedFileNeedsReconnect}
        supportsDiskMemory={diskSupported}
        onLinkNewMemoryFile={handleLinkNewMemoryFile}
        onOpenMemoryFile={handleOpenMemoryFile}
        onReconnectMemoryFile={handleReconnectMemoryFile}
        onUnlinkMemoryFile={handleUnlinkMemoryFile}
        onExportArchive={handleExportArchive}
        onImportArchive={handleImportArchive}
        steeringEnabled={steeringEnabled}
        onToggleSteering={handleToggleSteering}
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
        {/* Visible Dismissible Save-Profile Nudge (only if neither Cloud Sync nor local file is active) */}
        {handleChecked && !onboardingOpen && !linkedFileName && !cloudSyncKey && !saveNudgeDismissed && (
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
              dynamicThemes={dynamicThemes}
              scoutingThemeKey={scoutingThemeKey}
              wyrmStirKey={wyrmStirKey}
              onSpotlightChange={setSpotlightBook}
              onOpenBook={(b) => setSpreadBookId(b.id)}
              onHoverBookId={setHoveredBookId}
              onToggleSeal={handleToggleSeal}
              onChangeStatus={handleChangeStatus}
              onRate={handleRate}
              onMixInCrucible={handleMixInCrucible}
              onScoutTheme={(k, lbl) => void handleScoutThemeLive(k, lbl)}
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
              dynamicThemes={dynamicThemes}
              scoutingThemeKey={scoutingThemeKey}
              onOpenBook={(b) => setSpreadBookId(b.id)}
              onHoverBookId={setHoveredBookId}
              onToggleSeal={handleToggleSeal}
              onChangeStatus={handleChangeStatus}
              onScoutTheme={(k, lbl) => void handleScoutThemeLive(k, lbl)}
              onSwitchToStage={() => setLibraryView("stage")}
              onOpenInitiation={openAuthorsSetup}
            />
          ))}

        {activeChapter === "crucible" && (
          <ScryingCrucible
            key={crucibleSessionKey}
            books={scoredBooks}
            taste={tasteData}
            horizonNudges={horizonNudges}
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
            dynamicThemes={dynamicThemes}
            horizonNudges={horizonNudges}
            themeCandidates={themeCandidates}
            scoutingThemeKey={scoutingThemeKey}
            todayIso={todayIso}
            onRecordMatchup={handleRecordMatchup}
            onOpenBook={(b) => setSpreadBookId(b.id)}
            onToggleSeal={handleToggleSeal}
            onMixInCrucible={handleMixInCrucible}
            onThemeDecision={handleThemeDecision}
            onAddCustomTheme={handleAddCustomTheme}
            onScoutTheme={(k, lbl) => void handleScoutThemeLive(k, lbl)}
            steeringEnabled={steeringEnabled}
          />
        )}

        {activeChapter === "authors" && (
          <ArchiveLedger
            books={scoredBooks}
            authors={authorsData.authors}
            taste={tasteData}
            follows={follows}
            marginalia={marginalia}
            progression={progression}
            onOpenStandingDrawer={() => setStandingDrawerOpen(true)}
            fetchingStatus={fetchingStatus}
            preferredLanguage={preferredLanguage}
            cloudSyncKey={cloudSyncKey}
            cloudSyncStatus={cloudSyncStatus}
            cloudSyncVersion={cloudSyncVersion}
            cloudSyncLastAt={cloudSyncLastAt}
            cloudSyncError={cloudSyncError}
            onSyncCloudNow={() => {
              void flushCloudSyncNow(false)
            }}
            onLinkCloudKey={handleLinkCloudKey}
            steeringEnabled={steeringEnabled}
            onToggleSteering={handleToggleSteering}
            lastScanAt={lastScanAt}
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
            onExportPersonalIcs={handleExportPersonalIcs}
            importingCrossover={importingCrossover}
            onImportCompanionAuthors={() => void handleImportCompanionAuthors()}
            profiles={profiles}
            activeProfileId={activeProfileId}
            onSwitchProfile={handleSwitchProfile}
            onCreateProfile={handleCreateProfile}
            onDeleteProfile={handleDeleteProfile}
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
        cloudSyncKey={cloudSyncKey}
        onLinkCloudKey={handleLinkCloudKey}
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

      {/* Award Watch & Following Alerts Drawer */}
      <AwardWatchDrawer
        open={awardsDrawerOpen}
        onOpenChange={setAwardsDrawerOpen}
        tab={alertTab}
        onTabChange={setAlertTab}
        alerts={honorAlerts}
        seenHonorKeys={seenHonorKeys}
        followAlerts={followAlerts}
        follows={follows}
        books={scoredBooks}
        authors={authorsData.authors}
        todayIso={effectiveToday}
        onOpenBookFromHonor={(bookId, keys) => {
          markHonorsSeen(keys)
          setAwardsDrawerOpen(false)
          setSpreadBookId(bookId)
        }}
        onMarkAllHonorsRead={() => markHonorsSeen(honorAlerts.map((a) => a.key))}
        onOpenBookFromFollow={(bookId, alertKey) => {
          if (alertKey) {
            const alert = followAlerts.find((a) => a.key === alertKey)
            if (alert) {
              const next = markAlertsSeen(followsRef.current, [alert])
              followsRef.current = next
              setFollows(next)
              saveFollows(activeProfileIdRef.current, next)
              mirrorToLinkedFile(latestStateRef.current, next)
            }
          }
          setAwardsDrawerOpen(false)
          setSpreadBookId(bookId)
        }}
        onMarkAllFollowsRead={() => {
          const next = markAlertsSeen(followsRef.current, unreadFollows)
          followsRef.current = next
          setFollows(next)
          saveFollows(activeProfileIdRef.current, next)
          mirrorToLinkedFile(latestStateRef.current, next)
        }}
        onToggleFollowAuthor={handleToggleFollowAuthor}
        onToggleFollowSeries={handleToggleFollowSeries}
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

      {/* Actionable Award / Follow Alert Whisper (only for genuinely new unseen alerts) */}
      {alertWhisper && !onboardingOpen && !fetchingStatus && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-20 z-90 flex max-w-sm items-center gap-3 rounded-lg border border-[#cfa15a]/55 bg-[#15100e]/96 px-4 py-3 text-xs text-[#f5ebd8] shadow-2xl backdrop-blur-md md:bottom-5"
        >
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[10px] font-semibold tracking-wider text-[#f0c784] uppercase">
              {alertWhisper.title}
            </div>
            <div className="mt-0.5 truncate text-[11.5px] text-[#dfd4c2]">{alertWhisper.detail}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAlertTab(alertWhisper.tab)
              if (alertSig) setDismissedAlertSig(alertSig)
              setAwardsDrawerOpen(true)
            }}
            className="shrink-0 cursor-pointer rounded border border-[#d8863c]/75 bg-[#2d1b11] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#f9ebd4] uppercase hover:bg-[#3f2617]"
          >
            View
          </button>
          <button
            type="button"
            onClick={() => setDismissedAlertSig(alertSig)}
            aria-label="Dismiss alert"
            className="shrink-0 cursor-pointer px-1 font-mono text-sm text-[#9b907f] hover:text-white"
          >
            ×
          </button>
        </div>
      )}

      {/* Quiet Dark-Vellum Status Whisper */}
      {notice && !fetchingStatus && !alertWhisper && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-20 z-90 rounded border border-[#cfa15a]/45 bg-[#120e0f]/95 px-4 py-2 font-mono text-[11px] text-[#f0dec0] shadow-2xl md:bottom-5"
        >
          {notice}
        </div>
      )}

      {/* Archivist Standing Drawer & Renown Threshold Celebrations */}
      <SanctumStandingDrawer
        open={standingDrawerOpen}
        onOpenChange={setStandingDrawerOpen}
        summary={progression}
        profileName={profileName}
        onPreviewRank={handlePreviewRankAnimation}
      />

      <SanctumCelebrationOverlay
        celebration={activeCelebration}
        onDismiss={() => setActiveCelebration(null)}
        onOpenStandingDrawer={() => setStandingDrawerOpen(true)}
      />
    </div>
  )
}
