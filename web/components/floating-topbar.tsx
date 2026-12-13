"use client"

import * as React from "react"
import {
  BookOpenIcon,
  CloudRainIcon,
  EyeIcon,
  FlameIcon,
  FlaskConicalIcon,
  MoonIcon,
  ScaleIcon,
  SearchIcon,
  SparklesIcon,
  UsersIcon,
  WindIcon,
} from "lucide-react"
import type { AtmosphereMode, SanctumChapter, WeatherPreset } from "@/lib/tonal-profile"
import { spritePath } from "@/lib/assets"
import { SpriteAnimation } from "./sprite-animation"

export interface FloatingTopbarProps {
  activeChapter: SanctumChapter
  onSelectChapter: (chapter: SanctumChapter) => void
  atmosphere: AtmosphereMode
  effectiveWeather: WeatherPreset
  onCycleAtmosphere: () => void
  loupeActive: boolean
  onToggleLoupe: () => void
  onOpenSearch: () => void
  savedCount: number
  readingCount: number
}

const NAV_ITEMS: {
  id: SanctumChapter
  label: string
  hint: string
  icon: typeof BookOpenIcon
}[] = [
  { id: "library", label: "Library", hint: "3D Stage & Shelves", icon: BookOpenIcon },
  { id: "crucible", label: "Crucible", hint: "Mix & Discover", icon: FlaskConicalIcon },
  { id: "quiz", label: "Taste Quiz", hint: "Train Picks", icon: ScaleIcon },
  { id: "authors", label: "Authors & Backup", hint: "Roster & Save File", icon: UsersIcon },
]

function weatherLabel(mode: AtmosphereMode, effective: WeatherPreset): { text: string; icon: typeof FlameIcon } {
  if (mode === "still") return { text: "Calm", icon: WindIcon }
  if (mode === "rain") return { text: "Rain", icon: CloudRainIcon }
  if (mode === "embers") return { text: "Embers", icon: FlameIcon }
  if (mode === "moonlight") return { text: "Moonlight", icon: MoonIcon }
  const pretty: Record<WeatherPreset, string> = {
    dragonfire: "Dragonfire",
    rain: "Mist & Rain",
    hearth: "Hearth",
    moonlight: "Moonlight",
    crucible: "Arcane Mist",
  }
  return { text: `Auto · ${pretty[effective]}`, icon: SparklesIcon }
}

export function FloatingTopbar({
  activeChapter,
  onSelectChapter,
  atmosphere,
  effectiveWeather,
  onCycleAtmosphere,
  loupeActive,
  onToggleLoupe,
  onOpenSearch,
  savedCount,
  readingCount,
}: FloatingTopbarProps) {
  const weatherInfo = weatherLabel(atmosphere, effectiveWeather)
  const WeatherIcon = weatherInfo.icon

  return (
    <header className="eg-floating-topbar-wrap">
      <div className="eg-floating-topbar">
        {/* Left: Illuminated Emberglass Crest & Title */}
        <button
          type="button"
          onClick={() => onSelectChapter("library")}
          className="flex shrink-0 cursor-pointer items-center gap-2.5 pr-1 text-left transition-opacity hover:opacity-90"
        >
          <div className="neuro-socket size-8 shrink-0 overflow-hidden rounded-full border border-[#cfa15a]/45">
            <SpriteAnimation
              src={spritePath("emberglass-crest.webp")}
              alt="Emberglass crest"
              frames={8}
              durationMs={3400}
              mode="loop"
              className="h-full w-full"
            />
          </div>
          <div className="hidden sm:block">
            <div className="font-display text-lg leading-none font-semibold tracking-[0.12em] text-[#f5ebd8]">
              EMBERGLASS
            </div>
            {(savedCount > 0 || readingCount > 0) && (
              <div className="mt-0.5 font-mono text-[8.5px] tracking-wider text-[#9f9584]">
                {savedCount > 0 ? `${savedCount} saved` : ""}
                {savedCount > 0 && readingCount > 0 ? " · " : ""}
                {readingCount > 0 ? `${readingCount} reading` : ""}
              </div>
            )}
          </div>
        </button>

        {/* Center: Plain-English Primary Navigation Tabs */}
        <nav aria-label="Main navigation" className="flex items-center gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = activeChapter === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectChapter(item.id)}
                aria-current={active ? "page" : undefined}
                title={`${item.label} — ${item.hint}`}
                className={`group inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 transition-all ${
                  active
                    ? "border-[#d8863c]/80 bg-gradient-to-b from-[#2f1d13] to-[#1b110d] text-[#f9ebd4] shadow-[0_0_18px_rgba(216,134,60,0.28)]"
                    : "border-transparent text-[#b8ae9c] hover:border-[#b69872]/25 hover:bg-white/[0.04] hover:text-[#f5ebd8]"
                }`}
              >
                <Icon
                  className={`size-3.5 ${
                    active ? "text-[#f0c784]" : "text-[#9c8c73] group-hover:text-[#e5c286]"
                  }`}
                />
                <span className="text-xs font-medium whitespace-nowrap">{item.label}</span>
              </button>
            )
          })}
        </nav>

        {/* Right: Clear Quick Tools (Weather · Hover Glass · Search) */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onCycleAtmosphere}
            title="Cycle backdrop weather (Auto shifts with each book & brew)"
            className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-[#b69872]/25 bg-[#120e10]/85 px-2.5 py-1.5 font-mono text-[10px] text-[#cfc3b0] transition-colors hover:border-[#cfa15a]/65 hover:text-[#f6ebd8] lg:inline-flex"
          >
            <WeatherIcon className="size-3.5 text-[#d8863c]" />
            <span>{weatherInfo.text}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLoupe}
            aria-pressed={loupeActive}
            title="Toggle Hover Preview Glass (or hold Shift while hovering any book)"
            className={`hidden cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[10px] transition-colors md:inline-flex ${
              loupeActive
                ? "border-[#d8863c]/80 bg-[#2a1a11] text-[#f6e3be]"
                : "border-[#b69872]/22 bg-[#120e10]/80 text-[#a69b89] hover:border-[#cfa15a]/55 hover:text-[#f5ebd8]"
            }`}
          >
            <EyeIcon className="size-3.5" />
            <span className="hidden xl:inline">Glass</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            title="Search books and actions (Ctrl+K)"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#cfa15a]/38 bg-[#181312]/90 px-3 py-1.5 font-mono text-[10px] text-[#e8d9be] transition-colors hover:border-[#e6b669] hover:bg-[#261b14]"
          >
            <SearchIcon className="size-3.5 text-[#cfa15a]" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="hidden rounded border border-[#b69872]/25 px-1 text-[8.5px] text-[#9c907f] xl:inline">
              ⌘K
            </kbd>
          </button>
        </div>
      </div>
    </header>
  )
}
