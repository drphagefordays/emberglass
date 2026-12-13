"use client"

import * as React from "react"
import { Button } from "@ui-sdk/react/button"
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control"
import { useShortcut, useShortcutHint } from "@ui-sdk/react/shortcuts"
import {
  Timeline,
  TimelineConnector,
  TimelineDescription,
  TimelineItem,
  TimelineMarker,
  TimelineTime,
  TimelineTitle,
} from "@ui-sdk/react/timeline"
import {
  Toast,
  ToastAction,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from "@ui-sdk/react/toast"
import {
  BellIcon,
  BookOpenIcon,
  BookPlusIcon,
  CloudRainIcon,
  CloudUploadIcon,
  CompassIcon,
  EyeIcon,
  FlameIcon,
  LibraryIcon,
  ListIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  StarIcon,
  UsersIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react"
import type {
  Author,
  AuthorsData,
  AuthorTier,
  BookRecord,
  BooksData,
  ReadingStatus,
  RunsData,
  ScoredBook,
  TasteData,
  ThemesData,
} from "@/lib/types"
import {
  computeDiscoveryFocus,
  formatPrediction,
  localIsoDate,
  scoreBooks,
  slugify,
  type ModelScoredBook,
} from "@/lib/scoring"
import { buildModel, savePosterior, tagWeightView, type ModelInputs, type ThemeDecisionArgs } from "@/lib/model"
import {
  ARCHETYPES,
  LEGACY_PAIRS,
  answeredPairKeys,
  certainty,
  matchupProbe,
  pairRecord,
  pickMatchups,
  pickTriageRound,
  readChanceOf,
  shouldStop,
  triageProbe,
  type Matchup,
  type Probe,
} from "@/lib/calibration"
import { isBacklist, onReleaseRadar, releaseLabel } from "@/lib/backlist"
import {
  recordAddAuthor,
  recordAlreadyRead,
  recordBoost,
  recordDismiss,
  recordDnf,
  recordLog,
  recordMatchup,
  recordMoveAuthor,
  recordRating,
  recordThemeDecision,
  recordTriage,
  type SignalResult,
  type SignalState,
} from "@/lib/signals"
import { mergeProfileData, rebaseAfterSync, sameContent } from "@/lib/merge"
import { parseSnapshot } from "@/lib/schema"
import { syncToGitHub } from "@/lib/sync"
import { NO_HINTS, compareByHints, type DiscoveryHints } from "@/lib/discovery-hints"
import { BookDossier } from "./book-dossier"
import { CalibrationDeck, type TasteMatchup } from "./calibration-deck"
import { CommandPalette } from "./command-palette"
import { RatePrompt } from "./rate-prompt"
import {
  AuthorsDrawer,
  LogBookDrawer,
  ProfileDrawer,
  SyncDrawer,
  TasteDrawer,
  type LogBookInput,
  type SoftProfileMeta,
} from "./drawers"
import { firstSubgenreEmblem, patchSrcById, spritePath, surfacePath } from "@/lib/assets"
import { buildDynamicThemes, slugifyTheme, themeDistribution } from "@/lib/themes"
import { SpriteAnimation } from "./sprite-animation"
import { DecodedText } from "./decoded-text"
import { OrbitalBridge } from "./orbital-bridge"
import { OrbitalTrajectory } from "./orbital-trajectory"
import { HonorPip } from "./honor-badge"
import { AwardWatchDrawer, type AlertTab } from "./award-watch"
import { FollowingPanel } from "./following-panel"
import {
  EMPTY_FOLLOWS,
  collectFollowAlerts,
  loadFollows,
  makeAuthorResolver,
  markAlertsSeen,
  saveFollows,
  seriesKey,
  seriesOf,
  toggleAuthor,
  toggleSeries,
  type FollowState,
} from "@/lib/follows"
import { ReadingLogDrawer, type ReadingProgressPatch } from "./reading-log"
import { rankQueue } from "@/lib/reading-stats"
import { awardInfo, collectHonorAlerts, honorStageLabel, isWin, seenAlertKeys, unseenHonorAlerts } from "@/lib/honors"
import { TasteDrift } from "./taste-drift"
import { WildcardCard } from "./wildcard-card"
import { BookConstellation } from "./book-constellation"
import { LaunchSequence } from "./launch-sequence"
import { ScryingLoupe } from "./scrying-loupe"
import { AuthorOnboarding } from "./author-onboarding"
import { playPageTurn, playWaxSeal, setFoleyEnabled, syncRainAmbience } from "@/lib/sanctum-audio"
import { estimateFinish } from "@/lib/reading-stats"
import { recordTune } from "@/lib/taste-history"
import { getPrimarySubgenre, getSubgenreStyle } from "@/lib/subgenres"

const LOCAL_STATE_KEY = "emberglass_local_state_v1"
const PROFILES_INDEX_KEY = "emberglass_profiles_index_v1"
const ACTIVE_PROFILE_KEY = "emberglass_active_profile_v1"
const HONOR_SEEN_KEY = "emberglass_honor_seen_v1"
const MOOD_KEY = "emberglass_sanctum_mood_v1"

type SanctumMood = "tallow" | "storm" | "moonlight"

const SANCTUM_MOODS: { id: SanctumMood; label: string; hint: string }[] = [
  { id: "tallow", label: "Tallow & Coal", hint: "Low hearthlight & drifting coal embers" },
  { id: "storm", label: "Storm-Lashed Glass", hint: "Rain on the conservatory glass & distant storm" },
  { id: "moonlight", label: "Iron-Gall Moonlight", hint: "Cold abbey moonlight across the archive" },
]

const DEFAULT_PROFILE: SoftProfileMeta = {
  id: "default",
  name: "Archivist",
  createdAt: "2026-12-13",
  patchId: "patch-1",
}

const subscribeToNothing = () => () => {}

/** Award key → taste.award_boosts name, for the model's honor features. */
const AWARD_BOOST_OF = (key: string) => awardInfo(key).boost

/*
 * Each upcoming release in the timeline gets a small orbit around its marker
 * that tightens as the release approaches (perihelion = closest approach).
 * The radius shrinks linearly over the last 120 days, and the period follows
 * Kepler's third law, T ∝ r^1.5, so closer releases also orbit faster.
 */
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
function waypointKey(iso?: string): string {
  return iso && iso.length >= 7 ? iso.slice(0, 7) : "tba"
}
function waypointLabel(key: string, todayIso: string | null): string {
  if (key === "tba") return "Date TBA"
  const label = `${MONTH_LABELS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`
  return todayIso?.startsWith(key) ? `${label} · Now` : label
}

const PROXIMITY_WINDOW_DAYS = 120
function orbitalProximity(days: number | null) {
  if (days === null || days < 0 || days > PROXIMITY_WINDOW_DAYS) return null
  const far = days / PROXIMITY_WINDOW_DAYS // 0 at release day … 1 at window edge
  const radius = 18 + far * 9
  return {
    radius: Math.round(radius * 10) / 10,
    period: Math.round(4 * Math.pow(radius / 18, 1.5) * 100) / 100,
    strength: Math.round((1 - far * 0.7) * 100) / 100,
  }
}

function profileStorageKey(profileId: string): string {
  return profileId === "default"
    ? LOCAL_STATE_KEY
    : `emberglass_profile_${profileId}_v1`
}

interface BookRadarWorkspaceProps {
  initialAuthors: AuthorsData
  initialTaste: TasteData
  initialBooks: BooksData
  initialRuns: RunsData
  /** Weekly-enrichment tie-breakers for ranking (lib/discovery-hints.ts). */
  discoveryHints?: DiscoveryHints
  /** Theme vocabulary from data/themes.json (plan F); decisions replay from feedback_history. */
  themesData?: ThemesData
}

export function BookRadarWorkspace({
  initialAuthors,
  initialTaste,
  initialBooks,
  initialRuns,
  discoveryHints = NO_HINTS,
  themesData,
}: BookRadarWorkspaceProps) {
  const [toaster] = React.useState(() => createToaster())
  React.useEffect(() => () => toaster.dismiss(), [toaster])

  const [authorsData, setAuthorsData] = React.useState<AuthorsData>(initialAuthors)
  const [tasteData, setTasteData] = React.useState<TasteData>(initialTaste)
  const [booksData, setBooksData] = React.useState<BooksData>(initialBooks)
  // Latest state for async handlers (A6: actions taken while a sync is in flight must survive it).
  const latestRef = React.useRef({ authorsData, tasteData, booksData })
  React.useEffect(() => {
    latestRef.current = { authorsData, tasteData, booksData }
  }, [authorsData, tasteData, booksData])
  const [dirty, setDirty] = React.useState(false)

  const [tierFilter, setTierFilter] = React.useState<string>("all")
  const [sortBy, setSortBy] = React.useState<"date" | "score">("date")
  const [query, setQuery] = React.useState("")
  const [selectedBookId, setSelectedBookId] = React.useState<string | null>(
    initialBooks.books[0]?.id ?? null
  )

  const [calOpen, setCalOpen] = React.useState(false)
  const [dossierOpen, setDossierOpen] = React.useState(false)
  const [manifestOpen, setManifestOpen] = React.useState(false)
  const [lens, setLens] = React.useState<"trajectory" | "galaxy">("trajectory")
  const [activeThemeKey, setActiveThemeKey] = React.useState<string | null>(null)
  const [addingTheme, setAddingTheme] = React.useState(false)
  const [newThemeName, setNewThemeName] = React.useState("")
  const [brandDecodeKey, setBrandDecodeKey] = React.useState(0)
  const [boostWave, setBoostWave] = React.useState<{ bookId: string; seq: number } | null>(null)
  const [calMode, setCalMode] = React.useState<"triage" | "matchup">("triage")
  const [calIndex, setCalIndex] = React.useState(0)
  // The model's subgenre weights (slider scale) when the round started, so
  // the end of a round can show how far the answers moved them.
  const [calBaseline, setCalBaseline] = React.useState<Record<string, number> | null>(null)
  const [calRoundSeed, setCalRoundSeed] = React.useState(0)
  // The round's cards are frozen at the first answer, so answering a card
  // (which changes the model and the pool) can't reshuffle the cards still
  // to come. Matchups are generated, so the cards themselves are frozen.
  const [calFrozenIds, setCalFrozenIds] = React.useState<string[] | null>(null)
  const [calFrozenMatchups, setCalFrozenMatchups] = React.useState<Matchup[] | null>(null)
  const [ratePromptId, setRatePromptId] = React.useState<string | null>(null)

  const [commandOpen, setCommandOpen] = React.useState(false)
  const [authorsOpen, setAuthorsOpen] = React.useState(false)
  const [tasteOpen, setTasteOpen] = React.useState(false)
  const [syncOpen, setSyncOpen] = React.useState(false)
  const [logBookOpen, setLogBookOpen] = React.useState(false)
  const [readingLogOpen, setReadingLogOpen] = React.useState(false)
  const [profileOpen, setProfileOpen] = React.useState(false)
  const [awardsOpen, setAwardsOpen] = React.useState(false)
  const [alertTab, setAlertTab] = React.useState<AlertTab>("awards")
  // Followed authors/series, per profile. Null until localStorage is read.
  const [follows, setFollows] = React.useState<FollowState | null>(null)
  // Honor alerts already looked at. Null until localStorage is read, so the
  // server render and first paint never count everything as unread.
  const [seenHonors, setSeenHonors] = React.useState<Set<string> | null>(null)

  const [profiles, setProfiles] = React.useState<SoftProfileMeta[]>([DEFAULT_PROFILE])
  const [activeProfileId, setActiveProfileId] = React.useState<string>("default")

  const [ghRepo, setGhRepo] = React.useState("drphagefordays/emberglass")
  const [ghBranch, setGhBranch] = React.useState("main")
  const [ghToken, setGhToken] = React.useState("")
  const [scryLocked, setScryLocked] = React.useState(false)
  const [shiftHeld, setShiftHeld] = React.useState(false)
  const [hoveredStageBook, setHoveredStageBook] = React.useState<ScoredBook | null>(null)
  const [sanctumMood, setSanctumMood] = React.useState<SanctumMood>("tallow")
  const [foleyOn, setFoleyOn] = React.useState(false)
  const [wyrmFlareKey, setWyrmFlareKey] = React.useState(0)
  const [wyrmFlaring, setWyrmFlaring] = React.useState(false)
  const [onboardingOpen, setOnboardingOpen] = React.useState(initialAuthors.authors.length === 0)
  const scryingActive = scryLocked || shiftHeld

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Shift") setShiftHeld(true)
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === "Shift") setShiftHeld(false)
    }
    const blur = () => setShiftHeld(false)
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", blur)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", blur)
    }
  }, [])

  React.useEffect(() => {
    syncRainAmbience(foleyOn && sanctumMood === "storm")
  }, [foleyOn, sanctumMood])

  const triggerWyrmFlare = React.useCallback(() => {
    setWyrmFlaring(true)
    setWyrmFlareKey((k) => k + 1)
    window.setTimeout(() => setWyrmFlaring(false), 1400)
  }, [])
  // Null on the server (static export), the reader's local date on the client.
  const todayIso = React.useSyncExternalStore(
    subscribeToNothing,
    localIsoDate,
    () => null
  )

  const loadProfileData = React.useCallback(
    (profileId: string) => {
      setFollows(loadFollows(profileId))
      try {
        const saved = JSON.parse(
          localStorage.getItem(profileStorageKey(profileId)) || "null"
        )
        // Lenient parse: bad items are dropped, a broken snapshot is null
        // (and the saved string is left alone, it may be the only copy).
        const { snapshot, issues } = saved ? parseSnapshot(saved) : { snapshot: null, issues: [] }
        if (issues.length) console.warn("EMBERGLASS: saved profile had problems", issues)
        if (snapshot) {
          // Field-level merge with the build's data (B2): scanner-owned
          // fields come from the fresh catalogue, reader-owned ones from the
          // saved copy. A soft profile gets catalogue updates for the books
          // it has but no new books, and keeps its own taste and log.
          const isDefault = profileId === "default"
          const merged = mergeProfileData(
            snapshot,
            { authorsData: initialAuthors, tasteData: initialTaste, booksData: initialBooks },
            { addNew: isDefault }
          )
          setAuthorsData(merged.authorsData)
          setTasteData(isDefault ? merged.tasteData : snapshot.tasteData)
          setBooksData(merged.booksData)
          setDirty(isDefault && saved.synced !== true)
          return
        }
      } catch {
        // Fall through to initial data
      }
      setAuthorsData(initialAuthors)
      setTasteData(initialTaste)
      setBooksData(initialBooks)
      setDirty(false)
    },
    [initialAuthors, initialTaste, initialBooks]
  )

  // Restore browser localStorage profiles, calibration & GitHub settings after mount
  // localStorage is only readable after hydration (the page is a static
  // export), so restoring from it in an effect is the intended sync.
  React.useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGhRepo(localStorage.getItem("emberglass_gh_repo") || "drphagefordays/emberglass")
      setGhBranch(localStorage.getItem("emberglass_gh_branch") || "main")
      setGhToken(localStorage.getItem("emberglass_gh_token") || "")
      const savedMood = localStorage.getItem(MOOD_KEY) as SanctumMood | null
      if (savedMood === "tallow" || savedMood === "storm" || savedMood === "moonlight") {
        setSanctumMood(savedMood)
      }
      try {
        const seen = JSON.parse(localStorage.getItem(HONOR_SEEN_KEY) || "[]")
        setSeenHonors(new Set(Array.isArray(seen) ? seen : []))
      } catch {
        setSeenHonors(new Set())
      }

      const savedProfiles = JSON.parse(
        localStorage.getItem(PROFILES_INDEX_KEY) || "null"
      ) as SoftProfileMeta[] | null
      const list =
        Array.isArray(savedProfiles) && savedProfiles.length > 0
          ? savedProfiles
          : [DEFAULT_PROFILE]
      setProfiles(list)

      const savedActive = localStorage.getItem(ACTIVE_PROFILE_KEY) || "default"
      const validActive = list.some((p) => p.id === savedActive)
        ? savedActive
        : "default"
      setActiveProfileId(validActive)
      loadProfileData(validActive)
    } catch {
      // Ignore malformed storage
    }
  }, [loadProfileData])

  const persistLocal = React.useCallback(
    (
      nextAuthors: AuthorsData,
      nextTaste: TasteData,
      nextBooks: BooksData,
      targetProfileId?: string
    ) => {
      const pid = targetProfileId ?? activeProfileId
      try {
        localStorage.setItem(
          profileStorageKey(pid),
          JSON.stringify({
            saved_at: new Date().toISOString(),
            authorsData: nextAuthors,
            tasteData: nextTaste,
            booksData: nextBooks,
          })
          // No `synced` flag: this copy has changes GitHub doesn't have yet.
        )
      } catch {
        // Ignore quota errors
      }
      if (pid === "default") setDirty(true)
    },
    [activeProfileId]
  )

  const handleSwitchProfile = (profileId: string) => {
    setActiveProfileId(profileId)
    localStorage.setItem(ACTIVE_PROFILE_KEY, profileId)
    loadProfileData(profileId)
    setCalIndex(0)
    setCalBaseline(null)
    setCalFrozenIds(null)
    setCalFrozenMatchups(null)
    setProfileOpen(false)
    const found = profiles.find((p) => p.id === profileId)
    toaster(`Switched to ${found?.name ?? profileId}`)
  }

  const handleCreateProfile = (
    name: string,
    mode: "starter" | "blank",
    patchId = "patch-1"
  ) => {
    const baseId = slugify(name)
    const id = profiles.some((p) => p.id === baseId)
      ? `${baseId}-${Date.now().toString(36).slice(-3)}`
      : baseId
    const meta: SoftProfileMeta = {
      id,
      name,
      createdAt: localIsoDate(),
      patchId,
    }
    const nextProfiles = [...profiles, meta]
    setProfiles(nextProfiles)
    localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(nextProfiles))
    localStorage.setItem(ACTIVE_PROFILE_KEY, id)

    const nextAuthors: AuthorsData =
      mode === "starter"
        ? structuredClone(initialAuthors)
        : { schema_version: 1, updated_at: new Date().toISOString(), authors: [] }
    const nextBooks: BooksData =
      mode === "starter"
        ? structuredClone(initialBooks)
        : { schema_version: 1, updated_at: new Date().toISOString(), books: [] }
    const nextTaste: TasteData = structuredClone(initialTaste)
    nextTaste.feedback_history = [
      {
        date: meta.createdAt,
        action: "init",
        target: name,
        note: `Created ${mode} profile for ${name}`,
      },
    ]

    setActiveProfileId(id)
    setAuthorsData(nextAuthors)
    setTasteData(nextTaste)
    setBooksData(nextBooks)
    setDirty(false)
    persistLocal(nextAuthors, nextTaste, nextBooks, id)
    setProfileOpen(false)
    toaster(`Welcome, ${name}!`, {
      description:
        mode === "starter"
          ? "Started with EMBERGLASS's Fantasy & Mystery starter archive"
          : "Started with a blank archive — pick your first 20 authors",
    })
    if (mode === "blank") setOnboardingOpen(true)
  }

  const handleUpdateProfilePatch = (profileId: string, patchId: string) => {
    const next = profiles.map((p) =>
      p.id === profileId ? { ...p, patchId } : p
    )
    setProfiles(next)
    try {
      localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage errors
    }
    toaster("Updated Ex Libris seal")
  }

  const handleDeleteProfile = (profileId: string) => {
    if (profileId === "default") return
    const next = profiles.filter((p) => p.id !== profileId)
    setProfiles(next)
    localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(next))
    localStorage.removeItem(profileStorageKey(profileId))
    if (activeProfileId === profileId) {
      handleSwitchProfile("default")
    } else {
      toaster("Deleted profile")
    }
  }

  const handleExportProfile = () => {
    const active = profiles.find((p) => p.id === activeProfileId) ?? DEFAULT_PROFILE
    const payload = {
      profile: active,
      exported_at: new Date().toISOString(),
      authorsData,
      tasteData,
      booksData,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `emberglass-${slugify(active.name)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 0)
    toaster(`Exported ${active.name}'s profile`)
  }

  const handleImportProfile = (jsonText: string) => {
    try {
      const { snapshot, issues } = parseSnapshot(JSON.parse(jsonText))
      if (!snapshot) {
        throw new Error(issues[0] ?? "Invalid EMBERGLASS profile JSON")
      }
      setAuthorsData(snapshot.authorsData)
      setTasteData(snapshot.tasteData)
      setBooksData(snapshot.booksData)
      persistLocal(snapshot.authorsData, snapshot.tasteData, snapshot.booksData)
      toaster("Imported profile data into active session", {
        description: issues.length ? `Skipped ${issues.length} invalid entr${issues.length === 1 ? "y" : "ies"}` : undefined,
      })
    } catch (err) {
      toaster("Import failed", {
        description: err instanceof Error ? err.message : "Invalid file",
      })
    }
  }

  // The one preference model (lib/model): slider prior + every recorded
  // event, replayed. Everything that scores, ranks or calibrates reads it.
  const modelInputs = React.useMemo<ModelInputs>(
    () => ({
      books: booksData.books,
      authors: authorsData.authors,
      taste: tasteData,
      awardBoostOf: AWARD_BOOST_OF,
      legacyPairs: LEGACY_PAIRS,
      today: todayIso ?? undefined,
      themes: themesData,
    }),
    [booksData.books, authorsData.authors, tasteData, todayIso, themesData]
  )
  const model = React.useMemo(() => buildModel(modelInputs), [modelInputs])

  // Every book scored (dismissed and muted included: calibration and the
  // wildcard need them); match_score = round(100·P(≥4★)).
  const everyScoredBook = React.useMemo<ModelScoredBook[]>(
    () => scoreBooks(booksData.books, authorsData.authors, tasteData, todayIso ?? "", model),
    [booksData.books, authorsData.authors, tasteData, todayIso, model]
  )
  const scoredById = React.useMemo(
    () => new Map(everyScoredBook.map((b) => [b.id, b])),
    [everyScoredBook]
  )
  const allScoredBooks = React.useMemo<ModelScoredBook[]>(
    () => everyScoredBook.filter((b) => b.tier !== "muted" && b.user_signal !== "dismissed"),
    [everyScoredBook]
  )
  // Tracked releases only (no backlist books, plan B7): alerts, launch day and
  // the countdown beacon.
  const releaseBooks = React.useMemo(() => allScoredBooks.filter((b) => !isBacklist(b)), [allScoredBooks])

  // The taste the model has learned, on the slider scale, for display (the
  // radar, the focus chips). tasteData.tag_weights stays the slider prior.
  const learnedTaste = React.useMemo<TasteData>(() => {
    const view = tagWeightView(model.post, tasteData)
    const tag_weights = { ...tasteData.tag_weights }
    for (const [k, v] of Object.entries(view)) {
      if (tag_weights[k]) tag_weights[k] = { ...tag_weights[k], weight: v.weight }
    }
    return { ...tasteData, tag_weights, discovery_focus: computeDiscoveryFocus(tasteData, model) }
  }, [model, tasteData])

  // Radar axes (plan F6/I10): the model's theme distribution, parents with
  // their strongest children, posterior mean ± sd on the slider scale.
  const themeAxes = React.useMemo(
    () => themeDistribution(model, model.themes ?? [], 8, { taste: tasteData }),
    [model, tasteData]
  )
  // Themes the weekly scan proposed that wait for the reader's call (F4), and
  // where one can be merged: active themes, then subgenres.
  const themeCandidates = React.useMemo(
    () => (model.themes ?? []).filter((t) => t.status === "candidate"),
    [model.themes]
  )
  const themeTargets = React.useMemo(() => {
    const out = (model.themes ?? [])
      .filter((t) => t.status !== "retired")
      .map((t) => ({ key: t.key, label: t.status === "candidate" ? `${t.label} (candidate)` : t.label }))
    const seen = new Set(out.map((o) => o.key))
    for (const [key, item] of Object.entries(tasteData.tag_weights ?? {}))
      if (!seen.has(key)) out.push({ key, label: item.label })
    return out
  }, [model.themes, tasteData.tag_weights])

  const authorOf = React.useMemo(
    () => makeAuthorResolver(booksData.books, authorsData.authors),
    [booksData.books, authorsData.authors]
  )
  const hintOrder = React.useMemo(() => compareByHints(discoveryHints), [discoveryHints])

  const honorAlerts = React.useMemo(
    () => collectHonorAlerts(releaseBooks),
    [releaseBooks]
  )
  const unreadHonors = React.useMemo(
    () => (seenHonors ? unseenHonorAlerts(honorAlerts, seenHonors) : []),
    [honorAlerts, seenHonors]
  )
  const seenHonorKeys = React.useMemo(
    () => seenAlertKeys(honorAlerts, seenHonors ?? new Set()),
    [honorAlerts, seenHonors]
  )

  const markHonorsSeen = React.useCallback((keys: string[]) => {
    setSeenHonors((prev) => {
      const next = new Set(prev ?? [])
      for (const k of keys) next.add(k)
      try {
        localStorage.setItem(HONOR_SEEN_KEY, JSON.stringify([...next]))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }, [])

  const followAlerts = React.useMemo(
    () => (follows ? collectFollowAlerts(allScoredBooks, follows, authorsData.authors) : []),
    [allScoredBooks, follows, authorsData.authors]
  )
  const unreadFollows = React.useMemo(() => {
    const seen = new Set(follows?.seen ?? [])
    return followAlerts.filter((a) => !seen.has(a.key))
  }, [followAlerts, follows])

  const updateFollows = (next: FollowState) => {
    setFollows(next)
    saveFollows(activeProfileId, next)
  }
  const handleToggleFollowAuthor = (book: { author: string; author_id?: string }) => {
    const id = authorOf(book as BookRecord)
    const base = follows ?? EMPTY_FOLLOWS
    const on = !base.authors[id]
    updateFollows(toggleAuthor(base, id, allScoredBooks, localIsoDate(), authorsData.authors))
    toaster(on ? `Following ${book.author}` : `Unfollowed ${book.author}`, {
      description: on ? "New announcements and date changes will ring the alert bell." : undefined,
    })
  }
  const handleToggleFollowSeries = (name: string) => {
    const base = follows ?? EMPTY_FOLLOWS
    const on = !base.series[seriesKey(name)]
    updateFollows(toggleSeries(base, name, allScoredBooks, localIsoDate(), authorsData.authors))
    toaster(on ? `Following the ${name} series` : `Unfollowed ${name}`)
  }

  // Announce unread follow alerts once per visit too.
  const announcedFollows = React.useRef(false)
  React.useEffect(() => {
    if (announcedFollows.current || follows === null) return
    announcedFollows.current = true
    if (unreadFollows.length === 0) return
    const first = unreadFollows[0]
    const what =
      first.kind === "announced"
        ? "New announcement"
        : first.kind === "slipped"
          ? "Release date slipped"
          : first.kind === "moved-up"
            ? "Release date moved up"
            : "Release date set"
    toaster(unreadFollows.length === 1 ? what : `${unreadFollows.length} updates from what you follow`, {
      description: `"${first.book.title}" via ${first.via}`,
      action: {
        label: "View",
        onAction: () => {
          setAlertTab("following")
          setAwardsOpen(true)
        },
      },
    })
  }, [follows, unreadFollows, toaster])

  // Announce unread honors once per visit, as soon as they are known.
  const announcedHonors = React.useRef(false)
  React.useEffect(() => {
    if (announcedHonors.current || seenHonors === null) return
    announcedHonors.current = true
    if (unreadHonors.length === 0) return
    const first = unreadHonors[0]
    const verb = isWin(first.honor) ? "Won" : honorStageLabel(first.honor)
    toaster(
      unreadHonors.length === 1
        ? `${verb}: ${awardInfo(first.honor.award).label}`
        : `${unreadHonors.length} new award alerts`,
      {
        description:
          unreadHonors.length === 1
            ? `"${first.book.title}" by ${first.book.author}`
            : `Latest: "${first.book.title}", ${verb.toLowerCase()} ${awardInfo(first.honor.award).short}`,
        action: { label: "View", onAction: () => setAwardsOpen(true) },
      }
    )
  }, [seenHonors, unreadHonors, toaster])

  const visibleBooks = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = allScoredBooks.filter((b) => {
      if (tierFilter === "upcoming") {
        if (b.reading_status === "read" || b.reading_status === "dnf" || b.is_cataloged) return false
        if (isBacklist(b)) return false // plan B7: calibration material, not a release
      } else if (tierFilter === "backlist") {
        if (!isBacklist(b)) return false
      } else if (tierFilter === "reading") {
        if (b.reading_status !== "reading") return false
      } else if (tierFilter === "read") {
        if (b.reading_status !== "read") return false
      } else if (tierFilter === "triggers") {
        if (!b.triggers_email) return false
      } else if (tierFilter === "core" || tierFilter === "watchlist") {
        if (b.tier !== tierFilter) return false
      }
      if (!q) return true
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.synopsis ?? "").toLowerCase().includes(q) ||
        b.matched_tags.some((t) => t.includes(q))
      )
    })

    // Model ties (common with 11 hand tags) fall back to the weekly
    // enrichment's candidate rank and taste-query similarity.
    return [...list].sort((a, b) =>
      sortBy === "score"
        ? (b.rating ?? 0) * 20 + b.match_score - ((a.rating ?? 0) * 20 + a.match_score) ||
          b.prediction.utility - a.prediction.utility ||
          hintOrder(a, b)
        : // Backlist books (plan B7) after the releases, so the chronological
          // feed still opens on what is coming.
          Number(isBacklist(a)) - Number(isBacklist(b)) ||
          (a.release_date || "9999").localeCompare(b.release_date || "9999") ||
          b.match_score - a.match_score ||
          hintOrder(a, b)
    )
  }, [allScoredBooks, tierFilter, query, sortBy, hintOrder])

  // The orbital stage is the release radar: untouched backlist books (plan B7)
  // stay in the manifest, search and calibration unless the Backlist filter
  // asks for them.
  const stageBooks = React.useMemo(
    () => (tierFilter === "backlist" ? visibleBooks : visibleBooks.filter(onReleaseRadar)),
    [visibleBooks, tierFilter]
  )

  const selectedBook = React.useMemo(() => {
    return (
      visibleBooks.find((b) => b.id === selectedBookId) ??
      stageBooks[0] ??
      visibleBooks[0] ??
      null
    )
  }, [visibleBooks, stageBooks, selectedBookId])

  // Calibration (lib/calibration.ts): each round deals the cards with the
  // most expected information about the model, greedily under fantasised
  // updates; a fresh round is not dealt once the best card is worth less
  // than STOP_BITS.
  // P(already read) for cards about books that could have been read (backlist
  // or released): those can come back as ratings (lib/calibration.ts, plan B7).
  const readChance = React.useMemo(
    () => readChanceOf(booksData.books, tasteData.feedback_history, todayIso),
    [booksData.books, tasteData.feedback_history, todayIso]
  )
  const triagePicks = React.useMemo(() => {
    void calRoundSeed
    if (calFrozenIds) {
      return calFrozenIds
        .map((id) => scoredById.get(id))
        .filter((b): b is ModelScoredBook => Boolean(b))
        .map((b) => ({
          item: b,
          probe: triageProbe(model, model.vectors.get(b.id) ?? model.featuresOf(b), readChance(b)),
        }))
    }
    const round = pickTriageRound(model, allScoredBooks, 3, { tiebreak: (b) => b.match_score, readChance })
    return shouldStop(round).stop ? [] : round
  }, [allScoredBooks, calRoundSeed, calFrozenIds, scoredById, model, readChance])
  const triageQueue = React.useMemo(() => triagePicks.map((p) => p.item), [triagePicks])

  const learnedWeights = React.useMemo(() => {
    const out: Record<string, number> = {}
    for (const [k, v] of Object.entries(learnedTaste.tag_weights)) out[k] = Number(v.weight)
    return out
  }, [learnedTaste])

  const freezeCalRound = () => {
    if (!calFrozenIds) setCalFrozenIds(triageQueue.map((b) => b.id))
    if (!calBaseline) setCalBaseline(learnedWeights)
  }

  // How far this round's answers moved each learned subgenre weight.
  const calDeltas = React.useMemo(() => {
    const out: Record<string, number> = {}
    if (!calBaseline) return out
    for (const [k, w] of Object.entries(learnedWeights)) {
      const d = Math.round((w - (calBaseline[k] ?? w)) * 100) / 100
      if (d !== 0) out[k] = d
    }
    return out
  }, [calBaseline, learnedWeights])

  const ratePromptBook = React.useMemo(
    () => (ratePromptId ? scoredById.get(ratePromptId) ?? null : null),
    [ratePromptId, scoredById]
  )

  const matchupPicks = React.useMemo(() => {
    void calRoundSeed
    if (calFrozenMatchups) {
      return calFrozenMatchups.map((m) => ({
        item: m,
        probe: matchupProbe(model, m),
      }))
    }
    const round = pickMatchups(
      model,
      everyScoredBook.filter((b) => b.tier !== "muted"),
      ARCHETYPES,
      answeredPairKeys(tasteData.feedback_history),
      3
    )
    return shouldStop(round).stop ? [] : round
  }, [calRoundSeed, calFrozenMatchups, model, everyScoredBook, tasteData.feedback_history])
  const matchupQueue = React.useMemo(() => matchupPicks.map((p) => p.item), [matchupPicks])

  const calProbes = React.useMemo(() => {
    const out: Record<string, Probe> = {}
    for (const p of triagePicks) out[p.item.id] = p.probe
    for (const p of matchupPicks) out[p.item.id] = p.probe
    return out
  }, [triagePicks, matchupPicks])

  useShortcut("mod+k", () => setCommandOpen((o) => !o), {
    description: "Open Command Palette",
  })
  const cmdHint = useShortcutHint("mod+k")

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (calOpen) setCalOpen(false)
      else if (dossierOpen) setDossierOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [calOpen, dossierOpen])

  // ---- Feedback: every action is a recorded event (lib/signals.ts) --------
  // No handler touches tag_weights (only the sliders, which edit the prior);
  // the model replays book state + the log on the next render.

  const signalState = (): SignalState => ({ booksData, authorsData, tasteData })

  /** Commit a signal's new state; false when it was a no-op. */
  const applySignal = (r: SignalResult): boolean => {
    if (!r.entry) return false
    setBooksData(r.state.booksData)
    setAuthorsData(r.state.authorsData)
    setTasteData(r.state.tasteData)
    persistLocal(r.state.authorsData, r.state.tasteData, r.state.booksData)
    return true
  }

  /** Accept / reject / rename / merge a proposed theme (a logged event, with Undo). */
  const handleThemeDecision = (args: ThemeDecisionArgs) => {
    const r = recordThemeDecision(signalState(), args, localIsoDate(), themesData)
    if (!applySignal(r)) {
      toaster("Nothing to change", { description: r.reason || undefined })
      return
    }
    const name = themeCandidates.find((t) => t.key === args.theme)?.label ?? args.theme
    const into = themeTargets.find((o) => o.key === args.into)?.label ?? args.into
    const title =
      args.decision === "accept"
        ? `Accepted theme "${name}"`
        : args.decision === "reject"
          ? `Rejected theme "${name}"`
          : args.decision === "rename"
            ? `Renamed "${name}" to "${args.label}"`
            : `Merged "${name}" into ${into}`
    toaster(title, {
      description:
        args.decision === "accept" ? "A finer axis under its subgenre; it learns from books you rate that carry it" : undefined,
      action: { label: "Undo", onAction: () => r.undo && restoreState(r.undo) },
    })
  }

  /** Put back the exact state before a signal (toast Undo). */
  const restoreState = (prev: SignalState) => {
    setBooksData(prev.booksData)
    setAuthorsData(prev.authorsData)
    setTasteData(prev.tasteData)
    persistLocal(prev.authorsData, prev.tasteData, prev.booksData)
  }

  const handleCompleteOnboarding = (picked: Author[], resetBooks: boolean) => {
    const now = new Date().toISOString()
    const nextAuthors: AuthorsData = {
      schema_version: 1,
      updated_at: now,
      authors: picked,
    }
    const nextBooks: BooksData = resetBooks
      ? { schema_version: 1, updated_at: now, books: [] }
      : booksData
    // Compute fresh tag weights anchored on the reader's 20 chosen voices
    const tagCounts: Record<string, number> = {}
    for (const a of picked) {
      for (const t of a.tags) tagCounts[t] = (tagCounts[t] ?? 0) + (a.tier === "core" ? 1 : 0.5)
    }
    const maxCount = Math.max(1, ...Object.values(tagCounts))
    const nextWeights = { ...tasteData.tag_weights }
    for (const [k, entry] of Object.entries(nextWeights)) {
      const c = tagCounts[k] ?? 0
      nextWeights[k] = {
        ...entry,
        weight: Math.round((0.85 + (c / maxCount) * 0.55) * 100) / 100,
      }
    }
    const nextTaste: TasteData = {
      ...tasteData,
      updated_at: now,
      tag_weights: nextWeights,
      feedback_history: [
        {
          date: localIsoDate(),
          action: "init",
          target: "author-ledger",
          note: `Inscribed ${picked.length} authors via 20-author initiation`,
        },
      ],
    }
    nextTaste.discovery_focus = computeDiscoveryFocus(nextTaste)
    setAuthorsData(nextAuthors)
    setBooksData(nextBooks)
    setTasteData(nextTaste)
    persistLocal(nextAuthors, nextTaste, nextBooks)
    toaster(`Inscribed ${picked.length} authors`, {
      description: resetBooks
        ? "Archive reset — commit to GitHub or log titles to populate the shelves."
        : "Taste archive calibrated to your chosen authors.",
    })
  }

  const handleBoost = (bookId: string) => {
    const target = booksData.books.find((b) => b.id === bookId)
    if (!target) return
    const turningOn = target.user_signal !== "liked"
    if (!applySignal(recordBoost(signalState(), { bookId }, localIsoDate()))) return
    if (turningOn) {
      setBoostWave({ bookId, seq: Date.now() })
      playWaxSeal()
      triggerWyrmFlare()
    }
    toaster(turningOn ? `Sealed "${target.title}"` : `Unsealed volume`, {
      description: turningOn ? "Pressed crimson signet: similar volumes rise in the archive" : undefined,
    })
  }

  const handleDismiss = (bookId: string) => {
    const target = booksData.books.find((b) => b.id === bookId)
    if (!target) return
    const r = recordDismiss(signalState(), { bookId }, localIsoDate())
    if (!applySignal(r)) return
    toaster(`Dismissed "${target.title}"`, {
      action: {
        label: "Undo",
        // Restore the signal and the log, and persist it, so the undo
        // survives a reload.
        onAction: () => r.undo && restoreState(r.undo),
      },
    })
  }

  const handleCalTriage = (book: ScoredBook, choice: "pass" | "radar" | "must") => {
    freezeCalRound()
    applySignal(recordTriage(signalState(), { bookId: book.id, choice }, localIsoDate()))
    setCalIndex((i) => i + 1)
  }

  const handleCalAlreadyRead = (book: ScoredBook) => {
    freezeCalRound()
    applySignal(recordAlreadyRead(signalState(), { bookId: book.id }, localIsoDate()))
    setCalIndex((i) => i + 1)
    if (!book.rating) setRatePromptId(book.id)
    else toaster(`Marked "${book.title}" as Read`)
  }

  const handleOpenDossier = (book: ScoredBook) => {
    if (!visibleBooks.some((b) => b.id === book.id)) {
      setTierFilter("all")
      setQuery("")
    }
    playPageTurn()
    setSelectedBookId(book.id)
    setDossierOpen(true)
    setCalOpen(false)
    setManifestOpen(false)
  }

  const handleCalMatchup = (matchup: TasteMatchup, side: "a" | "b") => {
    if (!calFrozenMatchups) setCalFrozenMatchups(matchupQueue)
    if (!calBaseline) setCalBaseline(learnedWeights)
    // Logged as a `pair` record (both sides, with book ids or archetype
    // tags), so the model compares x_a − x_b (Thurstone–Mosteller).
    const pair = pairRecord(matchup, side)
    applySignal(recordMatchup(signalState(), { a: pair.a, b: pair.b, winner: side }, localIsoDate()))
    setCalIndex((i) => i + 1)
  }

  // Entering or leaving DNF is its own recorded signal.
  const handleDnfChange = (bookId: string, status: ReadingStatus) => {
    const target = booksData.books.find((b) => b.id === bookId)
    if (!target || target.reading_status === status) return
    const entering = status === "dnf"
    const r = recordDnf(signalState(), { bookId, status }, localIsoDate())
    if (!applySignal(r)) return
    if (!entering) {
      if (status === "read" && !target.rating) setRatePromptId(bookId)
      else toaster(`"${target.title}" is back on your list`)
      return
    }
    toaster(`Did not finish "${target.title}"`, {
      description: "Counted as a weak negative (weaker than a low rating, and weaker the further you got)",
      action: {
        label: "Undo",
        onAction: () => r.undo && restoreState(r.undo),
      },
    })
  }

  const handleSetPages = (bookId: string, pages: number | undefined) => {
    const nextBooks: BooksData = {
      ...booksData,
      books: booksData.books.map((b) => (b.id === bookId ? { ...b, pages } : b)),
    }
    setBooksData(nextBooks)
    persistLocal(authorsData, tasteData, nextBooks)
  }

  const handleSetReadingStatus = (bookId: string, status: ReadingStatus) => {
    const target = booksData.books.find((b) => b.id === bookId)
    if (!target) return
    if (status === "dnf" || target.reading_status === "dnf") return handleDnfChange(bookId, status)
    const nextBooks: BooksData = {
      ...booksData,
      books: booksData.books.map((b) =>
        b.id === bookId
          ? {
              ...b,
              reading_status: status,
              read_date:
                status === "read"
                  ? b.read_date ?? localIsoDate()
                  : b.read_date,
              // Pace and time-to-finish need to know when reading began.
              started_date:
                status === "reading" || status === "read"
                  ? b.started_date ?? (status === "reading" ? localIsoDate() : undefined)
                  : b.started_date,
              // Leaving the queue clears its slot.
              queue_rank: status === "want" ? b.queue_rank : undefined,
            }
          : b
      ),
    }
    setBooksData(nextBooks)
    persistLocal(authorsData, tasteData, nextBooks)
    // Finishing a book asks for a rating straight away.
    if (status === "read" && !target.rating) {
      setRatePromptId(bookId)
      return
    }
    const label =
      status === "read" ? "Read" : status === "reading" ? "Reading" : "Want to Read"
    toaster(`Marked "${target.title}" as ${label}`)
  }

  const handleReorderQueue = (orderedIds: string[]) => {
    const nextBooks: BooksData = { ...booksData, books: rankQueue(booksData.books, orderedIds) }
    setBooksData(nextBooks)
    persistLocal(authorsData, tasteData, nextBooks)
  }

  const handleUpdateProgress = (bookId: string, patch: ReadingProgressPatch) => {
    const nextBooks: BooksData = {
      ...booksData,
      books: booksData.books.map((b) => {
        if (b.id !== bookId) return b
        const next = { ...b, ...patch }
        if (next.pages && next.current_page) next.current_page = Math.min(next.current_page, next.pages)
        return next
      }),
    }
    setBooksData(nextBooks)
    persistLocal(authorsData, tasteData, nextBooks)
  }

  const handleRateBook = (bookId: string, rating: number) => {
    const target = booksData.books.find((b) => b.id === bookId)
    if (!target) return
    applySignal(recordRating(signalState(), { bookId, rating }, localIsoDate()))
    toaster(`Rated "${target.title}" ${rating.toFixed(1)} ★`, {
      description: "Your taste model learned from it",
    })
  }

  const handleLogBook = (input: LogBookInput) => {
    const r = recordLog(signalState(), input, localIsoDate())
    applySignal(r)
    if (r.entry?.book_id) setSelectedBookId(r.entry.book_id)
    if (input.reading_status === "read") setTierFilter("read")
    else if (input.reading_status === "reading") setTierFilter("reading")
    else setTierFilter("all")
    toaster(`Cataloged "${input.title}" (${input.rating.toFixed(1)} ★)`)
  }

  const handleAddAuthor = (name: string, tier: AuthorTier) => {
    // B7: no invented tags; the author's books carry their own.
    if (!applySignal(recordAddAuthor(signalState(), { name, tier }, localIsoDate()))) {
      toaster(`${name} is already in your roster`)
      return
    }
    toaster(`Added ${name} to ${tier}`)
  }

  const handleMoveAuthor = (authorId: string, tier: AuthorTier) => {
    const target = authorsData.authors.find((a) => a.id === authorId)
    if (!target) return
    // The tier is a model feature; moving an author changes their books' x.
    applySignal(recordMoveAuthor(signalState(), { authorId, tier }, localIsoDate()))
    toaster(`Moved ${target.name} to ${tier}`)
  }

  const handleCommitGitHub = async () => {
    if (!ghToken) {
      setSyncOpen(true)
      toaster("Add your GitHub PAT in Sync & Feeds first")
      return
    }
    // The scan reads discovery_focus and the saved posterior (taste.model),
    // so both are written from the model as it stands now.
    const local = {
      authorsData,
      booksData,
      tasteData: { ...tasteData, discovery_focus: computeDiscoveryFocus(tasteData, model) },
    }
    try {
      toaster("Committing calibration to GitHub…")
      // Optimistic concurrency per file: GET → merge → PUT with sha, retry
      // on conflict (lib/sync.ts), so a scan commit in between is kept (B3).
      const { merged } = await syncToGitHub({
        fetch: (input, init) => fetch(input, init),
        repo: ghRepo,
        branch: ghBranch,
        token: ghToken,
        local,
        model: savePosterior(model.post),
        now: new Date().toISOString(),
      })
      // Rebase anything done during the sync onto what GitHub now holds
      // (lib/merge.ts rebaseAfterSync), instead of overwriting it (A6).
      const next = rebaseAfterSync(latestRef.current, merged)
      const synced = sameContent(next, merged)
      setAuthorsData(next.authorsData)
      setTasteData(next.tasteData)
      setBooksData(next.booksData)
      // Keep what GitHub now holds locally (the static build may lag behind
      // the repo); synced only if nothing changed during the sync.
      try {
        localStorage.setItem(
          profileStorageKey(activeProfileId),
          JSON.stringify({ saved_at: new Date().toISOString(), synced, ...next })
        )
      } catch {
        // Ignore quota errors
      }
      setDirty(!synced)
      toaster("Synced to GitHub", {
        description: "Tuesday's Antigravity run will use your latest calibration.",
      })
    } catch (err) {
      toaster("GitHub sync failed", {
        description: err instanceof Error ? err.message : "Unknown error",
      })
    }
  }

  const dynamicThemes = React.useMemo(
    () => buildDynamicThemes(learnedTaste, allScoredBooks),
    [learnedTaste, allScoredBooks]
  )

  const handleAddCustomTheme = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newThemeName.trim()
    if (!clean) return
    const key = slugifyTheme(clean)
    if (!key) return
    if (tasteData.tag_weights[key]) {
      setActiveThemeKey(key)
      setAddingTheme(false)
      setNewThemeName("")
      return
    }
    const nextTaste: TasteData = {
      ...tasteData,
      tag_weights: {
        ...tasteData.tag_weights,
        [key]: { label: clean, weight: 1.25 },
      },
      feedback_history: [
        {
          date: localIsoDate(),
          action: "theme_add",
          target: clean,
          note: `Added custom discovery theme "${clean}" (1.25×)`,
        },
        ...tasteData.feedback_history,
      ],
    }
    nextTaste.discovery_focus = computeDiscoveryFocus(nextTaste)
    setTasteData(nextTaste)
    persistLocal(authorsData, nextTaste, booksData)
    setActiveThemeKey(key)
    setAddingTheme(false)
    setNewThemeName("")
    toaster(`Tracking new theme "${clean}"`, {
      description: "Added to Taste Engine — sync to include in Tuesday's scan.",
    })
  }

  const tagLabels = React.useMemo(() => {
    const out: Record<string, string> = {}
    for (const t of dynamicThemes) out[t.key] = t.label
    return out
  }, [dynamicThemes])

  const latestRun = initialRuns.runs[initialRuns.runs.length - 1]
  // "Next perihelion": the soonest dated release that hasn't happened yet.
  const nextApproach = releaseBooks
    .filter((b) => b.days_until_release !== null && b.days_until_release >= 0)
    .sort((a, b) => (a.days_until_release ?? 0) - (b.days_until_release ?? 0))[0]
  const activeAuthorCount = authorsData.authors.filter((a) => a.tier !== "muted").length
  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? DEFAULT_PROFILE

  // Share of prior uncertainty about subgenre weights removed (det Σ ratio).
  const tasteCertainty = certainty(model)
  const certaintyPct = Math.round(tasteCertainty * 100)

  const cornerUrl = `url(${surfacePath("iron-filigree-corner.webp")})`
  const activeMoodObj = SANCTUM_MOODS.find((m) => m.id === sanctumMood) ?? SANCTUM_MOODS[0]
  const cycleMood = () => {
    const idx = SANCTUM_MOODS.findIndex((m) => m.id === sanctumMood)
    const next = SANCTUM_MOODS[(idx + 1) % SANCTUM_MOODS.length]
    setSanctumMood(next.id)
    try {
      localStorage.setItem(MOOD_KEY, next.id)
    } catch {
      // Ignore storage errors
    }
    toaster(`Sanctum mood: ${next.label}`, { description: next.hint })
  }
  const toggleFoley = () => {
    const next = !foleyOn
    setFoleyOn(next)
    setFoleyEnabled(next)
    if (next) playPageTurn()
    toaster(next ? "Parlor foley enabled" : "Parlor foley muted")
  }

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#0b0c0c] text-foreground">
      {/* 3-MOOD CHIAROSCURO SANCTUM ATMOSPHERE LAYER */}
      <div aria-hidden="true" className="sanctum-atmos">
        {sanctumMood === "tallow" && <div className="sanctum-embers" />}
        {sanctumMood === "storm" && (
          <>
            <div className="sanctum-rain" />
            <div className="sanctum-storm-flash" />
          </>
        )}
        {sanctumMood === "moonlight" && <div className="sanctum-moonlight" />}
      </div>

      {/* MAIN SPATIAL STAGE: DARK TIMBER ARCHIVE SHELVES OR OCCULT EVIDENCE TABLE */}
      <main className="fixed inset-0 pt-[104px] pb-[64px]">
        {lens === "trajectory" ? (
          <OrbitalTrajectory
            books={stageBooks}
            authors={authorsData.authors}
            themes={dynamicThemes}
            selectedBookId={selectedBook?.id ?? null}
            dossierOpen={dossierOpen}
            activeThemeKey={activeThemeKey}
            todayIso={todayIso}
            fallbackIso={booksData.updated_at || "2026-12-13"}
            boostWave={boostWave}
            onHoverBook={setHoveredStageBook}
            scryingActive={scryingActive}
            onSelectBook={(id) => {
              playPageTurn()
              setSelectedBookId(id)
              setDossierOpen(true)
              setCalOpen(false)
            }}
            onDismissDossier={() => setDossierOpen(false)}
          />
        ) : (
          <OrbitalBridge
            books={stageBooks}
            authors={authorsData.authors}
            themes={dynamicThemes}
            selectedBookId={selectedBook?.id ?? null}
            dossierOpen={dossierOpen}
            activeSector={activeThemeKey}
            boostWave={boostWave}
            onHoverBook={setHoveredStageBook}
            scryingActive={scryingActive}
            onSelectBook={(id) => {
              playPageTurn()
              setSelectedBookId(id)
              setDossierOpen(true)
              setCalOpen(false)
            }}
            onDismissDossier={() => setDossierOpen(false)}
            onToggleSector={setActiveThemeKey}
          />
        )}
      </main>

      {/* SMOKED-BRASS SCRYING LOUPE (Hold Shift or toggle Scry) */}
      <ScryingLoupe active={scryingActive} book={hoveredStageBook} taste={learnedTaste} />

      {/* FLOATING ARCHIVAL HEADER */}
      <header className="bridge-topbar pointer-events-none fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between gap-3 px-4">
        <div className="pointer-events-auto flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span className="neuro-socket inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-[#c49e6c]/45 p-0.5 shadow-[0_0_20px_-6px_rgba(207,123,52,0.5)]">
              <SpriteAnimation
                src={spritePath("emberglass-crest.webp")}
                alt="EMBERGLASS Tarnished Bronze Dragon Astrolabe"
                frames={8}
                durationMs={1800}
                mode="loop"
                className="size-9 rounded-full"
              />
            </span>
            <div
              className="max-sm:sr-only cursor-default"
              onPointerEnter={() => setBrandDecodeKey((k) => k + 1)}
            >
              <div
                className="glitch font-display text-xl leading-none font-bold tracking-[0.14em] text-[#f3e8d6] uppercase"
                data-text="EMBERGLASS"
              >
                <DecodedText text="EMBERGLASS" durationMs={650} triggerKey={brandDecodeKey} />
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[9px] tracking-[0.16em] text-[#9e9381] uppercase">
                <span className="size-1.5 rounded-full bg-[#cf7b34] shadow-[0_0_6px_#cf7b34]" />
                <span>{releaseBooks.length} VOLUMES</span>
                <span className="opacity-45">·</span>
                <span>INDEX {latestRun ? latestRun.date.slice(5) : "—"}</span>
              </div>
            </div>
          </div>

          {nextApproach && (
            <button
              type="button"
              onClick={() => handleOpenDossier(nextApproach)}
              className="hidden min-w-0 items-center gap-2 truncate rounded border border-[#c49e6c]/30 bg-[#151614]/90 px-2.5 py-1 font-mono text-[10.5px] text-[#e0d2bc] backdrop-blur-md transition-all hover:border-[#cf7b34]/75 hover:bg-[#1f1a14] lg:inline-flex"
              title="Open the next forthcoming volume"
            >
              <span className="neuro-socket inline-flex size-4 shrink-0 items-center justify-center overflow-hidden rounded-full">
                <SpriteAnimation
                  src={spritePath("scrying-compass.webp")}
                  alt=""
                  frames={8}
                  durationMs={1800}
                  mode="loop"
                  className="size-3.5 rounded-full"
                />
              </span>
              <span className="shrink-0 tracking-[0.14em] text-[#cf7b34] uppercase">
                Next Arrival
              </span>
              <span className="truncate font-semibold text-[#f3e8d6]">
                {nextApproach.title}
              </span>
              <span className="shrink-0 rounded border border-[#c49e6c]/25 bg-[#231912] px-1.5 py-0.5 text-[10px] font-bold text-[#e4b672]">
                {nextApproach.days_until_release === 0
                  ? "TODAY"
                  : `${nextApproach.days_until_release}D`}
              </span>
            </button>
          )}
        </div>

        <div className="bridge-cluster pointer-events-auto flex items-center gap-1">
          <Button
            data-variant={scryLocked ? "solid" : "ghost"}
            className={`h-8 gap-1.5 px-2 text-xs ${scryLocked ? "" : "text-[#c7bba6] hover:text-[#e4b672]"}`}
            onClick={() => setScryLocked((v) => !v)}
            title="Toggle Smoked-Brass Scrying Loupe (or hold Shift)"
          >
            <EyeIcon className="size-3.5" />
            <span className="max-lg:sr-only">Scry</span>
          </Button>

          <Button
            data-variant="ghost"
            className="h-8 gap-1.5 px-2.5 text-xs text-[#c7bba6] hover:text-[#e4b672]"
            onClick={() => setCommandOpen(true)}
            aria-keyshortcuts={cmdHint.ariaKeyshortcuts}
          >
            <SearchIcon className="size-3.5" />
            <span className="max-sm:sr-only">Index</span>
            <kbd className="hidden rounded border border-[#c49e6c]/25 bg-[#111210] px-1.5 py-0.5 font-mono text-[10px] text-[#9e9381] sm:inline-block">
              {cmdHint.text}
            </kbd>
          </Button>

          <Button
            data-variant="ghost"
            className="h-8 gap-1.5 px-2 text-xs text-slate-300 hover:text-cyan-200"
            onClick={() => setReadingLogOpen(true)}
          >
            <LibraryIcon className="size-3.5" />
            <span className="max-md:sr-only">Log</span>
          </Button>

          <Button
            data-variant="ghost"
            className="h-8 gap-1.5 px-2 text-xs text-slate-300 hover:text-cyan-200"
            onClick={() => setAuthorsOpen(true)}
          >
            <UsersIcon className="size-3.5" />
            <span className="max-md:sr-only">Authors</span>
            <span className="font-mono text-[10.5px] text-slate-400">
              {activeAuthorCount}
            </span>
          </Button>

          <Button
            data-variant="ghost"
            className="alert-bell h-8 gap-1.5 px-2 text-xs text-slate-300 hover:text-amber-200"
            data-unread={unreadHonors.length + unreadFollows.length > 0 || undefined}
            onClick={() => {
              setAlertTab(
                unreadHonors.length === 0 && unreadFollows.length > 0 ? "following" : "awards"
              )
              setAwardsOpen(true)
            }}
          >
            <BellIcon className="size-3.5" />
            <span className="max-md:sr-only">Alerts</span>
            {unreadHonors.length + unreadFollows.length > 0 && (
              <span className="alert-bell-count">
                {unreadHonors.length + unreadFollows.length}
                <span className="sr-only"> new</span>
              </span>
            )}
          </Button>

          <Button
            data-variant="ghost"
            className="h-8 gap-1.5 px-2 text-xs text-slate-300 hover:text-cyan-200"
            onClick={() => setTasteOpen(true)}
          >
            <SlidersHorizontalIcon className="size-3.5" />
            <span className="max-md:sr-only">Taste</span>
          </Button>

          <Button
            data-variant={dirty && activeProfileId === "default" ? "solid" : "outline"}
            className="h-8 gap-1.5 px-2.5 text-xs"
            onClick={() =>
              dirty && activeProfileId === "default"
                ? handleCommitGitHub()
                : setSyncOpen(true)
            }
          >
            <CloudUploadIcon className="size-3.5" />
            <span className="max-sm:sr-only">
              {dirty && activeProfileId === "default" ? "Sync" : "Feeds"}
            </span>
          </Button>

          <Button
            data-variant="outline"
            className="h-8 gap-1.5 px-1.5 pr-2.5 text-xs"
            onClick={() => setProfileOpen(true)}
            aria-label="Switch profile"
          >
            <span className="neuro-socket inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full p-0.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={patchSrcById(activeProfile.patchId)}
                alt=""
                aria-hidden="true"
                className="size-full object-contain"
              />
            </span>
            <span className="hidden max-w-20 truncate font-display text-[11px] font-semibold tracking-wider uppercase sm:inline">
              {activeProfile.name}
            </span>
          </Button>
        </div>
      </header>

      {/* DYNAMIC SELF-EXPANDING THEME RIBBON (UNDER TOPBAR) */}
      <div
        aria-label="Archive fantasy and mystery themes"
        className="theme-ribbon fixed inset-x-0 top-16 z-25 flex h-10 items-center gap-2 px-4"
      >
        <div className="theme-ribbon-scroll flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1">
          <button
            type="button"
            data-active={activeThemeKey === null || undefined}
            onClick={() => setActiveThemeKey(null)}
            className="theme-pill pl-2.5"
          >
            <span>All Themes</span>
            <span className="font-mono text-[9.5px] opacity-70">{visibleBooks.length}</span>
          </button>

          {dynamicThemes.map((t) => {
            const active = activeThemeKey === t.key
            const ThemeIcon = t.style.icon
            return (
              <button
                key={t.key}
                type="button"
                data-active={active || undefined}
                style={{ "--pill-hex": t.hex } as React.CSSProperties}
                onClick={() => setActiveThemeKey(active ? null : t.key)}
                title={`${t.label} · taste weight ${t.weight.toFixed(2)}× · ${t.count} releases`}
                className="theme-pill"
              >
                <span className="neuro-socket inline-flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-full">
                  {t.emblemSrc ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={t.emblemSrc} alt="" aria-hidden="true" className="size-full object-contain" />
                  ) : (
                    <ThemeIcon className="size-3" style={{ color: t.hex }} />
                  )}
                </span>
                <span>{t.label}</span>
                <span className="font-mono text-[9.5px] opacity-65">{t.count}</span>
              </button>
            )
          })}

          {addingTheme ? (
            <form onSubmit={handleAddCustomTheme} className="inline-flex shrink-0 items-center gap-1">
              <input
                type="text"
                autoFocus
                value={newThemeName}
                onChange={(e) => setNewThemeName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setAddingTheme(false)
                    setNewThemeName("")
                  }
                }}
                placeholder="e.g. Haunted Libraries, Dragon Alchemy…"
                className="h-7 w-44 rounded border border-cyan-400/60 bg-[#060a14] px-2 font-mono text-[11px] text-white outline-none"
              />
              <button
                type="submit"
                className="h-7 rounded bg-amber-500/25 px-2 font-mono text-[10px] font-semibold text-amber-200 uppercase hover:bg-amber-500/40"
              >
                Add
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingTheme(true)}
              className="theme-pill border-dashed border-slate-700/90 pl-2 text-slate-400 hover:border-amber-400/60 hover:text-amber-200"
              title="Track an emerging fantasy or mystery motif"
            >
              <PlusIcon className="size-3" />
              <span>Theme</span>
            </button>
          )}
        </div>
      </div>

      {/* HINGED CHARCOAL-LEATHER CASE FOLIO */}
      {dossierOpen && selectedBook && (
        <aside
          aria-label="Case File Book Folio"
          className="dossier-hud-shell"
        >
          <div className="iron-corner iron-corner--tl" style={{ backgroundImage: cornerUrl }} />
          <div className="iron-corner iron-corner--tr" style={{ backgroundImage: cornerUrl }} />
          <div className="iron-corner iron-corner--bl" style={{ backgroundImage: cornerUrl }} />
          <div className="iron-corner iron-corner--br" style={{ backgroundImage: cornerUrl }} />

          <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-b border-[#c49e6c]/20 px-4 py-2.5">
            <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.16em] text-[#cf7b34] uppercase">
              <span className="neuro-socket inline-flex size-5 items-center justify-center overflow-hidden rounded-full p-0.5">
                <SpriteAnimation
                  src={spritePath("scrying-compass.webp")}
                  alt=""
                  frames={8}
                  durationMs={1800}
                  mode="loop"
                  className="size-4 rounded-full"
                />
              </span>
              <span>
                <DecodedText
                  text={`CASE FILE // ${selectedBook.tier.toUpperCase()}`}
                  durationMs={380}
                  triggerKey={selectedBook.id}
                />
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDossierOpen(false)}
              aria-label="Close Case Folio"
              className="inline-flex h-7 items-center gap-1 rounded border border-[#c49e6c]/25 bg-[#121311] px-2 font-mono text-[10px] tracking-wider text-[#b4a792] uppercase transition-colors hover:border-[#cf7b34]/60 hover:text-[#f3e8d6]"
            >
              <span>ESC</span>
              <XIcon className="size-3.5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-1 pb-6">
            <BookDossier
              key={selectedBook.id}
              book={selectedBook}
              emailThreshold={tasteData.email_threshold}
              onBoost={handleBoost}
              onDismiss={(id) => {
                handleDismiss(id)
                setDossierOpen(false)
              }}
              onSetReadingStatus={handleSetReadingStatus}
              onRateBook={handleRateBook}
              onSetPages={handleSetPages}
              finish={
                todayIso
                  ? estimateFinish(selectedBook, booksData.books, todayIso)
                  : null
              }
              follow={(() => {
                const s = seriesOf(selectedBook, booksData.books)
                return {
                  author: Boolean(follows?.authors[authorOf(selectedBook)]),
                  series: s,
                  seriesFollowed: Boolean(s && follows?.series[seriesKey(s.name)]),
                }
              })()}
              onToggleFollowAuthor={handleToggleFollowAuthor}
              onToggleFollowSeries={handleToggleFollowSeries}
            />

            <div className="space-y-4 px-5">
              <BookConstellation
                book={selectedBook}
                books={allScoredBooks}
                authors={authorsData.authors}
                tagLabels={tagLabels}
                onSelectBook={handleOpenDossier}
              />

              <WildcardCard
                books={everyScoredBook}
                model={model}
                taste={tasteData}
                todayIso={todayIso}
                onOpen={handleOpenDossier}
              />
            </div>
          </div>
        </aside>
      )}

      {/* FLOATING SIGNAL CALIBRATION POP-UP (ANCHORED ABOVE COMMAND DOCK) */}
      {calOpen && (
        <section
          aria-label="Signal Calibration Deck"
          className="calibration-popover p-4"
        >
          <div className="mb-3 flex items-center justify-between border-b border-slate-800/80 pb-2.5">
            <div className="flex items-center gap-2 font-display text-xs font-bold tracking-[0.16em] text-amber-300 uppercase">
              <SparklesIcon className="size-3.5 text-orange-400" />
              <span>Signal Calibration · {certaintyPct}% Certainty</span>
            </div>
            <button
              type="button"
              onClick={() => setCalOpen(false)}
              aria-label="Close Calibration Deck"
              className="inline-flex size-6 items-center justify-center rounded border border-slate-700/80 text-slate-400 hover:border-cyan-400/60 hover:text-white"
            >
              <XIcon className="size-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            <CalibrationDeck
              open={true}
              onOpenChange={(next) => {
                if (!next) setCalOpen(false)
              }}
              mode={
                calMode === "triage" && triageQueue.length === 0
                  ? "matchup"
                  : calMode
              }
              index={calIndex}
              triageQueue={triageQueue}
              matchupQueue={matchupQueue}
              deltas={calDeltas}
              probes={calProbes}
              certainty={tasteCertainty}
              taste={learnedTaste}
              onSwitchMode={() => {
                setCalMode((m) => (m === "triage" ? "matchup" : "triage"))
                setCalIndex(0)
                setCalBaseline(null)
                setCalFrozenIds(null)
                setCalFrozenMatchups(null)
              }}
              onTriage={handleCalTriage}
              onAlreadyRead={handleCalAlreadyRead}
              onOpenDossier={handleOpenDossier}
              onMatchup={handleCalMatchup}
              onNextRound={() => {
                setCalRoundSeed((s) => s + 1)
                setCalIndex(0)
                setCalBaseline(null)
                setCalFrozenIds(null)
                setCalFrozenMatchups(null)
              }}
              onSyncGitHub={handleCommitGitHub}
            />

            <div className="grid grid-cols-1 items-center gap-4 rounded-lg border border-slate-800/90 bg-[#070b14]/90 p-4 sm:grid-cols-[200px_1fr]">
              <TasteDrift taste={learnedTaste} inputs={modelInputs} todayIso={todayIso} axes={themeAxes} />
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] tracking-wider text-slate-400 uppercase">
                    Live Taste Vector
                  </span>
                  <Button
                    data-variant="ghost"
                    className="h-7 px-2 text-xs text-cyan-300"
                    onClick={() => {
                      setCalOpen(false)
                      setTasteOpen(true)
                    }}
                  >
                    Tune sliders →
                  </Button>
                </div>
                <p className="text-xs leading-relaxed text-slate-400">
                  Your polygon updates live as you triage or boost releases. Tuesday&apos;s scan focuses on:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(learnedTaste.discovery_focus ?? []).map((tag) => {
                    const st = getSubgenreStyle(tag)
                    return (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#0b101d] px-2.5 py-0.5 font-mono text-[10.5px] text-slate-200"
                      >
                        <span className="size-1.5 rounded-full" style={{ backgroundColor: st.hex }} />
                        {tasteData.tag_weights[tag]?.label ?? tag}
                      </span>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* FLOATING BOTTOM ARCHIVAL DESK DOCK */}
      <nav aria-label="Archive Desk Controls" className="command-dock">
        <div className="flex items-center rounded border border-[#c49e6c]/22 bg-[#0e100f] p-0.5">
          <button
            type="button"
            onClick={() => setLens("trajectory")}
            aria-pressed={lens === "trajectory"}
            className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 font-display text-[12px] font-semibold tracking-wider uppercase transition-all ${
              lens === "trajectory"
                ? "bg-[#cf7b34]/18 text-[#e4b672] shadow-[inset_0_-1.5px_0_#cf7b34]"
                : "text-[#9e9381] hover:text-[#e8dfd0]"
            }`}
          >
            <BookOpenIcon className="size-3.5" />
            <span>Shelves</span>
          </button>
          <button
            type="button"
            onClick={() => setLens("galaxy")}
            aria-pressed={lens === "galaxy"}
            className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 font-display text-[12px] font-semibold tracking-wider uppercase transition-all ${
              lens === "galaxy"
                ? "bg-[#962b33]/25 text-[#f0d8c8] shadow-[inset_0_-1.5px_0_#962b33]"
                : "text-[#9e9381] hover:text-[#e8dfd0]"
            }`}
          >
            <CompassIcon className="size-3.5" />
            <span>Evidence Table</span>
          </button>
        </div>

        <div className="hidden h-5 w-px bg-[#c49e6c]/20 sm:block" />

        <div className="hidden sm:block">
          <SegmentedControl
            aria-label="Filter archive volumes"
            value={tierFilter}
            onValueChange={(v) => setTierFilter(v ?? "all")}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="all">All</SegmentedControlItem>
            <SegmentedControlItem value="upcoming">Upcoming</SegmentedControlItem>
            <SegmentedControlItem value="reading">Reading</SegmentedControlItem>
            <SegmentedControlItem value="read">Read</SegmentedControlItem>
            <SegmentedControlItem value="backlist">Backlist</SegmentedControlItem>
          </SegmentedControl>
        </div>

        <div className="h-5 w-px bg-[#c49e6c]/20" />

        <Button
          data-variant={calOpen ? "solid" : "outline"}
          className="h-8 gap-1.5 px-2.5 text-xs"
          onClick={() => {
            setCalOpen((o) => !o)
            setDossierOpen(false)
          }}
        >
          <SparklesIcon className="size-3.5" />
          <span>Taste</span>
          <span className="hidden font-mono text-[10px] opacity-80 md:inline">
            {certaintyPct}%
          </span>
        </Button>

        <Button
          data-variant={manifestOpen ? "solid" : "outline"}
          className="h-8 gap-1.5 px-2.5 text-xs"
          onClick={() => setManifestOpen(true)}
        >
          <ListIcon className="size-3.5" />
          <span className="max-sm:sr-only">Ledger</span>
          <span className="font-mono text-[10px] opacity-80">{visibleBooks.length}</span>
        </Button>

        <div className="hidden h-5 w-px bg-[#c49e6c]/20 md:block" />

        <button
          type="button"
          onClick={cycleMood}
          title={`Sanctum Atmosphere: ${activeMoodObj.label} (click to cycle)`}
          aria-label={`Cycle sanctum atmosphere (current: ${activeMoodObj.label})`}
          className="hidden h-8 items-center gap-1.5 rounded border border-[#c49e6c]/22 bg-[#141513] px-2 font-mono text-[10px] text-[#c7bba6] transition-colors hover:border-[#cf7b34]/60 hover:text-[#f3e8d6] md:inline-flex"
        >
          {sanctumMood === "tallow" ? (
            <FlameIcon className="size-3.5 text-[#cf7b34]" />
          ) : sanctumMood === "storm" ? (
            <CloudRainIcon className="size-3.5 text-[#61768c]" />
          ) : (
            <MoonIcon className="size-3.5 text-[#4d7c76]" />
          )}
          <span className="hidden xl:inline">{activeMoodObj.label}</span>
        </button>

        <button
          type="button"
          onClick={toggleFoley}
          title={foleyOn ? "Mute parlor foley" : "Enable subtle parlor foley (page turns, wax seal, rain)"}
          aria-label={foleyOn ? "Mute parlor foley" : "Enable parlor foley"}
          className={`hidden h-8 w-8 items-center justify-center rounded border transition-colors md:inline-flex ${
            foleyOn
              ? "border-[#cf7b34]/60 bg-[#221912] text-[#e4b672]"
              : "border-[#c49e6c]/20 bg-[#141513] text-[#8c8170] hover:border-[#c49e6c]/45 hover:text-[#e8dfd0]"
          }`}
        >
          {foleyOn ? <Volume2Icon className="size-3.5" /> : <VolumeXIcon className="size-3.5" />}
        </button>

        <Button
          data-variant="outline"
          className="h-8 gap-1 px-2.5 text-xs"
          onClick={() => setLogBookOpen(true)}
          title="Log a book you read or want to track"
        >
          <BookPlusIcon className="size-3.5" />
          <span className="hidden md:inline">Log</span>
        </Button>
      </nav>

      {/* SLIDE-OVER MANIFEST / TIMELINE DRAWER (WITH 36PX 3D SUBGENRE MEDALLIONS) */}
      <Drawer open={manifestOpen} onOpenChange={setManifestOpen} side="left">
        <DrawerBackdrop className="bg-black/55 backdrop-blur-[2px]" />
        <DrawerContent className="flex h-full w-full max-w-md flex-col gap-3 border-r border-slate-800 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DrawerTitle className="font-display text-base font-bold tracking-[0.12em] text-white uppercase">
                Signal Manifest
              </DrawerTitle>
              <DrawerDescription className="font-mono text-[11px] text-slate-400">
                Chronological feed &amp; rapid filter across {visibleBooks.length} releases
              </DrawerDescription>
            </div>
            <DrawerClose data-variant="ghost" className="h-7 px-2 text-xs">
              Done
            </DrawerClose>
          </div>

          <div className="space-y-2 border-b border-slate-800/90 pb-3">
            <div className="flex items-center justify-between gap-2">
              <SegmentedControl
                aria-label="Filter releases"
                value={tierFilter}
                onValueChange={(v) => setTierFilter(v ?? "all")}
              >
                <SegmentedControlIndicator />
                <SegmentedControlItem value="all">All</SegmentedControlItem>
                <SegmentedControlItem value="upcoming">Upcoming</SegmentedControlItem>
                <SegmentedControlItem value="reading">Reading</SegmentedControlItem>
                <SegmentedControlItem value="read">Read</SegmentedControlItem>
                <SegmentedControlItem value="backlist">Backlist</SegmentedControlItem>
              </SegmentedControl>

              <Button
                data-variant="ghost"
                className="h-7 px-2 font-mono text-[11px] text-slate-400"
                onClick={() => setSortBy((s) => (s === "date" ? "score" : "date"))}
              >
                <span key={sortBy} className="gyro-flip inline-block">
                  {sortBy === "date" ? "Date ↑" : "Predicted ↓"}
                </span>
              </Button>
            </div>

            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter manifest by title, author, tag…"
                className="hud-input h-8 w-full rounded-md border border-slate-800 bg-[#060912] pr-2.5 pl-8 text-xs text-slate-100 outline-none"
              />
            </div>
          </div>

          <div className="timeline-scroll relative min-h-0 flex-1 overflow-y-auto pr-1">
            {visibleBooks.length === 0 ? (
              <div className="sonar-empty py-10 text-center">
                <span aria-hidden="true" className="sonar">
                  <span />
                  <span />
                  <span />
                </span>
                <p className="mt-4 text-xs font-medium text-slate-300">No signals in range</p>
                <p className="mt-1 text-xs text-slate-500">
                  Widen the filter or clear search terms.
                </p>
              </div>
            ) : (
              <Timeline
                key={`${tierFilter}|${sortBy}`}
                aria-label="Upcoming book releases"
                className="relative space-y-1.5"
              >
                {visibleBooks.map((book, idx) => {
                  const active = selectedBook?.id === book.id
                  const { style: subStyle } = getPrimarySubgenre(book.matched_tags)
                  const SubIcon = subStyle.icon
                  const relic = firstSubgenreEmblem(book.matched_tags)
                  const isLast = idx === visibleBooks.length - 1
                  const proximity = orbitalProximity(book.days_until_release)
                  const monthKey = waypointKey(book.release_date)
                  const waypoint =
                    sortBy === "date" &&
                    (idx === 0 || waypointKey(visibleBooks[idx - 1].release_date) !== monthKey)
                      ? waypointLabel(monthKey, todayIso)
                      : undefined
                  return (
                    <TimelineItem
                      key={book.id}
                      onClick={() => handleOpenDossier(book)}
                      data-active={active || undefined}
                      data-waypoint={waypoint}
                      style={{ "--i": Math.min(idx, 14) } as React.CSSProperties}
                      className={`timeline-card group relative flex cursor-pointer items-start gap-3 rounded-lg border px-2.5 py-2.5 ${
                        active
                          ? "border-cyan-500/45 bg-[#101829]"
                          : "border-transparent hover:border-slate-800 hover:bg-[#0d1422]/85"
                      }`}
                    >
                      <div className="relative flex flex-col items-center pt-0.5">
                        <TimelineMarker
                          className="neuro-socket relative z-10 flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full p-0.5 transition-transform duration-200 group-hover:scale-110"
                          style={{
                            borderColor: active ? subStyle.hex : subStyle.border,
                          }}
                        >
                          {proximity && (
                            <span
                              aria-hidden="true"
                              className="proximity-orbit"
                              style={
                                {
                                  "--orbit-r": `${proximity.radius}px`,
                                  "--orbit-period": `${proximity.period}s`,
                                  "--orbit-strength": proximity.strength,
                                  "--orbit-color": subStyle.hex,
                                } as React.CSSProperties
                              }
                            />
                          )}
                          {relic ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={relic}
                              alt=""
                              aria-hidden="true"
                              className="size-full rounded-full object-contain"
                            />
                          ) : (
                            <SubIcon className="relative size-4" style={{ color: subStyle.hex }} />
                          )}
                        </TimelineMarker>
                        {!isLast && (
                          <TimelineConnector
                            className="mt-1 min-h-6 w-px flex-1 bg-slate-800 transition-colors"
                            style={
                              active
                                ? {
                                    background: `linear-gradient(to bottom, ${subStyle.hex}, transparent)`,
                                  }
                                : undefined
                            }
                          />
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
                        <div className="min-w-0">
                          <TimelineTitle className="font-display truncate text-sm font-semibold text-slate-100">
                            {book.title}
                          </TimelineTitle>
                          <TimelineDescription className="truncate text-xs text-slate-400">
                            {book.author}
                          </TimelineDescription>
                          <TimelineTime
                            dateTime={book.release_date}
                            className="mt-1 block font-mono text-[10.5px] text-slate-400"
                          >
                            {releaseLabel(book)}
                          </TimelineTime>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span
                            className="rounded border border-slate-700/80 bg-[#080d18] px-1.5 py-0.5 font-mono text-[11px] font-semibold"
                            style={
                              active
                                ? {
                                    borderColor: subStyle.border,
                                    color: subStyle.hex,
                                  }
                                : undefined
                            }
                          >
                            {book.rating ? `${book.rating.toFixed(1)}★` : formatPrediction(book.prediction)}
                          </span>
                          {book.reading_status === "read" && (
                            <span className="font-mono text-[9.5px] text-emerald-400 uppercase">
                              Read
                            </span>
                          )}
                          {book.reading_status === "dnf" && (
                            <span className="font-mono text-[9.5px] text-rose-400 uppercase">
                              DNF
                            </span>
                          )}
                          {book.reading_status === "reading" && (
                            <span className="font-mono text-[9.5px] text-cyan-400 uppercase">
                              Reading
                            </span>
                          )}
                          <HonorPip honors={book.honors} />
                          {book.user_signal === "liked" && !book.reading_status && (
                            <StarIcon
                              className="size-3 fill-current"
                              style={{ color: "#fb923c" }}
                            />
                          )}
                        </div>
                      </div>
                    </TimelineItem>
                  )
                })}
              </Timeline>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      <LaunchSequence
        books={releaseBooks}
        todayIso={todayIso}
        onOpenBook={handleOpenDossier}
        onWantToRead={(book) => handleSetReadingStatus(book.id, "want")}
      />

      {/* Command Palette (⌘K) */}
      <RatePrompt
        book={ratePromptBook}
        taste={tasteData}
        model={model}
        onRate={handleRateBook}
        onClose={() => setRatePromptId(null)}
      />

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        books={allScoredBooks}
        onSelectBook={(id) => {
          setSelectedBookId(id)
          setDossierOpen(true)
        }}
        onOpenAuthors={() => setAuthorsOpen(true)}
        onOpenTaste={() => setTasteOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
        onToggleCalibration={() => setCalOpen((o) => !o)}
        onCommitGitHub={handleCommitGitHub}
      />

      <AwardWatchDrawer
        open={awardsOpen}
        onOpenChange={setAwardsOpen}
        alerts={honorAlerts}
        seen={seenHonorKeys}
        onOpenBook={(bookId, key) => {
          markHonorsSeen([key])
          setAwardsOpen(false)
          const book = allScoredBooks.find((b) => b.id === bookId)
          if (book) handleOpenDossier(book)
        }}
        onMarkAllRead={() => markHonorsSeen(honorAlerts.map((a) => a.key))}
        tab={alertTab}
        onTabChange={setAlertTab}
        followingUnread={unreadFollows.length}
        following={
          <FollowingPanel
            books={allScoredBooks}
            authors={authorsData.authors}
            follows={follows ?? EMPTY_FOLLOWS}
            alerts={followAlerts}
            onToggleAuthor={(id) => {
              const a = authorsData.authors.find((x) => x.id === id)
              handleToggleFollowAuthor({ author: a?.name ?? id, author_id: id })
            }}
            onToggleSeries={handleToggleFollowSeries}
            onOpenBook={(bookId, key) => {
              if (key && follows) {
                const alert = followAlerts.find((a) => a.key === key)
                if (alert) updateFollows(markAlertsSeen(follows, [alert]))
              }
              setAwardsOpen(false)
              const book = allScoredBooks.find((b) => b.id === bookId)
              if (book) handleOpenDossier(book)
            }}
            onMarkAllRead={() => follows && updateFollows(markAlertsSeen(follows, unreadFollows))}
          />
        }
      />

      <ReadingLogDrawer
        open={readingLogOpen}
        onOpenChange={setReadingLogOpen}
        books={allScoredBooks}
        taste={tasteData}
        todayIso={todayIso}
        onReorderQueue={handleReorderQueue}
        onStartReading={(id) => handleSetReadingStatus(id, "reading")}
        onFinish={(id) => handleSetReadingStatus(id, "read")}
        onUpdateProgress={handleUpdateProgress}
        onOpenBook={(id) => {
          setReadingLogOpen(false)
          const book = allScoredBooks.find((b) => b.id === id)
          if (book) handleOpenDossier(book)
        }}
      />

      {/* Draggable Drawers */}
      <ProfileDrawer
        open={profileOpen}
        onOpenChange={setProfileOpen}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onSwitchProfile={handleSwitchProfile}
        onCreateProfile={handleCreateProfile}
        onUpdateProfilePatch={handleUpdateProfilePatch}
        onDeleteProfile={handleDeleteProfile}
        onExportProfile={handleExportProfile}
        onImportProfile={handleImportProfile}
      />

      <LogBookDrawer
        open={logBookOpen}
        onOpenChange={setLogBookOpen}
        authors={authorsData.authors}
        taste={tasteData}
        onLogBook={handleLogBook}
      />

      <AuthorsDrawer
        open={authorsOpen}
        onOpenChange={setAuthorsOpen}
        authors={authorsData.authors}
        onAddAuthor={handleAddAuthor}
        onMoveAuthor={handleMoveAuthor}
        onOpenOnboarding={() => setOnboardingOpen(true)}
      />

      <AuthorOnboarding
        open={onboardingOpen}
        onOpenChange={setOnboardingOpen}
        onComplete={handleCompleteOnboarding}
      />

      {/* BROODING SANCTUM WYRM CORNER PERCH */}
      <div className="sanctum-wyrm-perch">
        <button
          type="button"
          data-flaring={wyrmFlaring || undefined}
          onClick={() => {
            triggerWyrmFlare()
            cycleMood()
          }}
          title="The Sanctum Wyrm — click to stir the hearth & cycle room mood"
          aria-label="Stir the Sanctum Wyrm and cycle room mood"
          className="sanctum-wyrm-btn"
        >
          <SpriteAnimation
            src={spritePath("hearth-wyrm.webp")}
            alt="Sanctum Wyrm curled atop antique books"
            frames={8}
            durationMs={wyrmFlaring ? 950 : 2800}
            mode="loop"
            playKey={wyrmFlareKey}
            className="h-full w-full"
          />
        </button>
      </div>

      <TasteDrawer
        open={tasteOpen}
        onOpenChange={setTasteOpen}
        taste={tasteData}
        axes={themeAxes}
        themeCandidates={themeCandidates}
        themeTargets={themeTargets}
        onThemeDecision={handleThemeDecision}
        onChangeThreshold={(val) => {
          const nextTaste = { ...tasteData, email_threshold: val }
          setTasteData(nextTaste)
          persistLocal(authorsData, nextTaste, booksData)
        }}
        onChangeWeight={(tagKey, val) => {
          const prevWeight = Number(tasteData.tag_weights[tagKey]?.weight ?? val)
          const nextTaste: TasteData = {
            ...tasteData,
            feedback_history: recordTune(
              tasteData.feedback_history,
              tagKey,
              tasteData.tag_weights[tagKey]?.label ?? tagKey,
              Math.round((val - prevWeight) * 1000) / 1000,
              localIsoDate()
            ),
            tag_weights: {
              ...tasteData.tag_weights,
              [tagKey]: { ...tasteData.tag_weights[tagKey], weight: val },
            },
          }
          nextTaste.discovery_focus = computeDiscoveryFocus(nextTaste)
          setTasteData(nextTaste)
          persistLocal(authorsData, nextTaste, booksData)
        }}
      />

      <SyncDrawer
        open={syncOpen}
        onOpenChange={setSyncOpen}
        initialRepo={ghRepo}
        initialBranch={ghBranch}
        initialToken={ghToken}
        onSaveSettings={(r, b, t) => {
          setGhRepo(r)
          setGhBranch(b)
          setGhToken(t)
          localStorage.setItem("emberglass_gh_repo", r)
          localStorage.setItem("emberglass_gh_branch", b)
          if (t) localStorage.setItem("emberglass_gh_token", t)
          else localStorage.removeItem("emberglass_gh_token")
          toaster("Saved GitHub sync settings locally")
        }}
        onClearToken={() => {
          setGhToken("")
          localStorage.removeItem("emberglass_gh_token")
          toaster("Cleared saved GitHub token")
        }}
        onCommitGitHub={handleCommitGitHub}
        onCopyUrl={(url) => {
          navigator.clipboard?.writeText(url)
          toaster("Copied feed URL")
        }}
      />

      {/* Toast Region */}
      <ToastRegion toaster={toaster}>
        {() => (
          <Toast>
            <div data-slot="stack">
              <ToastTitle />
              <ToastDescription />
            </div>
            <ToastAction data-variant="solid" />
          </Toast>
        )}
      </ToastRegion>
    </div>
  )
}
