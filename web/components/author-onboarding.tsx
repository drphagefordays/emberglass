"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CheckIcon,
  CloudIcon,
  CompassIcon,
  CopyIcon,
  DownloadIcon,
  FingerprintIcon,
  FolderOpenIcon,
  GlobeIcon,
  HardDriveIcon,
  KeyRoundIcon,
  Link2Icon,
  Loader2Icon,
  LockIcon,
  PlusIcon,
  RefreshCwIcon,
  ScaleIcon,
  SearchIcon,
  SparklesIcon,
  StampIcon,
  UploadIcon,
  UserIcon,
  XIcon,
} from "lucide-react"
import type { Author, AuthorTier, PairSide, TasteData } from "@/lib/types"
import { ARCHETYPES, type ArchetypeMatchup } from "@/lib/model"
import { getSubgenreStyle } from "@/lib/subgenres"
import { subgenreEmblemPath, surfacePath } from "@/lib/assets"
import { AUTHOR_GOAL_MIN, suggestExpansionAuthors } from "@/lib/expansion"
import {
  DEFAULT_EDITION_LANGUAGE,
  EDITION_LANGUAGES,
  type EditionLanguage,
  type LiveAuthorHit,
  canonicalAuthorId,
  findCanonicalAuthor,
  mapSubjectsToTags,
  searchAuthorsLive,
} from "@/lib/live-catalog"
import { buildMagicSyncLink, isValidSyncKey } from "@/lib/cloud-sync"
import { isWebAuthnPasskeySupported, signInWithPasskey } from "@/lib/passkey-auth"

export interface StarterAuthor {
  name: string
  tags: string[]
  shelf: string
  notableWork?: string
}

export const STARTER_POOL: StarterAuthor[] = [
  // Dark Romantasy & Courtly Intrigue
  { name: "Mary E. Pearson", tags: ["dark-romantasy", "gaslamp-manners", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue", notableWork: "The Kiss of Deception" },
  { name: "Rachel Gillig", tags: ["dark-romantasy", "elemental-spellcraft", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue", notableWork: "One Dark Window" },
  { name: "Rebecca Ross", tags: ["dark-romantasy", "bibliomystery", "elemental-spellcraft"], shelf: "Dark Romantasy & Intrigue", notableWork: "Divine Rivals" },
  { name: "Leigh Bardugo", tags: ["dark-romantasy", "historical-mystery", "elemental-spellcraft"], shelf: "Dark Romantasy & Intrigue", notableWork: "Six of Crows" },
  { name: "Holly Black", tags: ["dark-romantasy", "whimsical-folklore", "gaslamp-manners"], shelf: "Dark Romantasy & Intrigue", notableWork: "The Cruel Prince" },
  { name: "Carissa Broadbent", tags: ["dark-romantasy", "elemental-spellcraft", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue", notableWork: "The Serpent and the Wings of Night" },
  { name: "Rebecca Yarros", tags: ["dark-romantasy", "dragons-mythic-beasts", "elemental-spellcraft"], shelf: "Dark Romantasy & Intrigue", notableWork: "Fourth Wing" },
  { name: "Kerri Maniscalco", tags: ["dark-romantasy", "historical-mystery", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue", notableWork: "Kingdom of the Wicked" },

  // Dragons & High Magic
  { name: "Robert Jackson Bennett", tags: ["arcane-mystery", "elemental-spellcraft", "dragons-mythic-beasts"], shelf: "Dragons & High Magic", notableWork: "The Tainted Cup" },
  { name: "Naomi Novik", tags: ["dragons-mythic-beasts", "elemental-spellcraft", "whimsical-folklore"], shelf: "Dragons & High Magic", notableWork: "Spinning Silver" },
  { name: "Marie Brennan", tags: ["dragons-mythic-beasts", "gaslamp-manners", "historical-mystery"], shelf: "Dragons & High Magic", notableWork: "A Natural History of Dragons" },
  { name: "V. E. Schwab", tags: ["elemental-spellcraft", "gaslamp-manners", "atmospheric-noir"], shelf: "Dragons & High Magic", notableWork: "A Darker Shade of Magic" },
  { name: "Robin Hobb", tags: ["dragons-mythic-beasts", "elemental-spellcraft", "atmospheric-noir"], shelf: "Dragons & High Magic", notableWork: "Assassin's Apprentice" },
  { name: "George R. R. Martin", tags: ["dragons-mythic-beasts", "atmospheric-noir"], shelf: "Dragons & High Magic", notableWork: "A Game of Thrones" },
  { name: "Samantha Shannon", tags: ["dragons-mythic-beasts", "elemental-spellcraft"], shelf: "Dragons & High Magic", notableWork: "The Priory of the Orange Tree" },
  { name: "Brandon Sanderson", tags: ["elemental-spellcraft", "dragons-mythic-beasts"], shelf: "Dragons & High Magic", notableWork: "The Final Empire" },

  // Arcane, Folklore & Hearth
  { name: "Travis Baldree", tags: ["cozy-tavern-hearth", "dragons-mythic-beasts"], shelf: "Arcane, Folklore & Hearth", notableWork: "Legends & Lattes" },
  { name: "T. Kingfisher", tags: ["whimsical-folklore", "cozy-tavern-hearth", "atmospheric-noir"], shelf: "Arcane, Folklore & Hearth", notableWork: "Nettle & Bone" },
  { name: "Katherine Addison", tags: ["arcane-mystery", "gaslamp-manners", "cozy-tavern-hearth"], shelf: "Arcane, Folklore & Hearth", notableWork: "The Goblin Emperor" },
  { name: "Heather Fawcett", tags: ["whimsical-folklore", "historical-mystery", "cozy-tavern-hearth"], shelf: "Arcane, Folklore & Hearth", notableWork: "Emily Wilde's Encyclopaedia of Faeries" },
  { name: "Susanna Clarke", tags: ["gaslamp-manners", "whimsical-folklore", "bibliomystery"], shelf: "Arcane, Folklore & Hearth", notableWork: "Piranesi" },
  { name: "Freya Marske", tags: ["gaslamp-manners", "arcane-mystery", "elemental-spellcraft"], shelf: "Arcane, Folklore & Hearth", notableWork: "A Marvellous Light" },
  { name: "Sarah Beth Durst", tags: ["cozy-tavern-hearth", "elemental-spellcraft", "whimsical-folklore"], shelf: "Arcane, Folklore & Hearth", notableWork: "The Spellshop" },
  { name: "R. F. Kuang", tags: ["elemental-spellcraft", "historical-mystery", "bibliomystery"], shelf: "Arcane, Folklore & Hearth", notableWork: "Babel" },

  // Mysteries, Forensics & Whodunits
  { name: "Agatha Christie", tags: ["locked-room-puzzle", "cozy-whodunit", "historical-mystery"], shelf: "Mysteries & Whodunits", notableWork: "Murder on the Orient Express" },
  { name: "Arthur Conan Doyle", tags: ["locked-room-puzzle", "historical-mystery", "atmospheric-noir"], shelf: "Mysteries & Whodunits", notableWork: "The Hound of the Baskervilles" },
  { name: "Edgar Allan Poe", tags: ["atmospheric-noir", "locked-room-puzzle"], shelf: "Mysteries & Whodunits", notableWork: "The Murders in the Rue Morgue" },
  { name: "Richard Osman", tags: ["cozy-whodunit", "locked-room-puzzle"], shelf: "Mysteries & Whodunits", notableWork: "The Thursday Murder Club" },
  { name: "Benjamin Stevenson", tags: ["locked-room-puzzle", "cozy-whodunit", "bibliomystery"], shelf: "Mysteries & Whodunits", notableWork: "Everyone in My Family Has Killed Someone" },
  { name: "Janice Hallett", tags: ["bibliomystery", "locked-room-puzzle", "cozy-whodunit"], shelf: "Mysteries & Whodunits", notableWork: "The Appeal" },
  { name: "Anthony Horowitz", tags: ["bibliomystery", "locked-room-puzzle", "historical-mystery"], shelf: "Mysteries & Whodunits", notableWork: "Magpie Murders" },
  { name: "Stuart Turton", tags: ["locked-room-puzzle", "atmospheric-noir", "arcane-mystery"], shelf: "Mysteries & Whodunits", notableWork: "The 7 1/2 Deaths of Evelyn Hardcastle" },
]

const SHELVES = [
  "Dark Romantasy & Intrigue",
  "Dragons & High Magic",
  "Arcane, Folklore & Hearth",
  "Mysteries & Whodunits",
]

type OnboardingStep = "profile" | "quiz" | "authors"

interface SelectedAuthorEntry {
  name: string
  tags: string[]
  tier: AuthorTier
  notable_works?: string[]
  similar_to?: string[]
  aliases?: string[]
}

export interface AuthorOnboardingProps {
  open: boolean
  isFirstLaunch?: boolean
  canClose?: boolean
  knownTagKeys?: string[]
  taste?: TasteData
  /** Current tracked authors — pre-seeded when reopening the wizard to refine the roster. */
  existingAuthors?: Author[]
  /** Curated showcase author metadata for canonical ID, tags, notable works & similar_to linkage. */
  catalogAuthors?: Author[]
  profileName?: string
  preferredLanguage?: EditionLanguage
  cloudSyncKey?: string
  onLinkCloudKey?: (rawKey: string) => Promise<boolean>
  linkedFileName?: string | null
  supportsDiskMemory?: boolean
  onChangeProfileName?: (name: string) => void
  onChangePreferredLanguage?: (lang: EditionLanguage) => void
  onLinkNewMemoryFile?: () => void
  onOpenMemoryFile?: () => void
  onImportArchive?: (file: File) => void
  onExportArchive?: () => void
  onRecordMatchup?: (pair: { a: PairSide; b: PairSide; winner: "a" | "b" }) => void
  onOpenChange: (open: boolean) => void
  onComplete: (picked: Author[], resetBooks: boolean) => void
  onLoadShowcase?: () => void
}

function seedSelectedFromExisting(existing: Author[] | undefined, isFirstLaunch: boolean): Map<string, SelectedAuthorEntry> {
  const map = new Map<string, SelectedAuthorEntry>()
  if (isFirstLaunch || !existing?.length) return map
  for (const a of existing) {
    if (a.tier === "muted") continue
    map.set(a.id, {
      name: a.name,
      tags: [...(a.tags ?? [])],
      tier: a.tier,
      notable_works: a.notable_works?.length ? [...a.notable_works] : undefined,
      similar_to: a.similar_to?.length ? [...a.similar_to] : undefined,
      aliases: a.aliases?.length ? [...a.aliases] : undefined,
    })
  }
  return map
}

export function AuthorOnboarding({
  open,
  isFirstLaunch = false,
  canClose,
  knownTagKeys = [],
  taste,
  existingAuthors,
  catalogAuthors = [],
  profileName = "",
  preferredLanguage = DEFAULT_EDITION_LANGUAGE,
  cloudSyncKey = "",
  onLinkCloudKey,
  linkedFileName = null,
  supportsDiskMemory = false,
  onChangeProfileName,
  onChangePreferredLanguage,
  onLinkNewMemoryFile,
  onOpenMemoryFile,
  onImportArchive,
  onExportArchive,
  onRecordMatchup,
  onOpenChange,
  onComplete,
  onLoadShowcase,
}: AuthorOnboardingProps) {
  const [step, setStep] = React.useState<OnboardingStep>(isFirstLaunch ? "profile" : "authors")
  const [copiedCloud, setCopiedCloud] = React.useState<"key" | "link" | null>(null)
  const [restoreKeyInput, setRestoreKeyInput] = React.useState("")
  const [restoringCloud, setRestoringCloud] = React.useState(false)
  const [restoreKeyError, setRestoreKeyError] = React.useState<string | null>(null)
  const passkeySupported = React.useSyncExternalStore(
    () => () => {},
    isWebAuthnPasskeySupported,
    () => false
  )
  const [passkeySigningIn, setPasskeySigningIn] = React.useState(false)
  const [quizIndex, setQuizIndex] = React.useState(0)
  const [quizPicks, setQuizPicks] = React.useState<Record<string, "a" | "b">>({})
  const [selected, setSelected] = React.useState<Map<string, SelectedAuthorEntry>>(() =>
    seedSelectedFromExisting(existingAuthors, isFirstLaunch)
  )
  const [query, setQuery] = React.useState("")
  const [liveHits, setLiveHits] = React.useState<LiveAuthorHit[]>([])
  const [searchedQuery, setSearchedQuery] = React.useState("")
  const [searching, setSearching] = React.useState(false)
  const [searchError, setSearchError] = React.useState<string | null>(null)
  const [retryNonce, setRetryNonce] = React.useState(0)
  const [activeHitIdx, setActiveHitIdx] = React.useState(0)
  const [justAdded, setJustAdded] = React.useState<string | null>(null)
  const [activeShelf, setActiveShelf] = React.useState<string>(SHELVES[0])
  const [resetBooks, setResetBooks] = React.useState(isFirstLaunch)
  const importInputRef = React.useRef<HTMLInputElement>(null)
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const addedTimerRef = React.useRef<number | null>(null)

  const activeStep: OnboardingStep = isFirstLaunch ? step : "authors"
  const allowClose = canClose ?? !isFirstLaunch
  const trimmedQuery = query.trim()

  const flashAdded = React.useCallback((label: string) => {
    setJustAdded(label)
    if (addedTimerRef.current) window.clearTimeout(addedTimerRef.current)
    addedTimerRef.current = window.setTimeout(() => setJustAdded(null), 2200)
  }, [])

  React.useEffect(() => {
    return () => {
      if (addedTimerRef.current) window.clearTimeout(addedTimerRef.current)
    }
  }, [])

  // Live debounced Open Library search across millions of authors worldwide
  React.useEffect(() => {
    if (!open || activeStep !== "authors" || trimmedQuery.length < 2) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      setSearchError(null)
      searchAuthorsLive(trimmedQuery, controller.signal)
        .then((hits) => {
          if (!controller.signal.aborted) {
            setLiveHits(hits)
            setSearchedQuery(trimmedQuery)
            setActiveHitIdx(0)
            setSearching(false)
          }
        })
        .catch((err) => {
          if (!controller.signal.aborted && (err as Error)?.name !== "AbortError") {
            setLiveHits([])
            setSearchedQuery(trimmedQuery)
            setSearchError("Open Library is temporarily slow — retry or click Add Exact below.")
            setSearching(false)
          }
        })
    }, 220)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [trimmedQuery, open, activeStep, retryNonce])

  React.useEffect(() => {
    if (!open || !allowClose) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (activeStep === "authors" && query.trim().length > 0) return
        onOpenChange(false)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, allowClose, onOpenChange, activeStep, query])

  const knownCatalog = React.useMemo<Author[]>(() => {
    const byId = new Map<string, Author>()
    for (const a of catalogAuthors) byId.set(a.id, a)
    for (const a of existingAuthors ?? []) {
      if (!byId.has(a.id)) byId.set(a.id, a)
    }
    return [...byId.values()]
  }, [catalogAuthors, existingAuthors])

  const selectedAsAuthors = React.useMemo<Author[]>(
    () =>
      [...selected.entries()].map(([id, a]) => ({
        id,
        name: a.name,
        tier: a.tier,
        affinity: a.tier === "core" ? 5 : 4,
        tags: a.tags,
        notable_works: a.notable_works ?? [],
        similar_to: a.similar_to ?? [],
        ...(a.aliases?.length ? { aliases: a.aliases } : {}),
      })),
    [selected]
  )

  const expansionSuggestions = React.useMemo(() => {
    if (selectedAsAuthors.length < 3 || !taste) return []
    const pool = [
      ...knownCatalog.map((a) => ({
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
      authors: selectedAsAuthors,
      taste,
      candidatePool: pool,
      limit: 4,
    })
  }, [selectedAsAuthors, taste, knownCatalog])

  const isQueryActive = activeStep === "authors" && trimmedQuery.length >= 2
  const shownLiveHits = isQueryActive && searchedQuery === trimmedQuery ? liveHits : []
  const shownSearchError = isQueryActive && searchedQuery === trimmedQuery ? searchError : null
  const isSearching = isQueryActive && (searching || searchedQuery !== trimmedQuery) && !shownSearchError
  const showDropdown =
    isQueryActive &&
    (isSearching || shownLiveHits.length > 0 || Boolean(shownSearchError) || searchedQuery === trimmedQuery)

  if (!open) return null

  const count = selected.size
  const goalMin = AUTHOR_GOAL_MIN
  const goalReached = count >= goalMin
  const progressPct = Math.min(100, (count / goalMin) * 100)
  const currentDuel: ArchetypeMatchup = ARCHETYPES[quizIndex % ARCHETYPES.length]
  const quizCompletedCount = Object.keys(quizPicks).length

  const resolveEntry = (input: {
    name: string
    key?: string
    tags?: string[]
    topWork?: string
    alternateNames?: string[]
  }): { id: string; entry: SelectedAuthorEntry } => {
    const clean = input.name.trim()
    const canonical = findCanonicalAuthor(clean, knownCatalog, input.alternateNames ?? [])
    const id = canonical?.id ?? canonicalAuthorId(clean, input.key)
    const mergedTags = [...new Set([...(canonical?.tags ?? []), ...(input.tags ?? [])])]
    const notable = [
      ...new Set([
        ...(canonical?.notable_works ?? []),
        ...(input.topWork ? [input.topWork] : []),
      ]),
    ]
    const aliases = [
      ...new Set([
        ...(canonical?.aliases ?? []),
        ...(input.alternateNames ?? []),
        ...(canonical && canonical.name.toLowerCase() !== clean.toLowerCase() ? [clean] : []),
      ]),
    ]
    return {
      id,
      entry: {
        name: canonical?.name ?? clean,
        tags: mergedTags,
        // Watchlist by default (plan J3): core adds +0.5★ to every book by the
        // author before any evidence, so onboarding many authors as core
        // lifted the whole catalogue. Toggle to core here, or rate one of their
        // books ≥ 4.5★ (lib/expansion.ts promotes).
        tier: "watchlist",
        ...(notable.length > 0 ? { notable_works: notable } : {}),
        ...(canonical?.similar_to?.length ? { similar_to: [...canonical.similar_to] } : {}),
        ...(aliases.length > 0 ? { aliases } : {}),
      },
    }
  }

  const handleQuizChoose = (side: "a" | "b") => {
    setQuizPicks((prev) => ({ ...prev, [currentDuel.id]: side }))
    onRecordMatchup?.({
      a: { title: currentDuel.a.title, tags: currentDuel.a.tags },
      b: { title: currentDuel.b.title, tags: currentDuel.b.tags },
      winner: side,
    })
    window.setTimeout(() => {
      if (quizIndex + 1 < ARCHETYPES.length) {
        setQuizIndex((i) => i + 1)
      } else {
        setStep("authors")
      }
    }, 340)
  }

  const toggleStarterAuthor = (name: string, tags: string[], notableWork?: string) => {
    const { id, entry } = resolveEntry({ name, tags, topWork: notableWork })
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.set(id, entry)
        flashAdded(`Added ${entry.name}`)
      }
      return next
    })
  }

  const addLiveHit = (hit: LiveAuthorHit) => {
    const mapped = mapSubjectsToTags(hit.subjects, knownTagKeys)
    const { id, entry } = resolveEntry({
      name: hit.name,
      key: hit.key,
      tags: mapped,
      topWork: hit.topWork,
      alternateNames: hit.alternateNames,
    })
    if (selected.has(id)) {
      flashAdded(`${entry.name} is already on your list`)
      setQuery("")
      setLiveHits([])
      setSearchedQuery("")
      searchInputRef.current?.focus()
      return
    }
    setSelected((prev) => {
      const next = new Map(prev)
      next.set(id, entry)
      return next
    })
    flashAdded(`Added ${entry.name}`)
    setQuery("")
    setLiveHits([])
    setSearchedQuery("")
    setActiveHitIdx(0)
    searchInputRef.current?.focus()
  }

  const addExactQuery = () => {
    const clean = query.trim()
    if (!clean) return
    const { id, entry } = resolveEntry({ name: clean })
    setSelected((prev) => {
      if (prev.has(id)) return prev
      const next = new Map(prev)
      next.set(id, entry)
      return next
    })
    flashAdded(`Added ${entry.name}`)
    setQuery("")
    setLiveHits([])
    setSearchedQuery("")
    setActiveHitIdx(0)
    searchInputRef.current?.focus()
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!trimmedQuery) return
    if (shownLiveHits.length > 0 && activeHitIdx >= 0 && activeHitIdx < shownLiveHits.length) {
      addLiveHit(shownLiveHits[activeHitIdx])
      return
    }
    addExactQuery()
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape" && query.length > 0) {
      e.preventDefault()
      e.stopPropagation()
      setQuery("")
      setLiveHits([])
      setSearchedQuery("")
      return
    }
    if (!showDropdown) return
    const totalOptions = shownLiveHits.length + 1
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActiveHitIdx((i) => (i + 1) % totalOptions)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActiveHitIdx((i) => (i - 1 + totalOptions) % totalOptions)
    }
  }

  const toggleTier = (id: string) => {
    setSelected((prev) => {
      const next = new Map(prev)
      const cur = next.get(id)
      if (cur) {
        next.set(id, { ...cur, tier: cur.tier === "core" ? "watchlist" : "core" })
      }
      return next
    })
  }

  const removeAuthor = (id: string) => {
    setSelected((prev) => {
      const next = new Map(prev)
      next.delete(id)
      return next
    })
  }

  const handleFinishAuthors = () => {
    if (selected.size === 0) return
    onComplete(selectedAsAuthors, resetBooks)
    onOpenChange(false)
  }

  const cornerUrl = `url(${surfacePath("iron-filigree-corner.webp")})`
  const stepOrder: { id: OnboardingStep; num: string; label: string }[] = [
    { id: "profile", num: "1", label: "Profile & Save" },
    { id: "quiz", num: "2", label: "Taste Quiz" },
    { id: "authors", num: "3", label: "Choose Authors" },
  ]

  const nordicLangs = EDITION_LANGUAGES.filter((l) => l.group === "nordic")
  const moreLangs = EDITION_LANGUAGES.filter((l) => l.group === "more")
  const allLang = EDITION_LANGUAGES.find((l) => l.group === "all")

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-70 grid place-items-center bg-black/86 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && allowClose) onOpenChange(false)
      }}
    >
      <div className="relative flex max-h-[92dvh] w-[min(95vw,52rem)] flex-col overflow-hidden rounded-md border border-[#cfa15a]/42 bg-gradient-to-b from-[#171212] to-[#0c0a0b] shadow-2xl">
        <div className="iron-corner iron-corner--tl opacity-45" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--tr opacity-45" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--bl opacity-45" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--br opacity-45" style={{ backgroundImage: cornerUrl }} />

        {/* Hidden file upload fallback for importing an existing profile */}
        <input
          ref={importInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onImportArchive?.(file)
            e.target.value = ""
          }}
        />

        {/* Top Stepper Bar (First-Boot Guided Flow) */}
        {isFirstLaunch && (
          <div className="relative z-10 flex items-center justify-between gap-2 border-b border-[#b69872]/18 bg-[#110d0e]/90 px-6 py-3">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {stepOrder.map((s, idx) => {
                const active = activeStep === s.id
                const past =
                  (activeStep === "quiz" && idx === 0) || (activeStep === "authors" && idx < 2)
                return (
                  <React.Fragment key={s.id}>
                    {idx > 0 && <span className="hidden h-px w-5 bg-[#b69872]/25 sm:inline-block" />}
                    <button
                      type="button"
                      onClick={() => setStep(s.id)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                        active
                          ? "border-[#d8863c]/80 bg-[#2a1a11] text-[#f8ead2]"
                          : past
                            ? "border-[#5d8c68]/55 bg-[#132116] text-[#a9dfb5]"
                            : "border-[#b69872]/20 bg-[#141011] text-[#8d8374] hover:text-[#dfd4c2]"
                      }`}
                    >
                      <span className="flex size-4 items-center justify-center rounded-full bg-black/40 text-[9px] font-bold">
                        {past ? <CheckIcon className="size-2.5" /> : s.num}
                      </span>
                      <span>{s.label}</span>
                    </button>
                  </React.Fragment>
                )
              })}
            </div>

            <div className="flex items-center gap-2">
              {linkedFileName && (
                <span className="hidden items-center gap-1.5 rounded-full border border-[#5d8c68]/55 bg-[#132116] px-2.5 py-0.5 font-mono text-[9.5px] text-[#a9dfb5] sm:inline-flex">
                  <span className="size-1.5 rounded-full bg-[#6ec482]" />
                  {linkedFileName}
                </span>
              )}
              {allowClose && (
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close setup wizard"
                  className="cursor-pointer rounded p-1 text-[#9e9381] hover:bg-white/5 hover:text-[#f3e8d6]"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            STEP 1: CREATE PROFILE, LANGUAGE ACCESSIBILITY & SAVE FILE
            ============================================================ */}
        {activeStep === "profile" && (
          <>
            <div className="relative z-10 border-b border-[#b69872]/20 px-6 pt-6 pb-4">
              <p className="font-mono text-[10px] tracking-[0.22em] text-[#d8863c] uppercase">
                Welcome to EMBERGLASS · Step 1 of 3
              </p>
              <h2 id="onboarding-title" className="font-display mt-1 text-3xl font-semibold text-[#f5ebd8] sm:text-4xl">
                Create Your Profile
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#b2a694]">
                Emberglass automatically backs up your authors, ratings, wax seals, notes, and quiz preferences with
                zero-knowledge encrypted Cloud Sync—no account, no login, and no save files required.
              </p>
            </div>

            <div className="relative z-10 flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
              {/* Profile Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="eg-profile-name"
                  className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#cfa15a] uppercase"
                >
                  <UserIcon className="size-3.5" />
                  <span>Your Reader Name (Optional)</span>
                </label>
                <input
                  id="eg-profile-name"
                  type="text"
                  value={profileName}
                  onChange={(e) => onChangeProfileName?.(e.target.value)}
                  placeholder="e.g. Elena, David, Night Owl..."
                  className="h-11 w-full rounded border border-[#cfa15a]/40 bg-[#0b0a0b] px-3.5 text-sm text-[#f5ebd8] outline-none placeholder:text-[#756c60] focus:border-[#d8863c]"
                />
              </div>

              {/* Compact Accessibility Option: Reading & Edition Language */}
              {onChangePreferredLanguage && (
                <div className="flex flex-col gap-2 rounded-lg border border-[#b69872]/25 bg-[#100d0e]/95 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <label
                      htmlFor="eg-edition-language"
                      className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#cfa15a] uppercase"
                    >
                      <GlobeIcon className="size-3.5" />
                      <span>Reading &amp; Edition Language</span>
                    </label>
                    <p id="eg-edition-language-help" className="mt-0.5 text-[11px] leading-snug text-[#a69b89]">
                      Defaults to English so duplicate translations stay off your shelves. Change anytime in Settings.
                    </p>
                  </div>
                  <select
                    id="eg-edition-language"
                    aria-describedby="eg-edition-language-help"
                    value={preferredLanguage}
                    onChange={(e) => onChangePreferredLanguage(e.target.value as EditionLanguage)}
                    className="h-9 shrink-0 cursor-pointer rounded border border-[#cfa15a]/40 bg-[#0b0a0b] px-2.5 text-xs text-[#f5ebd8] outline-none focus:border-[#d8863c] sm:w-56"
                  >
                    <option value="eng">English (Default)</option>
                    <optgroup label="Nordic Languages">
                      {nordicLangs.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="More Languages">
                      {moreLangs.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label}
                        </option>
                      ))}
                    </optgroup>
                    {allLang && (
                      <optgroup label="Multi-language">
                        <option value={allLang.code}>{allLang.label}</option>
                      </optgroup>
                    )}
                  </select>
                </div>
              )}

              {/* Automatic Encrypted Cloud Sync Card */}
              <div className="rounded-lg border border-[#5d8c68]/45 bg-gradient-to-b from-[#121e15]/90 to-[#110d0e]/95 p-4 shadow-inner">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold tracking-[0.14em] text-[#9be2aa] uppercase">
                      <LockIcon className="size-4 text-[#78c989]" />
                      <span>Automatic Encrypted Cloud Sync</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#beb3a1]">
                      Everything encrypts in your browser with your private Sync Key before syncing—no account or file
                      saving required. Save this key or magic link to open your archive on another device anytime.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#5d8c68]/50 bg-[#132116] px-2.5 py-0.5 font-mono text-[9.5px] text-[#b4e7bf]">
                    <CloudIcon className="size-3" />
                    Active
                  </span>
                </div>

                {cloudSyncKey && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded border border-[#b69872]/28 bg-[#090809] px-3 py-2">
                      <code className="truncate font-mono text-[11px] tracking-wider text-[#f0c784] select-all">
                        {cloudSyncKey}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(cloudSyncKey).then(() => {
                            setCopiedCloud("key")
                            window.setTimeout(() => setCopiedCloud((cur) => (cur === "key" ? null : cur)), 1800)
                          })
                        }}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded bg-[#271b12] px-2 py-0.5 font-mono text-[9.5px] text-[#f0c784] uppercase hover:bg-[#372416]"
                      >
                        {copiedCloud === "key" ? <CheckIcon className="size-3 text-[#78d28e]" /> : <CopyIcon className="size-3" />}
                        {copiedCloud === "key" ? "Copied" : "Copy Key"}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(buildMagicSyncLink(cloudSyncKey)).then(() => {
                          setCopiedCloud("link")
                          window.setTimeout(() => setCopiedCloud((cur) => (cur === "link" ? null : cur)), 1800)
                        })
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/50 bg-[#251a11] px-3 py-2 font-mono text-[10px] font-semibold text-[#f8ead2] uppercase hover:border-[#f0c784] hover:bg-[#322215]"
                    >
                      {copiedCloud === "link" ? <CheckIcon className="size-3.5 text-[#78d28e]" /> : <Link2Icon className="size-3.5" />}
                      {copiedCloud === "link" ? "Link Copied!" : "Copy Magic Link"}
                    </button>
                  </div>
                )}

                {onLinkCloudKey && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault()
                      if (!isValidSyncKey(restoreKeyInput)) {
                        setRestoreKeyError("Paste a valid 24-character Sync Key or Magic Sync Link.")
                        return
                      }
                      setRestoringCloud(true)
                      setRestoreKeyError(null)
                      const ok = await onLinkCloudKey(restoreKeyInput)
                      setRestoringCloud(false)
                      if (ok) {
                        setRestoreKeyInput("")
                        onOpenChange(false)
                      } else {
                        setRestoreKeyError("No profile found for that key (or key mismatch).")
                      }
                    }}
                    className="mt-3 flex flex-col gap-1.5 border-t border-[#5d8c68]/25 pt-3 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#f0c784] uppercase sm:shrink-0">
                      <KeyRoundIcon className="size-3.5 text-[#d8863c]" />
                      <span>Returning?</span>
                    </div>
                    <input
                      type="text"
                      value={restoreKeyInput}
                      onChange={(e) => {
                        setRestoreKeyInput(e.target.value)
                        setRestoreKeyError(null)
                      }}
                      placeholder="Paste existing Sync Key or Magic Link to restore..."
                      className="h-9 min-w-0 flex-1 rounded border border-[#b69872]/30 bg-[#0b0a0b] px-3 font-mono text-[11px] text-[#f5ebd8] outline-none placeholder:text-[#756c60] focus:border-[#d8863c]"
                    />
                    <button
                      type="submit"
                      disabled={restoringCloud || !restoreKeyInput.trim()}
                      className="h-9 shrink-0 cursor-pointer rounded border border-[#d8863c]/75 bg-[#2a1a11] px-3.5 font-mono text-[10px] font-semibold text-[#f8ead2] uppercase hover:bg-[#3a2315] disabled:opacity-50"
                    >
                      {restoringCloud ? "Restoring…" : "Restore Profile"}
                    </button>
                    {passkeySupported && (
                      <button
                        type="button"
                        disabled={passkeySigningIn || restoringCloud}
                        onClick={async () => {
                          setPasskeySigningIn(true)
                          setRestoreKeyError(null)
                          try {
                            const res = await signInWithPasskey()
                            const ok = await onLinkCloudKey(res.syncKey)
                            if (ok) {
                              onOpenChange(false)
                            } else {
                              setRestoreKeyError("Verified passkey, but could not load profile.")
                            }
                          } catch (err) {
                            const msg = err instanceof Error ? err.message : "Passkey sign-in failed."
                            if (!/abort|cancel|NotAllowedError/i.test(msg)) {
                              setRestoreKeyError(
                                msg === "PASSPHRASE_REQUIRED"
                                  ? "This passkey uses a Vault Passphrase — unlock it from the Cloud Sync menu."
                                  : msg
                              )
                            }
                          } finally {
                            setPasskeySigningIn(false)
                          }
                        }}
                        className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded border border-[#5d8c68]/65 bg-[#142619] px-3 font-mono text-[10px] font-semibold text-[#c1f0cb] uppercase hover:border-[#8dc79b] disabled:opacity-50"
                      >
                        {passkeySigningIn ? (
                          <Loader2Icon className="size-3.5 animate-spin" />
                        ) : (
                          <FingerprintIcon className="size-3.5 text-[#78d28e]" />
                        )}
                        <span>Passkey</span>
                      </button>
                    )}
                  </form>
                )}
                {restoreKeyError && <p className="mt-1.5 text-[11px] text-[#e5929a]">{restoreKeyError}</p>}

                {/* Quiet optional offline JSON backup links */}
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#b69872]/18 pt-2.5 text-[11px] text-[#9b907f]">
                  <span className="font-mono text-[9.5px] uppercase text-[#7a7062]">Optional offline file:</span>
                  {supportsDiskMemory && onLinkNewMemoryFile && (
                    <button
                      type="button"
                      onClick={() => onLinkNewMemoryFile()}
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-[#cfc3b0] hover:text-[#f0c784]"
                    >
                      <HardDriveIcon className="size-3" />
                      {linkedFileName ? `Linked (${linkedFileName})` : "Link Disk File"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (supportsDiskMemory && onOpenMemoryFile) {
                        onOpenMemoryFile()
                      } else {
                        importInputRef.current?.click()
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-[#cfc3b0] hover:text-[#f0c784]"
                  >
                    {supportsDiskMemory ? <FolderOpenIcon className="size-3" /> : <UploadIcon className="size-3" />}
                    Import .json
                  </button>
                  {onExportArchive && (
                    <button
                      type="button"
                      onClick={() => onExportArchive()}
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-[#cfc3b0] hover:text-[#f0c784]"
                    >
                      <DownloadIcon className="size-3" />
                      Download .json
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#b69872]/20 px-6 py-4">
              <button
                type="button"
                onClick={() => setStep("quiz")}
                className="cursor-pointer font-mono text-[10.5px] text-[#9b907f] hover:text-[#f3e8d6]"
              >
                {cloudSyncKey ? "Cloud Sync active — ready!" : linkedFileName ? "File linked — ready!" : "Continue to Taste Quiz"}
              </button>

              <button
                type="button"
                onClick={() => setStep("quiz")}
                className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#b83240]/75 bg-gradient-to-b from-[#8c1d28] to-[#5d1119] px-5 py-2.5 font-mono text-[11px] font-semibold tracking-wider text-[#f8eae4] uppercase shadow-lg transition-all hover:from-[#a12230]"
              >
                <span>Next: Quick Taste Quiz</span>
                <ArrowRightIcon className="size-3.5" />
              </button>
            </div>
          </>
        )}

        {/* ============================================================
            STEP 2: QUICK 4-QUESTION TASTE QUIZ
            ============================================================ */}
        {activeStep === "quiz" && (
          <>
            <div className="relative z-10 border-b border-[#b69872]/20 px-6 pt-6 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] tracking-[0.22em] text-[#d8863c] uppercase">
                  Step 2 of 3 · Quick Taste Quiz ({Math.min(quizIndex + 1, ARCHETYPES.length)} of {ARCHETYPES.length})
                </p>
                <div className="flex items-center gap-1.5">
                  {ARCHETYPES.map((m, idx) => {
                    const done = Boolean(quizPicks[m.id])
                    const cur = idx === quizIndex % ARCHETYPES.length
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setQuizIndex(idx)}
                        aria-label={`Question ${idx + 1}`}
                        className={`h-2 cursor-pointer rounded-full transition-all ${
                          cur
                            ? "w-7 bg-[#d8863c]"
                            : done
                              ? "w-4 bg-[#8c1d28]"
                              : "w-3 bg-[#362d2a]"
                        }`}
                      />
                    )
                  })}
                </div>
              </div>
              <h2 id="onboarding-title" className="font-display mt-1 text-3xl font-semibold text-[#f5ebd8]">
                Which Story Sounds More Like You?
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#a99e8c]">
                Pick one side in each quick pair to personalize your recommendations right from the start.
                {quizCompletedCount > 0 ? ` (${quizCompletedCount} of ${ARCHETYPES.length} answered)` : ""}
              </p>
            </div>

            <div className="relative z-10 flex flex-1 flex-col justify-center gap-4 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(["a", "b"] as const).map((sideKey) => {
                  const side = currentDuel[sideKey]
                  const medSrc = subgenreEmblemPath(side.tags[0])
                  const isPicked = quizPicks[currentDuel.id] === sideKey
                  return (
                    <button
                      key={`${currentDuel.id}-${sideKey}`}
                      type="button"
                      data-picked={isPicked ? "true" : undefined}
                      onClick={() => handleQuizChoose(sideKey)}
                      className="eg-letter-envelope group flex min-h-[215px] cursor-pointer flex-col justify-between p-5 pt-11 text-left"
                    >
                      <div aria-hidden="true" className="eg-letter-flap" />

                      <div className="relative z-10 flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {medSrc && (
                            <div className="neuro-socket size-10 shrink-0 overflow-hidden rounded-full border border-[#cfa15a]/35 p-0.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={medSrc} alt="" aria-hidden="true" className="h-full w-full rounded-full object-contain" />
                            </div>
                          )}
                          <div>
                            <span className="font-mono text-[9px] tracking-[0.2em] text-[#cfa15a] uppercase">
                              Option {sideKey.toUpperCase()}
                            </span>
                            <h3 className="font-display mt-0.5 text-xl leading-tight font-semibold text-[#f4ead7] group-hover:text-[#f0c784]">
                              {side.title}
                            </h3>
                          </div>
                        </div>

                        <span
                          className={`flex size-8 shrink-0 items-center justify-center rounded-full border transition-all ${
                            isPicked
                              ? "border-[#e69298] bg-[#8c1d28] text-white"
                              : "border-[#b69872]/30 bg-[#191314] text-[#cfa15a] group-hover:border-[#b83240] group-hover:bg-[#5c141c]"
                          }`}
                        >
                          {isPicked ? <CheckIcon className="size-3.5" /> : <StampIcon className="size-3.5" />}
                        </span>
                      </div>

                      <div className="relative z-10 mt-3 space-y-2.5">
                        <p className="font-display text-[15px] italic text-[#c9bda8]">{side.sub}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {side.tags.map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center gap-1 rounded border border-[#b69872]/22 bg-[#0d0b0c]/85 px-2 py-0.5 font-mono text-[9.5px] text-[#cfc3b0]"
                            >
                              <span
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: getSubgenreStyle(t).hex }}
                              />
                              {taste?.tag_weights?.[t]?.label ?? t.replace(/-/g, " ")}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="relative z-10 mt-4 flex items-center justify-between border-t border-[#b69872]/15 pt-2.5 font-mono text-[9.5px] tracking-[0.12em] uppercase">
                        <span className={isPicked ? "text-[#e9a3a8]" : "text-[#9c7a4c] group-hover:text-[#e8be7d]"}>
                          {isPicked ? "Picked!" : "Choose This Direction"}
                        </span>
                        <ScaleIcon className="size-3 text-[#7f7668]" />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#b69872]/20 px-6 py-4">
              <button
                type="button"
                onClick={() => setStep("profile")}
                className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[10.5px] text-[#9b907f] uppercase hover:text-[#f3e8d6]"
              >
                <ArrowLeftIcon className="size-3.5" />
                Back to Profile
              </button>

              <button
                type="button"
                onClick={() => setStep("authors")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/45 bg-[#201712] px-4 py-2 font-mono text-[10.5px] tracking-wider text-[#f3e8d6] uppercase hover:border-[#d8863c]"
              >
                <span>{quizCompletedCount >= ARCHETYPES.length ? "Next: Choose Authors" : "Skip Quiz → Choose Authors"}</span>
                <ArrowRightIcon className="size-3.5" />
              </button>
            </div>
          </>
        )}

        {/* ============================================================
            STEP 3: BUILD / REFINE FLEXIBLE AUTHOR ROSTER (20+ GOAL MIN)
            ============================================================ */}
        {activeStep === "authors" && (
          <>
            <div className="relative z-10 flex items-start justify-between gap-4 border-b border-[#b69872]/20 px-6 pt-5 pb-4">
              <div>
                <p className="font-mono text-[10px] tracking-[0.22em] text-[#d8863c] uppercase">
                  {isFirstLaunch ? "Step 3 of 3 · Build Your Library" : "EMBERGLASS · Refine Author Roster"}
                </p>
                <h2 id="onboarding-title" className="font-display mt-1 text-3xl font-semibold text-[#f3e8d6]">
                  {isFirstLaunch ? "Build Your Favorite Author Roster" : "Refine & Expand Your Authors"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#a99e8c]">
                  Aim for at least <strong className="text-[#f3e8d6]">{goalMin} authors</strong> to anchor your library—add
                  as many more as you like, and refine anytime. Emberglass tracks their releases and gently suggests new
                  voices without forcing them.
                </p>
              </div>
              {allowClose && !isFirstLaunch && (
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close"
                  className="cursor-pointer rounded p-1.5 text-[#9e9381] hover:bg-white/5 hover:text-[#f3e8d6]"
                >
                  <XIcon className="size-4" />
                </button>
              )}
            </div>

            <div className="relative z-10 flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
              {/* Soft Goal Minimum Progress Bar (No Hard Cap) */}
              <div className="shrink-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-[#c7bba6]">
                    Selected Authors{" "}
                    <span className="text-[#8a7f70]">
                      ({goalReached ? "no limit — add as many as you like" : `goal minimum: ${goalMin}`})
                    </span>
                  </span>
                  <span className={`font-semibold ${goalReached ? "text-[#9be2aa]" : "text-[#e4b672]"}`}>
                    {goalReached ? `✓ ${count} selected (${goalMin}+ goal reached)` : `${count} / ${goalMin} goal`}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1d1818]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      goalReached
                        ? "bg-gradient-to-r from-[#4b7a56] via-[#6ec482] to-[#cfa15a]"
                        : "bg-gradient-to-r from-[#8c1d28] via-[#d8863c] to-[#cfa15a]"
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Live Global Open Library Author Search */}
              <div className="relative shrink-0">
                <form onSubmit={handleSearchSubmit} className="flex gap-2">
                  <div className="relative flex-1">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#9c7a4c]" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        const val = e.target.value
                        setQuery(val)
                        setActiveHitIdx(0)
                        if (val.trim().length < 2) {
                          setLiveHits([])
                          setSearchedQuery("")
                          setSearchError(null)
                          setSearching(false)
                        }
                      }}
                      onKeyDown={handleSearchKeyDown}
                      aria-label="Search Open Library for any author"
                      placeholder="Search any author on Earth (e.g. Robin Hobb, Joe Abercrombie, Tana French)..."
                      className="h-10 w-full rounded border border-[#cfa15a]/38 bg-[#0b0a0b] pr-16 pl-9 text-sm text-[#f3e8d6] outline-none placeholder:text-[#756c60] focus:border-[#d8863c]"
                    />
                    <div className="absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center gap-1.5">
                      {isSearching && <Loader2Icon className="size-3.5 animate-spin text-[#cfa15a]" />}
                      {query.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuery("")
                            setLiveHits([])
                            setSearchedQuery("")
                            searchInputRef.current?.focus()
                          }}
                          aria-label="Clear search"
                          className="cursor-pointer rounded p-0.5 text-[#9b907f] hover:bg-white/10 hover:text-white"
                        >
                          <XIcon className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={addExactQuery}
                    disabled={!trimmedQuery}
                    className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/45 bg-[#201712] px-3.5 font-mono text-[10.5px] tracking-wider text-[#f3e8d6] uppercase hover:border-[#d8863c] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <PlusIcon className="size-3.5" />
                    Add Exact
                  </button>
                </form>

                {/* Instant Confirmation Whisper */}
                {justAdded && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mt-1.5 inline-flex items-center gap-1.5 rounded border border-[#5d8c68]/55 bg-[#122016] px-2.5 py-1 font-mono text-[10.5px] text-[#a9dfb5]"
                  >
                    <CheckIcon className="size-3.5 text-[#6ec482]" />
                    <span>{justAdded}</span>
                  </div>
                )}

                {showDropdown && (
                  <div
                    role="listbox"
                    aria-label="Open Library author matches"
                    className="mt-1.5 max-h-60 overflow-y-auto rounded border border-[#cfa15a]/45 bg-[#0f0c0d] p-1.5 shadow-2xl"
                  >
                    <div className="flex items-center justify-between gap-2 px-2 py-1 font-mono text-[9px] tracking-[0.16em] text-[#cfa15a] uppercase">
                      <span className="inline-flex items-center gap-1.5">
                        <GlobeIcon className="size-3" />
                        <span>Open Library Global Matches</span>
                      </span>
                      <span className="text-[#8a7f70]">Click or press Enter to add</span>
                    </div>

                    {isSearching && shownLiveHits.length === 0 && (
                      <div className="flex items-center gap-2 px-2.5 py-3 text-xs text-[#a69b89]">
                        <Loader2Icon className="size-3.5 animate-spin text-[#cfa15a]" />
                        <span>Searching Open Library for &ldquo;{trimmedQuery}&rdquo;…</span>
                      </div>
                    )}

                    {shownSearchError && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#d8863c]/40 bg-[#23150e] px-2.5 py-2 text-xs text-[#f0d3a5]">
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
                          className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/50 px-2 py-0.5 font-mono text-[10px] text-[#f5ebd8] uppercase hover:bg-[#321f13]"
                        >
                          <RefreshCwIcon className="size-3" />
                          Retry
                        </button>
                      </div>
                    )}

                    {!isSearching && !shownSearchError && shownLiveHits.length === 0 && searchedQuery === trimmedQuery && (
                      <div className="px-2.5 py-2 text-xs text-[#a69b89]">
                        No Open Library author matched &ldquo;{trimmedQuery}&rdquo;.
                      </div>
                    )}

                    {shownLiveHits.length > 0 && (
                      <div className="space-y-1">
                        {shownLiveHits.map((hit, idx) => {
                          const { id } = resolveEntry({
                            name: hit.name,
                            key: hit.key,
                            alternateNames: hit.alternateNames,
                          })
                          const isPicked = selected.has(id)
                          const isHighlighted = idx === activeHitIdx
                          return (
                            <div
                              key={`${hit.key}-${idx}`}
                              role="option"
                              aria-selected={isHighlighted}
                              className={`flex w-full items-center justify-between gap-2 rounded px-2.5 py-2 transition-colors ${
                                isPicked
                                  ? "border border-[#5d8c68]/45 bg-[#122016] text-[#d6f0dc]"
                                  : isHighlighted
                                    ? "bg-[#2a1c13] text-[#f5ebd8] ring-1 ring-[#d8863c]/50"
                                    : "text-[#dfd4c2] hover:bg-[#1c1617]"
                              }`}
                            >
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onMouseEnter={() => setActiveHitIdx(idx)}
                                onClick={() => addLiveHit(hit)}
                                className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 text-left"
                              >
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-semibold text-[#f3e8d6]">{hit.name}</div>
                                  <div className="truncate font-mono text-[10px] text-[#9b907f]">
                                    {hit.topWork ? `Known for: ${hit.topWork}` : "Published author"}
                                    {hit.workCount > 0 ? ` · ${hit.workCount} works` : ""}
                                  </div>
                                </div>
                                {isPicked ? (
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#5d8c68]/55 bg-[#1b3321] px-2 py-0.5 font-mono text-[9.5px] text-[#a9dfb5] uppercase">
                                    <CheckIcon className="size-3" />
                                    Added
                                  </span>
                                ) : (
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#cfa15a]/45 bg-[#201712] px-2 py-0.5 font-mono text-[9.5px] text-[#ebd09c] uppercase">
                                    <PlusIcon className="size-3" />
                                    Add
                                  </span>
                                )}
                              </button>
                              {isPicked && (
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => removeAuthor(id)}
                                  aria-label={`Remove ${hit.name}`}
                                  className="cursor-pointer rounded border border-[#b69872]/25 px-1.5 py-1 font-mono text-[9px] text-[#c7bba6] uppercase hover:border-[#b83240]/60 hover:bg-[#2a1216] hover:text-[#f2dede]"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* Always-available exact fallback row */}
                    <div className="mt-1 border-t border-[#b69872]/18 pt-1">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setActiveHitIdx(shownLiveHits.length)}
                        onClick={addExactQuery}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs transition-colors ${
                          activeHitIdx === shownLiveHits.length
                            ? "bg-[#2a1c13] text-[#f5ebd8]"
                            : "text-[#cfc3b0] hover:bg-[#1c1617]"
                        }`}
                      >
                        <span className="truncate">
                          Add &ldquo;<strong className="text-[#f5ebd8]">{trimmedQuery}</strong>&rdquo; directly to my list
                        </span>
                        <PlusIcon className="size-3.5 shrink-0 text-[#d8863c]" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Selected Authors Tray — ALWAYS visible right beneath search, WITH remove buttons! */}
              {count > 0 && (
                <div className="shrink-0 space-y-1.5 rounded border border-[#cfa15a]/28 bg-[#0d0b0c] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] tracking-wider text-[#9e9381] uppercase">
                    <span>Your List ({count}) — click a name to switch Core / Watchlist</span>
                    {count > 1 && (
                      <button
                        type="button"
                        onClick={() => setSelected(new Map())}
                        className="cursor-pointer text-[#8a7f70] hover:text-[#e9a3a8]"
                      >
                        Clear all
                      </button>
                    )}
                  </div>
                  <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
                    {[...selected.entries()].map(([id, a]) => (
                      <span
                        key={id}
                        className={`inline-flex items-center overflow-hidden rounded border font-mono text-[10px] ${
                          a.tier === "core"
                            ? "border-[#8c1d28]/75 bg-[#2a1216] text-[#f2dede]"
                            : "border-[#b69872]/35 bg-[#171415] text-[#c7bba6]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleTier(id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 px-2 py-0.5 hover:bg-white/5"
                          title="Click to toggle Core / Watchlist"
                        >
                          <span>{a.name}</span>
                          <span className="opacity-65">{a.tier === "core" ? "Core" : "Watch"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAuthor(id)}
                          aria-label={`Remove ${a.name}`}
                          className="cursor-pointer border-l border-white/10 px-1.5 py-0.5 text-[#9e9381] hover:bg-black/30 hover:text-white"
                        >
                          <XIcon className="size-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Gentle Opt-In Expansion Suggestions (once ≥ 3 authors picked) */}
              {expansionSuggestions.length > 0 && (
                <div className="shrink-0 space-y-2 rounded border border-[#cfa15a]/22 bg-[#120e10]/90 p-3">
                  <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] tracking-[0.14em] text-[#cfa15a] uppercase">
                    <span className="inline-flex items-center gap-1.5">
                      <CompassIcon className="size-3.5 text-[#d8863c]" />
                      <span>Expand Your Shelves · Optional Suggestions</span>
                    </span>
                    <span className="text-[#8a7f70]">Always opt-in</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {expansionSuggestions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleStarterAuthor(s.name, s.tags, s.notableWork)}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded border border-[#b69872]/20 bg-[#0d0b0c] px-2.5 py-2 text-left transition-colors hover:border-[#d8863c]/60 hover:bg-[#1a1312]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[#f3e8d6]">{s.name}</div>
                          <div className="truncate font-mono text-[9.5px] text-[#9b907f]">{s.reason}</div>
                        </div>
                        <PlusIcon className="size-3.5 shrink-0 text-[#cfa15a]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick-Pick Starter Suggestions */}
              <div className="shrink-0 space-y-2 pt-1">
                <div className="font-mono text-[9.5px] tracking-[0.16em] text-[#8d8374] uppercase">
                  Or Quick-Pick Starter Authors
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SHELVES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setActiveShelf(s)}
                      className={`cursor-pointer rounded border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                        activeShelf === s
                          ? "border-[#d8863c]/75 bg-[#261912] text-[#f4e6ce]"
                          : "border-[#b69872]/20 bg-[#120f10] text-[#9a8f7e] hover:border-[#b69872]/45 hover:text-[#dfd4c2]"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {STARTER_POOL.filter((a) => a.shelf === activeShelf).map((item) => {
                    const { id } = resolveEntry({ name: item.name })
                    const picked = selected.get(id)
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleStarterAuthor(item.name, item.tags, item.notableWork)}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-3 py-2 text-left transition-colors ${
                          picked
                            ? "border-[#d8863c]/70 bg-[#251a13] text-[#f4ead8]"
                            : "border-[#b69872]/18 bg-[#120f10] text-[#c7bba6] hover:border-[#b69872]/45"
                        }`}
                      >
                        <span className="truncate text-xs font-medium">{item.name}</span>
                        {picked ? (
                          <CheckIcon className="size-3.5 shrink-0 text-[#e4b672]" />
                        ) : (
                          <PlusIcon className="size-3.5 shrink-0 text-[#7d7365]" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs text-[#a99e8c]">
                <input
                  type="checkbox"
                  checked={resetBooks}
                  onChange={(e) => setResetBooks(e.target.checked)}
                  className="rounded border-[#b69872]/40 bg-transparent accent-[#d8863c]"
                />
                {isFirstLaunch
                  ? "Focus my library on these chosen authors (fetches their books & covers live; expansion suggestions stay opt-in)"
                  : "Replace unrated starter books with only my chosen authors (always keeps rated, saved & read books)"}
              </label>

              {/* Gentle Save Reminder if user skipped linking a local file in Step 1 */}
              {isFirstLaunch && !linkedFileName && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded border border-[#cfa15a]/28 bg-[#14100d] px-3 py-2 text-[11px] text-[#c5b7a1]">
                  <span>
                    Haven&apos;t saved a backup file yet? You can link one now or anytime via{" "}
                    <strong className="text-[#f0c784]">Save Profile</strong> in the top bar.
                  </span>
                  {supportsDiskMemory && onLinkNewMemoryFile && (
                    <button
                      type="button"
                      onClick={onLinkNewMemoryFile}
                      className="cursor-pointer rounded border border-[#cfa15a]/50 bg-[#251a12] px-2.5 py-0.5 font-mono text-[9.5px] text-[#f5e6cc] uppercase hover:border-[#d8863c]"
                    >
                      Link Save File
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#b69872]/20 px-6 py-4">
              <div className="flex flex-wrap items-center gap-2.5">
                {isFirstLaunch && (
                  <button
                    type="button"
                    onClick={() => setStep("quiz")}
                    className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-[#9e9381] uppercase hover:text-[#f3e8d6]"
                  >
                    <ArrowLeftIcon className="size-3" />
                    Quiz
                  </button>
                )}

                {onLoadShowcase ? (
                  <button
                    type="button"
                    onClick={() => {
                      onLoadShowcase()
                      onOpenChange(false)
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/45 bg-[#1b1511] px-3.5 py-2 font-mono text-[10.5px] tracking-wider text-[#ebd09c] uppercase transition-colors hover:border-[#d8863c] hover:bg-[#271d14]"
                  >
                    <BookOpenIcon className="size-3.5" />
                    Use Curated 22-Book Library
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="cursor-pointer font-mono text-xs text-[#9e9381] hover:text-[#f3e8d6]"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {count > 0 && count < goalMin && (
                  <span className="hidden font-mono text-[10px] text-[#9b907f] sm:inline">
                    {goalMin - count} more for {goalMin}-author goal (or save now)
                  </span>
                )}
                <button
                  type="button"
                  disabled={count === 0}
                  onClick={handleFinishAuthors}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#b83240]/75 bg-gradient-to-b from-[#8c1d28] to-[#5d1119] px-4 py-2 font-mono text-[10.5px] font-semibold tracking-wider text-[#f8eae4] uppercase transition-colors hover:from-[#a12230] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <SparklesIcon className="size-3.5" />
                  Save {count} Author{count === 1 ? "" : "s"} &amp; Open Library
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
