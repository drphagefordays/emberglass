"use client"

import * as React from "react"
import {
  BookOpenIcon,
  CloudRainIcon,
  CompassIcon,
  EyeIcon,
  FlameIcon,
  MailIcon,
  MoonIcon,
  ScrollTextIcon,
  SearchIcon,
  SparklesIcon,
} from "lucide-react"
import type { AtmosphereMode, SanctumChapter } from "@/lib/tonal-profile"
import { spritePath } from "@/lib/assets"
import { SpriteAnimation } from "./sprite-animation"

export interface IronBookmarkRailProps {
  activeChapter: SanctumChapter
  onSelectChapter: (chapter: SanctumChapter) => void
  loupeActive: boolean
  onToggleLoupe: () => void
  atmosphere: AtmosphereMode
  onCycleAtmosphere: () => void
  onOpenSearch: () => void
  wyrmStirKey: number
  sealedCount: number
  readingCount: number
}

const CHAPTERS: {
  id: SanctumChapter
  numeral: string
  label: string
  hint: string
  icon: typeof BookOpenIcon
}[] = [
  { id: "alcoves", numeral: "I", label: "Shelves", hint: "Bookshop Cover Gallery", icon: BookOpenIcon },
  { id: "astrolabe", numeral: "II", label: "Astrolabe", hint: "Runic Astrolabe Bond-Map", icon: CompassIcon },
  { id: "correspondence", numeral: "III", label: "Letters", hint: "Wax-Sealed Duels & Unopened Parcel", icon: MailIcon },
  { id: "ledger", numeral: "IV", label: "Ledger", hint: "Queue, Honors, Authors & Ex Libris", icon: ScrollTextIcon },
]

const ATMO_META: Record<AtmosphereMode, { label: string; icon: typeof CloudRainIcon }> = {
  rain: { label: "Wet-Season Rain", icon: CloudRainIcon },
  embers: { label: "Hearth Embers", icon: FlameIcon },
  moonlight: { label: "Moonlight", icon: MoonIcon },
  still: { label: "Still Night", icon: SparklesIcon },
}

export function IronBookmarkRail({
  activeChapter,
  onSelectChapter,
  loupeActive,
  onToggleLoupe,
  atmosphere,
  onCycleAtmosphere,
  onOpenSearch,
  wyrmStirKey,
  sealedCount,
  readingCount,
}: IronBookmarkRailProps) {
  const [settledKey, setSettledKey] = React.useState(0)
  const wyrmStirring = wyrmStirKey > 0 && settledKey !== wyrmStirKey

  React.useEffect(() => {
    if (wyrmStirKey <= 0) return
    const timer = window.setTimeout(() => setSettledKey(wyrmStirKey), 2100)
    return () => window.clearTimeout(timer)
  }, [wyrmStirKey])

  const AtmoIcon = ATMO_META[atmosphere].icon
  const ledgerBadge = sealedCount + readingCount

  return (
    <aside aria-label="Archive Navigation Rail" className="eg-iron-rail">
      {/* Top: Emberglass Dragon Astrolabe Crest */}
      <button
        type="button"
        onClick={() => onSelectChapter("alcoves")}
        title="EMBERGLASS · Return to Bookshop Shelves"
        className="neuro-socket group relative flex size-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[#c49e6c]/35 transition-transform hover:scale-105"
      >
        <SpriteAnimation
          src={spritePath("emberglass-crest.webp")}
          alt="EMBERGLASS coiled dragon astrolabe crest"
          frames={8}
          durationMs={2600}
          mode="loop"
          className="h-full w-full"
        />
      </button>

      {/* Center: 4 Wrought-Iron Chapter Bookmarks */}
      <nav aria-label="Archive Chapters" className="flex flex-row items-center gap-1.5 md:flex-col md:gap-2">
        {CHAPTERS.map((ch) => {
          const Icon = ch.icon
          const active = activeChapter === ch.id
          return (
            <button
              key={ch.id}
              type="button"
              data-active={active ? "true" : undefined}
              aria-current={active ? "page" : undefined}
              title={`${ch.numeral} · ${ch.hint}`}
              onClick={() => onSelectChapter(ch.id)}
              className="eg-rail-bookmark cursor-pointer"
            >
              <span className="font-display text-[10px] leading-none tracking-[0.14em] text-[#cfa15a]/85">
                {ch.numeral}
              </span>
              <Icon className="size-4" />
              <span className="font-mono text-[8.5px] tracking-[0.08em] uppercase">{ch.label}</span>
              {ch.id === "ledger" && ledgerBadge > 0 && (
                <span
                  aria-label={`${ledgerBadge} active volumes`}
                  className="absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#8c1d28] px-1 font-mono text-[8px] font-semibold text-[#f3e6d0]"
                >
                  {ledgerBadge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Lower Utilities + Brooding Library Wyrm Alcove */}
      <div className="flex flex-row items-center gap-1.5 md:flex-col md:gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          title="Quick Index (Ctrl+K)"
          aria-label="Open Quick Index"
          className="flex size-9 cursor-pointer items-center justify-center rounded border border-[#c49e6c]/20 bg-[#110f10] text-[#a79c8a] transition-colors hover:border-[#cfa15a]/50 hover:text-[#ece3d2]"
        >
          <SearchIcon className="size-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleLoupe}
          aria-pressed={loupeActive}
          title={loupeActive ? "Scrying Glass Active (or hold Shift)" : "Toggle Scrying Glass (or hold Shift)"}
          aria-label="Toggle Smoked-Brass Scrying Loupe"
          className={`flex size-9 cursor-pointer items-center justify-center rounded border transition-colors ${
            loupeActive
              ? "border-[#d8863c]/75 bg-[#281910] text-[#f0c784] shadow-[0_0_12px_rgba(216,134,60,0.35)]"
              : "border-[#c49e6c]/20 bg-[#110f10] text-[#a79c8a] hover:border-[#cfa15a]/50 hover:text-[#ece3d2]"
          }`}
        >
          <EyeIcon className="size-3.5" />
        </button>

        <button
          type="button"
          onClick={onCycleAtmosphere}
          title={`Atmosphere: ${ATMO_META[atmosphere].label} (click to cycle)`}
          aria-label={`Cycle Atmosphere (${ATMO_META[atmosphere].label})`}
          className="flex size-9 cursor-pointer items-center justify-center rounded border border-[#c49e6c]/20 bg-[#110f10] text-[#a79c8a] transition-colors hover:border-[#cfa15a]/50 hover:text-[#ece3d2]"
        >
          <AtmoIcon className="size-3.5" />
        </button>

        {/* Brooding Library Wyrm resting quietly in shadowed alcove */}
        <div
          data-stirring={wyrmStirring ? "true" : undefined}
          title={
            wyrmStirring
              ? "Embers stir for your newly sealed volume"
              : "Library Wyrm — stirs when you stamp a Crimson Wax Seal"
          }
          className="eg-wyrm-alcove hidden md:block"
        >
          <SpriteAnimation
            src={spritePath("hearth-wyrm.webp")}
            alt="Brooding ink-and-bronze library wyrm resting atop leather tomes"
            frames={8}
            durationMs={wyrmStirring ? 1050 : 2800}
            mode={wyrmStirring ? "loop" : "static"}
            frameIndex={0}
            className="h-full w-full"
          />
        </div>
      </div>
    </aside>
  )
}
