"use client"

import * as React from "react"
import {
  BookOpenIcon,
  CheckIcon,
  CloudRainIcon,
  DownloadIcon,
  EyeIcon,
  FlameIcon,
  FlaskConicalIcon,
  FolderOpenIcon,
  HardDriveIcon,
  Link2OffIcon,
  MoonIcon,
  RefreshCwIcon,
  ScaleIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UploadIcon,
  UserIcon,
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
  profileName: string
  onChangeProfileName: (name: string) => void
  linkedFileName: string | null
  linkedFileNeedsReconnect: boolean
  supportsDiskMemory: boolean
  onLinkNewMemoryFile: () => void
  onOpenMemoryFile: () => void
  onReconnectMemoryFile: () => void
  onUnlinkMemoryFile: () => void
  onExportArchive: () => void
  onImportArchive: (file: File) => void
  onOpenWelcomeWizard: () => void
}

const NAV_ITEMS: {
  id: SanctumChapter
  label: string
  shortLabel: string
  hint: string
  icon: typeof BookOpenIcon
}[] = [
  { id: "library", label: "Library", shortLabel: "Library", hint: "3D Stage & Shelves", icon: BookOpenIcon },
  { id: "crucible", label: "Crucible", shortLabel: "Crucible", hint: "Mix & Discover", icon: FlaskConicalIcon },
  { id: "quiz", label: "Taste Quiz", shortLabel: "Quiz", hint: "Train Picks", icon: ScaleIcon },
  { id: "authors", label: "Authors & Backup", shortLabel: "Authors", hint: "Roster & Save File", icon: UsersIcon },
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
  profileName,
  onChangeProfileName,
  linkedFileName,
  linkedFileNeedsReconnect,
  supportsDiskMemory,
  onLinkNewMemoryFile,
  onOpenMemoryFile,
  onReconnectMemoryFile,
  onUnlinkMemoryFile,
  onExportArchive,
  onImportArchive,
  onOpenWelcomeWizard,
}: FloatingTopbarProps) {
  const [profileMenuOpen, setProfileMenuOpen] = React.useState(false)
  const popoverWrapRef = React.useRef<HTMLDivElement>(null)
  const importInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!profileMenuOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (popoverWrapRef.current && !popoverWrapRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileMenuOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [profileMenuOpen])

  const weatherInfo = weatherLabel(atmosphere, effectiveWeather)
  const WeatherIcon = weatherInfo.icon
  const cleanName = profileName.trim()

  const sublineParts: string[] = []
  if (cleanName) sublineParts.push(`${cleanName}'s Library`)
  if (savedCount > 0) sublineParts.push(`${savedCount} saved`)
  if (readingCount > 0) sublineParts.push(`${readingCount} reading`)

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
            {sublineParts.length > 0 && (
              <div className="mt-0.5 max-w-[170px] truncate font-mono text-[8.5px] tracking-wider text-[#9f9584]">
                {sublineParts.join(" · ")}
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
                <span className="text-xs font-medium whitespace-nowrap sm:hidden">{item.shortLabel}</span>
                <span className="hidden text-xs font-medium whitespace-nowrap sm:inline">{item.label}</span>
              </button>
            )
          })}
        </nav>

        {/* Right: Quick Tools (Weather · Save Profile Nudge · Hover Glass · Search) */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onCycleAtmosphere}
            title={`Weather: ${weatherInfo.text} — click to cycle (Auto shifts with each book & brew)`}
            aria-label={`Backdrop weather: ${weatherInfo.text}. Click to cycle.`}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#b69872]/25 bg-[#120e10]/85 px-2 py-1.5 font-mono text-[10px] text-[#cfc3b0] transition-colors hover:border-[#cfa15a]/65 hover:text-[#f6ebd8] xl:px-2.5"
          >
            <WeatherIcon className="size-3.5 text-[#d8863c]" />
            <span className="hidden xl:inline">{weatherInfo.text}</span>
          </button>

          {/* Persistent Profile & Save Backup Nudge + Quick Popover */}
          <div ref={popoverWrapRef} className="relative">
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) {
                  onImportArchive(file)
                  setProfileMenuOpen(false)
                }
                e.target.value = ""
              }}
            />

            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-expanded={profileMenuOpen}
              title={
                linkedFileName && !linkedFileNeedsReconnect
                  ? `Auto-saving to ${linkedFileName} — click to manage profile & backup`
                  : linkedFileName && linkedFileNeedsReconnect
                    ? `Click to reconnect auto-save file (${linkedFileName})`
                    : "Save a local backup or link an auto-save profile file"
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[10px] transition-all ${
                linkedFileName && !linkedFileNeedsReconnect
                  ? "border-[#5d8c68]/55 bg-[#122016]/90 text-[#b4e7bf] hover:border-[#78b887]"
                  : linkedFileName && linkedFileNeedsReconnect
                    ? "border-[#d8863c]/80 bg-[#2d1b10]/95 text-[#f9ddb0] hover:border-[#f0c784]"
                    : "border-[#d8863c]/55 bg-[#241610]/92 text-[#f4d8ac] hover:border-[#f0c784] hover:bg-[#311d14]"
              }`}
            >
              {linkedFileName && !linkedFileNeedsReconnect ? (
                <>
                  <span className="size-2 rounded-full bg-[#6ec482]" />
                  <span>Saved</span>
                </>
              ) : linkedFileName && linkedFileNeedsReconnect ? (
                <>
                  <span className="size-2 animate-pulse rounded-full bg-[#e6a04c]" />
                  <span>Reconnect Save</span>
                </>
              ) : (
                <>
                  <ShieldCheckIcon className="size-3.5 text-[#f0c784]" />
                  <span>Save Profile</span>
                </>
              )}
            </button>

            {profileMenuOpen && (
              <div
                role="dialog"
                aria-label="Profile and Local Backup"
                className="absolute top-full right-0 z-60 mt-2.5 w-[min(92vw,21rem)] rounded-lg border border-[#cfa15a]/45 bg-[#120e10]/98 p-4 shadow-2xl backdrop-blur-md"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#b69872]/18 pb-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#f0c784] uppercase">
                    <UserIcon className="size-3.5" />
                    <span>Profile &amp; Local Backup</span>
                  </div>
                  <span className="font-mono text-[9px] text-[#8d8374]">100% Private</span>
                </div>

                {/* Editable Reader Name */}
                <div className="mt-3 space-y-1">
                  <label
                    htmlFor="eg-topbar-profile-name"
                    className="font-mono text-[9.5px] tracking-wider text-[#9b907f] uppercase"
                  >
                    Profile Name
                  </label>
                  <input
                    id="eg-topbar-profile-name"
                    type="text"
                    value={profileName}
                    onChange={(e) => onChangeProfileName(e.target.value)}
                    placeholder="Add your name..."
                    className="h-8 w-full rounded border border-[#b69872]/28 bg-[#0a090a] px-2.5 text-xs text-[#f5ebd8] outline-none placeholder:text-[#6f665a] focus:border-[#d8863c]"
                  />
                </div>

                {/* Live Save Status */}
                <div className="mt-3">
                  {linkedFileName && !linkedFileNeedsReconnect ? (
                    <div className="flex items-center justify-between gap-2 rounded border border-[#5d8c68]/50 bg-[#122016] px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#b4e7bf]">
                          <CheckIcon className="size-3 shrink-0" />
                          <span className="truncate">Auto-Saving: {linkedFileName}</span>
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-[#8db596]">
                          Every rating, author &amp; note writes to disk automatically.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onUnlinkMemoryFile}
                        title="Unlink local save file"
                        className="shrink-0 cursor-pointer rounded p-1 text-[#8db596] hover:bg-black/30 hover:text-white"
                      >
                        <Link2OffIcon className="size-3.5" />
                      </button>
                    </div>
                  ) : linkedFileName && linkedFileNeedsReconnect ? (
                    <div className="space-y-2 rounded border border-[#d8863c]/55 bg-[#26170f] p-2.5">
                      <p className="text-[11px] leading-snug text-[#f4dab0]">
                        Browser restarted—click once to resume auto-saving to{" "}
                        <span className="font-mono font-semibold">{linkedFileName}</span>.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onReconnectMemoryFile()
                          setProfileMenuOpen(false)
                        }}
                        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-[#e6a04c]/70 bg-[#3a2213] px-3 py-1.5 font-mono text-[10px] font-semibold text-[#fdf0d8] uppercase hover:bg-[#492b17]"
                      >
                        <RefreshCwIcon className="size-3" />
                        <span>Resume Auto-Save</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded border border-[#cfa15a]/28 bg-[#191310] px-2.5 py-2 text-[11px] leading-snug text-[#cbbba4]">
                      Currently saved in browser storage only. Link a file on your device or download a backup so your
                      library is never lost.
                    </div>
                  )}
                </div>

                {/* Clear One-Click Backup Actions */}
                <div className="mt-3 flex flex-col gap-1.5">
                  {supportsDiskMemory && (
                    <button
                      type="button"
                      onClick={() => {
                        onLinkNewMemoryFile()
                        setProfileMenuOpen(false)
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded border border-[#d8863c]/65 bg-gradient-to-b from-[#2c1b12] to-[#1a110c] px-3 py-2 text-left font-mono text-[10px] font-semibold text-[#f8ead2] uppercase transition-colors hover:border-[#f0c784]"
                    >
                      <HardDriveIcon className="size-3.5 text-[#f0c784]" />
                      <span>{linkedFileName ? "Switch Auto-Save File" : "Link Auto-Save File (.json)"}</span>
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onExportArchive()
                        setProfileMenuOpen(false)
                      }}
                      className="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#b69872]/28 bg-[#171314] px-2.5 py-1.5 font-mono text-[9.5px] text-[#dfd4c2] uppercase hover:border-[#cfa15a] hover:text-white"
                    >
                      <DownloadIcon className="size-3 text-[#cfa15a]" />
                      <span>Download</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (supportsDiskMemory) {
                          onOpenMemoryFile()
                          setProfileMenuOpen(false)
                        } else {
                          importInputRef.current?.click()
                        }
                      }}
                      className="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#b69872]/28 bg-[#171314] px-2.5 py-1.5 font-mono text-[9.5px] text-[#dfd4c2] uppercase hover:border-[#cfa15a] hover:text-white"
                    >
                      {supportsDiskMemory ? (
                        <FolderOpenIcon className="size-3 text-[#cfa15a]" />
                      ) : (
                        <UploadIcon className="size-3 text-[#cfa15a]" />
                      )}
                      <span>Load File</span>
                    </button>
                  </div>
                </div>

                {/* Footer Link to Welcome Setup Wizard */}
                <div className="mt-3 flex items-center justify-between border-t border-[#b69872]/16 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false)
                      onOpenWelcomeWizard()
                    }}
                    className="cursor-pointer font-mono text-[9.5px] text-[#cfa15a] hover:underline"
                  >
                    Open Setup Wizard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false)
                      onSelectChapter("authors")
                    }}
                    className="cursor-pointer font-mono text-[9.5px] text-[#9b907f] hover:text-[#ece3d2]"
                  >
                    Full Settings →
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleLoupe}
            aria-pressed={loupeActive}
            title="Toggle Hover Preview Glass (or hold Shift while hovering any book)"
            className={`hidden cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[10px] transition-colors lg:inline-flex ${
              loupeActive
                ? "border-[#d8863c]/80 bg-[#2a1a11] text-[#f6e3be]"
                : "border-[#b69872]/22 bg-[#120e10]/80 text-[#a69b89] hover:border-[#cfa15a]/55 hover:text-[#f5ebd8]"
            }`}
          >
            <EyeIcon className="size-3.5" />
            <span className="hidden 2xl:inline">Glass</span>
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
