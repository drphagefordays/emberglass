"use client"

import * as React from "react"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CheckIcon,
  DownloadIcon,
  FolderOpenIcon,
  GlobeIcon,
  HardDriveIcon,
  Loader2Icon,
  PlusIcon,
  ScaleIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  StampIcon,
  UploadIcon,
  UserIcon,
  XIcon,
} from "lucide-react"
import type { Author, AuthorTier, PairSide, TasteData } from "@/lib/types"
import { ARCHETYPES, type ArchetypeMatchup } from "@/lib/model"
import { slugify } from "@/lib/scoring"
import { getSubgenreStyle } from "@/lib/subgenres"
import { subgenreEmblemPath, surfacePath } from "@/lib/assets"
import { type LiveAuthorHit, mapSubjectsToTags, searchAuthorsLive } from "@/lib/live-catalog"

interface StarterAuthor {
  name: string
  tags: string[]
  shelf: string
}

const STARTER_POOL: StarterAuthor[] = [
  // Dark Romantasy & Courtly Intrigue
  { name: "Mary E. Pearson", tags: ["dark-romantasy", "gaslamp-manners", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Rachel Gillig", tags: ["dark-romantasy", "elemental-spellcraft", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Rebecca Ross", tags: ["dark-romantasy", "bibliomystery", "elemental-spellcraft"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Leigh Bardugo", tags: ["dark-romantasy", "historical-mystery", "elemental-spellcraft"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Holly Black", tags: ["dark-romantasy", "whimsical-folklore", "gaslamp-manners"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Carissa Broadbent", tags: ["dark-romantasy", "elemental-spellcraft", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Rebecca Yarros", tags: ["dark-romantasy", "dragons-mythic-beasts", "elemental-spellcraft"], shelf: "Dark Romantasy & Intrigue" },
  { name: "Kerri Maniscalco", tags: ["dark-romantasy", "historical-mystery", "atmospheric-noir"], shelf: "Dark Romantasy & Intrigue" },

  // Dragons & High Magic
  { name: "Robert Jackson Bennett", tags: ["arcane-mystery", "elemental-spellcraft", "dragons-mythic-beasts"], shelf: "Dragons & High Magic" },
  { name: "Naomi Novik", tags: ["dragons-mythic-beasts", "elemental-spellcraft", "whimsical-folklore"], shelf: "Dragons & High Magic" },
  { name: "Marie Brennan", tags: ["dragons-mythic-beasts", "gaslamp-manners", "historical-mystery"], shelf: "Dragons & High Magic" },
  { name: "V. E. Schwab", tags: ["elemental-spellcraft", "gaslamp-manners", "atmospheric-noir"], shelf: "Dragons & High Magic" },
  { name: "Robin Hobb", tags: ["dragons-mythic-beasts", "elemental-spellcraft", "atmospheric-noir"], shelf: "Dragons & High Magic" },
  { name: "George R. R. Martin", tags: ["dragons-mythic-beasts", "atmospheric-noir"], shelf: "Dragons & High Magic" },
  { name: "Samantha Shannon", tags: ["dragons-mythic-beasts", "elemental-spellcraft"], shelf: "Dragons & High Magic" },
  { name: "Brandon Sanderson", tags: ["elemental-spellcraft", "dragons-mythic-beasts"], shelf: "Dragons & High Magic" },

  // Arcane, Folklore & Hearth
  { name: "Travis Baldree", tags: ["cozy-tavern-hearth", "dragons-mythic-beasts"], shelf: "Arcane, Folklore & Hearth" },
  { name: "T. Kingfisher", tags: ["whimsical-folklore", "cozy-tavern-hearth", "atmospheric-noir"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Katherine Addison", tags: ["arcane-mystery", "gaslamp-manners", "cozy-tavern-hearth"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Heather Fawcett", tags: ["whimsical-folklore", "historical-mystery", "cozy-tavern-hearth"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Susanna Clarke", tags: ["gaslamp-manners", "whimsical-folklore", "bibliomystery"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Freya Marske", tags: ["gaslamp-manners", "arcane-mystery", "elemental-spellcraft"], shelf: "Arcane, Folklore & Hearth" },
  { name: "Sarah Beth Durst", tags: ["cozy-tavern-hearth", "elemental-spellcraft", "whimsical-folklore"], shelf: "Arcane, Folklore & Hearth" },
  { name: "R. F. Kuang", tags: ["elemental-spellcraft", "historical-mystery", "bibliomystery"], shelf: "Arcane, Folklore & Hearth" },

  // Mysteries, Forensics & Whodunits
  { name: "Agatha Christie", tags: ["locked-room-puzzle", "cozy-whodunit", "historical-mystery"], shelf: "Mysteries & Whodunits" },
  { name: "Arthur Conan Doyle", tags: ["locked-room-puzzle", "historical-mystery", "atmospheric-noir"], shelf: "Mysteries & Whodunits" },
  { name: "Edgar Allan Poe", tags: ["atmospheric-noir", "locked-room-puzzle"], shelf: "Mysteries & Whodunits" },
  { name: "Richard Osman", tags: ["cozy-whodunit", "locked-room-puzzle"], shelf: "Mysteries & Whodunits" },
  { name: "Benjamin Stevenson", tags: ["locked-room-puzzle", "cozy-whodunit", "bibliomystery"], shelf: "Mysteries & Whodunits" },
  { name: "Janice Hallett", tags: ["bibliomystery", "locked-room-puzzle", "cozy-whodunit"], shelf: "Mysteries & Whodunits" },
  { name: "Anthony Horowitz", tags: ["bibliomystery", "locked-room-puzzle", "historical-mystery"], shelf: "Mysteries & Whodunits" },
  { name: "Stuart Turton", tags: ["locked-room-puzzle", "atmospheric-noir", "arcane-mystery"], shelf: "Mysteries & Whodunits" },
]

const SHELVES = [
  "Dark Romantasy & Intrigue",
  "Dragons & High Magic",
  "Arcane, Folklore & Hearth",
  "Mysteries & Whodunits",
]

type OnboardingStep = "profile" | "quiz" | "authors"

export interface AuthorOnboardingProps {
  open: boolean
  isFirstLaunch?: boolean
  canClose?: boolean
  knownTagKeys?: string[]
  taste?: TasteData
  profileName?: string
  linkedFileName?: string | null
  supportsDiskMemory?: boolean
  onChangeProfileName?: (name: string) => void
  onLinkNewMemoryFile?: () => void
  onOpenMemoryFile?: () => void
  onImportArchive?: (file: File) => void
  onExportArchive?: () => void
  onRecordMatchup?: (pair: { a: PairSide; b: PairSide; winner: "a" | "b" }) => void
  onOpenChange: (open: boolean) => void
  onComplete: (picked: Author[], resetBooks: boolean) => void
  onLoadShowcase?: () => void
}

export function AuthorOnboarding({
  open,
  isFirstLaunch = false,
  canClose,
  knownTagKeys = [],
  taste,
  profileName = "",
  linkedFileName = null,
  supportsDiskMemory = false,
  onChangeProfileName,
  onLinkNewMemoryFile,
  onOpenMemoryFile,
  onImportArchive,
  onExportArchive,
  onRecordMatchup,
  onOpenChange,
  onComplete,
  onLoadShowcase,
}: AuthorOnboardingProps) {
  // On first launch: Step 1 (Profile & Save) -> Step 2 (Taste Quiz) -> Step 3 (Authors).
  // When reopened later from Settings/Search: jump straight to Step 3 (Authors).
  const [step, setStep] = React.useState<OnboardingStep>(isFirstLaunch ? "profile" : "authors")
  const [quizIndex, setQuizIndex] = React.useState(0)
  const [quizPicks, setQuizPicks] = React.useState<Record<string, "a" | "b">>({})
  const [selected, setSelected] = React.useState<Map<string, { name: string; tags: string[]; tier: AuthorTier }>>(
    () => new Map()
  )
  const [query, setQuery] = React.useState("")
  const [liveHits, setLiveHits] = React.useState<LiveAuthorHit[]>([])
  const [searching, setSearching] = React.useState(false)
  const [activeShelf, setActiveShelf] = React.useState<string>(SHELVES[0])
  const [resetBooks, setResetBooks] = React.useState(true)
  const importInputRef = React.useRef<HTMLInputElement>(null)

  const activeStep: OnboardingStep = isFirstLaunch ? step : "authors"
  const allowClose = canClose ?? !isFirstLaunch

  // Live debounced Open Library search across millions of authors worldwide
  const trimmedQuery = query.trim()
  React.useEffect(() => {
    if (!open || activeStep !== "authors" || trimmedQuery.length < 2) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      searchAuthorsLive(trimmedQuery, controller.signal)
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
  }, [trimmedQuery, open, activeStep])

  const shownLiveHits = activeStep === "authors" && trimmedQuery.length >= 2 ? liveHits : []
  const showSpinner = activeStep === "authors" && trimmedQuery.length >= 2 && searching

  if (!open) return null

  const count = selected.size
  const limit = 20
  const currentDuel: ArchetypeMatchup = ARCHETYPES[quizIndex % ARCHETYPES.length]
  const quizCompletedCount = Object.keys(quizPicks).length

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

  const addAuthorEntry = (name: string, tags: string[]) => {
    const clean = name.trim()
    if (!clean) return
    const id = slugify(clean)
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(id)) {
        next.delete(id)
      } else if (next.size < limit) {
        next.set(id, { name: clean, tags, tier: "core" })
      }
      return next
    })
  }

  const pickLiveHit = (hit: LiveAuthorHit) => {
    const id = slugify(hit.name)
    if (selected.has(id)) {
      addAuthorEntry(hit.name, [])
      return
    }
    if (selected.size >= limit) return
    const mapped = mapSubjectsToTags(hit.subjects, knownTagKeys)
    setSelected((prev) => {
      const next = new Map(prev)
      next.set(id, { name: hit.name, tags: mapped, tier: "core" })
      return next
    })
    setQuery("")
    setLiveHits([])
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

  const addCustom = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = query.trim()
    if (!clean || selected.size >= limit) return
    const id = slugify(clean)
    setSelected((prev) => {
      if (prev.has(id)) return prev
      const next = new Map(prev)
      next.set(id, { name: clean, tags: [], tier: "core" })
      return next
    })
    setQuery("")
    setLiveHits([])
  }

  const handleFinishAuthors = () => {
    if (selected.size === 0) return
    const authors: Author[] = [...selected.entries()].map(([id, a]) => ({
      id,
      name: a.name,
      tier: a.tier,
      affinity: a.tier === "core" ? 5 : 4,
      tags: a.tags,
      notable_works: [],
      similar_to: [],
    }))
    onComplete(authors, resetBooks)
    onOpenChange(false)
  }

  const cornerUrl = `url(${surfacePath("iron-filigree-corner.webp")})`
  const stepOrder: { id: OnboardingStep; num: string; label: string }[] = [
    { id: "profile", num: "1", label: "Profile & Save" },
    { id: "quiz", num: "2", label: "Taste Quiz" },
    { id: "authors", num: "3", label: "Choose Authors" },
  ]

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
      <div className="relative flex max-h-[92dvh] w-[min(95vw,50rem)] flex-col overflow-hidden rounded-md border border-[#cfa15a]/42 bg-gradient-to-b from-[#171212] to-[#0c0a0b] shadow-2xl">
        <div className="iron-corner iron-corner--tl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--tr" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--bl" style={{ backgroundImage: cornerUrl }} />
        <div className="iron-corner iron-corner--br" style={{ backgroundImage: cornerUrl }} />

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
            STEP 1: CREATE PROFILE & SAVE LOCAL MEMORY FILE
            ============================================================ */}
        {activeStep === "profile" && (
          <>
            <div className="relative z-10 border-b border-[#b69872]/20 px-6 pt-6 pb-4">
              <p className="font-mono text-[10px] tracking-[0.22em] text-[#d8863c] uppercase">
                Welcome to EMBERGLASS · Step 1 of 3
              </p>
              <h2 id="onboarding-title" className="font-display mt-1 text-3xl font-semibold text-[#f5ebd8] sm:text-4xl">
                Create Your Profile &amp; Save File
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#b2a694]">
                Emberglass runs 100% privately on your device—no account or cloud login. Name your profile and link a
                save file so your authors, ratings, notes, and quiz preferences stay backed up across browser clears
                and app updates.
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

              {/* Save / Backup Options Card */}
              <div className="rounded-lg border border-[#cfa15a]/32 bg-[#120e10]/95 p-4 shadow-inner">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold tracking-[0.14em] text-[#f0c784] uppercase">
                      <ShieldCheckIcon className="size-4 text-[#d8863c]" />
                      <span>Save Your Profile Locally</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#a69b89]">
                      {supportsDiskMemory
                        ? "Link a single .json file anywhere on your computer (or iCloud / Dropbox / OneDrive). Every change auto-saves straight to that file."
                        : "Your browser saves automatically in local storage. You can download a portable .json backup file at any time."}
                    </p>
                  </div>
                </div>

                {linkedFileName ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#5d8c68]/60 bg-[#122016] px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-7 items-center justify-center rounded-full bg-[#24442b] text-[#9be2aa]">
                        <CheckIcon className="size-4" />
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-[#e6f7ea]">
                          Auto-Save Linked: <span className="font-mono text-[#a9dfb5]">{linkedFileName}</span>
                        </div>
                        <div className="text-[11px] text-[#8db596]">
                          Your Taste Quiz picks, authors, ratings, and notes will save to this file automatically.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLinkNewMemoryFile?.()}
                      className="cursor-pointer rounded border border-[#5d8c68]/50 px-2.5 py-1 font-mono text-[10px] text-[#b8e6c2] uppercase hover:bg-[#1c3322]"
                    >
                      Change File
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {supportsDiskMemory ? (
                      <button
                        type="button"
                        onClick={() => onLinkNewMemoryFile?.()}
                        className="flex cursor-pointer items-center gap-3 rounded-md border border-[#d8863c]/75 bg-gradient-to-b from-[#2e1c12] to-[#1b110c] p-3.5 text-left transition-all hover:border-[#f0c784] hover:shadow-[0_0_24px_rgba(216,134,60,0.28)]"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#cfa15a]/50 bg-[#140d0a] text-[#f0c784]">
                          <HardDriveIcon className="size-4" />
                        </span>
                        <div>
                          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-[#f8ead2] uppercase">
                            Create Auto-Save File
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#c7b69f]">
                            Recommended · Auto-saves to disk
                          </div>
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onExportArchive?.()}
                        className="flex cursor-pointer items-center gap-3 rounded-md border border-[#d8863c]/75 bg-gradient-to-b from-[#2e1c12] to-[#1b110c] p-3.5 text-left transition-all hover:border-[#f0c784]"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#cfa15a]/50 bg-[#140d0a] text-[#f0c784]">
                          <DownloadIcon className="size-4" />
                        </span>
                        <div>
                          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-[#f8ead2] uppercase">
                            Download Backup File
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#c7b69f]">
                            Save a portable .json copy
                          </div>
                        </div>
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
                      className="flex cursor-pointer items-center gap-3 rounded-md border border-[#b69872]/30 bg-[#151112] p-3.5 text-left transition-colors hover:border-[#cfa15a]/65 hover:bg-[#1e1718]"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#b69872]/35 bg-[#0e0b0c] text-[#cfa15a]">
                        {supportsDiskMemory ? (
                          <FolderOpenIcon className="size-4" />
                        ) : (
                          <UploadIcon className="size-4" />
                        )}
                      </span>
                      <div>
                        <div className="font-mono text-[10.5px] font-semibold tracking-wider text-[#ece3d2] uppercase">
                          Load Existing Profile
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#9c9282]">
                          Restore a saved .json file &amp; jump in
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#b69872]/20 px-6 py-4">
              <button
                type="button"
                onClick={() => setStep("quiz")}
                className="cursor-pointer font-mono text-[10.5px] text-[#9b907f] hover:text-[#f3e8d6]"
              >
                {linkedFileName ? "File linked — ready!" : "Skip file for now (use browser storage)"}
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
                        className={`h-2 rounded-full transition-all ${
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
            STEP 3: PICK STARTING AUTHORS OR LOAD CURATED SHOWCASE
            ============================================================ */}
        {activeStep === "authors" && (
          <>
            <div className="relative z-10 flex items-start justify-between gap-4 border-b border-[#b69872]/20 px-6 pt-6 pb-4">
              <div>
                <p className="font-mono text-[10px] tracking-[0.22em] text-[#d8863c] uppercase">
                  {isFirstLaunch ? "Step 3 of 3 · Build Your Library" : "EMBERGLASS · Manage Starting Authors"}
                </p>
                <h2 id="onboarding-title" className="font-display mt-1 text-3xl font-semibold text-[#f3e8d6]">
                  Choose Up to 20 Favorite Authors
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#a99e8c]">
                  Search any author worldwide—or quick-pick from starter favorites below. Emberglass automatically
                  fetches their covers, synopses, and upcoming releases live.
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
              {/* Progress bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#c7bba6]">Selected Authors</span>
                  <span className="font-semibold text-[#e4b672]">
                    {count} / {limit}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1d1818]">
                  <div
                    className="h-full bg-gradient-to-r from-[#8c1d28] via-[#d8863c] to-[#cfa15a] transition-all duration-300"
                    style={{ width: `${(count / limit) * 100}%` }}
                  />
                </div>
              </div>

              {/* Live Global Author Search */}
              <div className="relative">
                <form onSubmit={addCustom} className="flex gap-2">
                  <div className="relative flex-1">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#9c7a4c]" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search any author on Earth (e.g. Robin Hobb, Joe Abercrombie, Tana French)..."
                      className="h-10 w-full rounded border border-[#cfa15a]/38 bg-[#0b0a0b] pr-9 pl-9 text-sm text-[#f3e8d6] outline-none placeholder:text-[#756c60] focus:border-[#d8863c]"
                    />
                    {showSpinner && (
                      <Loader2Icon className="absolute top-1/2 right-3 size-3.5 -translate-y-1/2 animate-spin text-[#cfa15a]" />
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={!query.trim() || count >= limit}
                    className="inline-flex h-10 cursor-pointer items-center gap-1 rounded border border-[#cfa15a]/45 bg-[#201712] px-3.5 font-mono text-[10.5px] tracking-wider text-[#f3e8d6] uppercase hover:border-[#d8863c] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <PlusIcon className="size-3.5" />
                    Add Exact
                  </button>
                </form>

                {shownLiveHits.length > 0 && (
                  <div className="mt-1.5 max-h-56 overflow-y-auto rounded border border-[#cfa15a]/38 bg-[#0f0c0d] p-1.5 shadow-2xl">
                    <div className="flex items-center gap-1.5 px-2 py-1 font-mono text-[9px] tracking-[0.16em] text-[#cfa15a] uppercase">
                      <GlobeIcon className="size-3" />
                      <span>Open Library Global Matches</span>
                    </div>
                    <div className="space-y-1">
                      {shownLiveHits.map((hit) => {
                        const id = slugify(hit.name)
                        const isPicked = selected.has(id)
                        return (
                          <button
                            key={hit.key}
                            type="button"
                            disabled={!isPicked && count >= limit}
                            onClick={() => pickLiveHit(hit)}
                            className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded px-2.5 py-2 text-left transition-colors ${
                              isPicked
                                ? "bg-[#281b13] text-[#f5ebd8]"
                                : "text-[#dfd4c2] hover:bg-[#1c1617] disabled:opacity-40"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-[#f3e8d6]">{hit.name}</div>
                              <div className="truncate font-mono text-[10px] text-[#9b907f]">
                                {hit.topWork ? `Known for: ${hit.topWork}` : "Published author"}
                                {hit.workCount > 0 ? ` · ${hit.workCount} works` : ""}
                              </div>
                            </div>
                            {isPicked ? (
                              <CheckIcon className="size-4 shrink-0 text-[#e4b672]" />
                            ) : (
                              <PlusIcon className="size-4 shrink-0 text-[#cfa15a]" />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Quick-Pick Starter Suggestions */}
              <div className="space-y-2 pt-1">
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
                    const id = slugify(item.name)
                    const picked = selected.get(id)
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => addAuthorEntry(item.name, item.tags)}
                        disabled={!picked && count >= limit}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-3 py-2 text-left transition-colors ${
                          picked
                            ? "border-[#d8863c]/70 bg-[#251a13] text-[#f4ead8]"
                            : "border-[#b69872]/18 bg-[#120f10] text-[#c7bba6] hover:border-[#b69872]/45 disabled:opacity-40"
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

              {count > 0 && (
                <div className="space-y-1.5 rounded border border-[#b69872]/22 bg-[#0d0b0c] p-3">
                  <div className="font-mono text-[9.5px] tracking-wider text-[#9e9381] uppercase">
                    Selected ({count}) — click a name to switch Core / Watchlist
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[...selected.entries()].map(([id, a]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleTier(id)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] ${
                          a.tier === "core"
                            ? "border-[#8c1d28]/75 bg-[#2a1216] text-[#f2dede]"
                            : "border-[#b69872]/30 bg-[#171415] text-[#c7bba6]"
                        }`}
                      >
                        <span>{a.name}</span>
                        <span className="opacity-65">{a.tier === "core" ? "Core" : "Watch"}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#a99e8c]">
                <input
                  type="checkbox"
                  checked={resetBooks}
                  onChange={(e) => setResetBooks(e.target.checked)}
                  className="rounded border-[#b69872]/40 bg-transparent accent-[#d8863c]"
                />
                Build my library purely from these chosen authors (fetches their real books &amp; covers live)
              </label>

              {/* Gentle Save Reminder if user skipped linking a local file in Step 1 */}
              {isFirstLaunch && !linkedFileName && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#cfa15a]/28 bg-[#14100d] px-3 py-2 text-[11px] text-[#c5b7a1]">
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
          </>
        )}
      </div>
    </div>
  )
}
