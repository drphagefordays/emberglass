"use client"

import * as React from "react"
import {
  BellIcon,
  BookOpenIcon,
  CheckIcon,
  ChevronDownIcon,
  CloudIcon,
  CloudOffIcon,
  CloudRainIcon,
  CopyIcon,
  CrownIcon,
  DownloadIcon,
  EyeIcon,
  FingerprintIcon,
  FlameIcon,
  FlaskConicalIcon,
  FolderOpenIcon,
  HardDriveIcon,
  KeyRoundIcon,
  LayersIcon,
  Link2Icon,
  Link2OffIcon,
  Loader2Icon,
  LockIcon,
  MoonIcon,
  RefreshCwIcon,
  ScaleIcon,
  SearchIcon,
  Share2Icon,
  ShieldCheckIcon,
  SparklesIcon,
  Trash2Icon,
  UploadIcon,
  UserIcon,
  UsersIcon,
  WindIcon,
} from "lucide-react"
import type { AtmosphereMode, SanctumChapter, WeatherPreset } from "@/lib/tonal-profile"
import {
  type CloudSyncState,
  buildCompanionRealmSyncLink,
  buildMagicSyncLink,
  isValidSyncKey,
} from "@/lib/cloud-sync"
import {
  type RegisteredPasskeySummary,
  MIN_PASSPHRASE_LENGTH,
  deleteRegisteredPasskey,
  isWebAuthnPasskeySupported,
  listRegisteredPasskeys,
  registerPasskey,
  signInWithPasskey,
} from "@/lib/passkey-auth"
import {
  copyViaAndroidBridge,
  isAndroidPortal,
  openAndroidPortal,
  shareViaAndroidBridge,
  switchAndroidSkin,
} from "@/lib/android-bridge"
import type { ProgressionSummary } from "@/lib/progression"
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
  unreadAlertsCount: number
  onOpenAlerts: () => void
  progression?: ProgressionSummary
  floatingEr?: { delta: number; seq: number } | null
  onOpenStanding?: () => void
  profileName: string
  onChangeProfileName: (name: string) => void
  profiles?: { id: string; name: string; createdAt: string }[]
  activeProfileId?: string
  onSwitchProfile?: (profileId: string) => void
  onCreateProfile?: (name: string, mode: "starter" | "blank") => void
  onDeleteProfile?: (profileId: string) => void
  onExportPersonalIcs?: () => void
  cloudSyncKey: string
  cloudSyncStatus: CloudSyncState
  cloudSyncVersion: number
  cloudSyncLastAt: string | null
  cloudSyncError?: string | null
  onSyncCloudNow: () => void
  onLinkCloudKey: (rawKey: string) => Promise<boolean>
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
  steeringEnabled?: boolean
  onToggleSteering?: (enabled: boolean) => void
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
  unreadAlertsCount,
  onOpenAlerts,
  progression,
  floatingEr = null,
  onOpenStanding,
  profileName,
  onChangeProfileName,
  profiles = [],
  activeProfileId = "default",
  onSwitchProfile,
  onCreateProfile,
  onDeleteProfile,
  onExportPersonalIcs,
  cloudSyncKey,
  cloudSyncStatus,
  cloudSyncVersion,
  cloudSyncLastAt,
  cloudSyncError = null,
  onSyncCloudNow,
  onLinkCloudKey,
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
  steeringEnabled = true,
  onToggleSteering,
}: FloatingTopbarProps) {
  const [profileMenuOpen, setProfileMenuOpen] = React.useState(false)
  const [copiedWhat, setCopiedWhat] = React.useState<"key" | "link" | null>(null)
  const [showRestoreForm, setShowRestoreForm] = React.useState(false)
  const [restoreInput, setRestoreInput] = React.useState("")
  const [restoring, setRestoring] = React.useState(false)
  const [restoreErr, setRestoreErr] = React.useState<string | null>(null)
  const [showFileBackup, setShowFileBackup] = React.useState(false)
  const [showNewProfileForm, setShowNewProfileForm] = React.useState(false)
  const [newProfileName, setNewProfileName] = React.useState("")
  const [newProfileMode, setNewProfileMode] = React.useState<"starter" | "blank">("starter")
  const passkeySupported = React.useSyncExternalStore(
    () => () => {},
    isWebAuthnPasskeySupported,
    () => false
  )
  const [passkeys, setPasskeys] = React.useState<RegisteredPasskeySummary[]>([])
  const [passkeyBusy, setPasskeyBusy] = React.useState<"register" | "signin" | null>(null)
  const [passkeyMsg, setPasskeyMsg] = React.useState<{ text: string; isError?: boolean } | null>(null)
  const [showPasskeysList, setShowPasskeysList] = React.useState(false)
  const [passphrasePrompt, setPassphrasePrompt] = React.useState<{
    mode: "create" | "unlock"
    resolve: (value: string | null) => void
  } | null>(null)
  const [passphraseDraft, setPassphraseDraft] = React.useState("")
  const androidPortal = isAndroidPortal()
  const popoverWrapRef = React.useRef<HTMLDivElement>(null)
  const importInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!profileMenuOpen || !cloudSyncKey || androidPortal) return
    let cancelled = false
    void listRegisteredPasskeys({ syncKey: cloudSyncKey }).then((list) => {
      if (!cancelled) setPasskeys(list)
    })
    return () => {
      cancelled = true
    }
  }, [profileMenuOpen, cloudSyncKey, androidPortal])

  const askPassphrase = React.useCallback((mode: "create" | "unlock") => {
    setPassphraseDraft("")
    return new Promise<string | null>((resolve) => {
      setPassphrasePrompt({ mode, resolve })
    })
  }, [])

  const handleRegisterPasskey = async () => {
    if (!cloudSyncKey) return
    setPasskeyBusy("register")
    setPasskeyMsg(null)
    try {
      const saved = await registerPasskey({
        syncKey: cloudSyncKey,
        profileName,
        requestPassphrase: () => askPassphrase("create"),
      })
      setPasskeys((prev) => [saved, ...prev.filter((p) => p.credential_id !== saved.credential_id)])
      setPasskeyMsg({
        text:
          saved.kdf === "webauthn-prf-hkdf-v1"
            ? `Passkey "${saved.label}" linked with hardware PRF + AES-256-GCM.`
            : `Passkey "${saved.label}" linked with 600k PBKDF2 + AES-256-GCM.`,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not add passkey."
      if (!/abort|cancel|NotAllowedError/i.test(msg)) {
        setPasskeyMsg({ text: msg, isError: true })
      }
    } finally {
      setPasskeyBusy(null)
    }
  }

  const handleSignInPasskey = async () => {
    setPasskeyBusy("signin")
    setPasskeyMsg(null)
    try {
      const res = await signInWithPasskey({
        requestPassphrase: () => askPassphrase("unlock"),
      })
      const ok = await onLinkCloudKey(res.syncKey)
      if (ok) {
        setPasskeyMsg({ text: `Unlocked vault via "${res.label}".` })
        setProfileMenuOpen(false)
      } else {
        setPasskeyMsg({ text: "Verified passkey, but could not load vault.", isError: true })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Passkey sign-in failed."
      if (!/abort|cancel|NotAllowedError/i.test(msg)) {
        setPasskeyMsg({ text: msg, isError: true })
      }
    } finally {
      setPasskeyBusy(null)
    }
  }

  const handleRevokePasskey = async (credentialId: string) => {
    if (!cloudSyncKey) return
    const ok = await deleteRegisteredPasskey({ syncKey: cloudSyncKey, credentialId })
    if (ok) {
      setPasskeys((prev) => prev.filter((p) => p.credential_id !== credentialId))
      setPasskeyMsg({ text: "Passkey removed from cloud vault." })
    }
  }

  const copyText = (text: string, which: "key" | "link") => {
    if (!text) return
    const markCopied = () => {
      setCopiedWhat(which)
      window.setTimeout(() => setCopiedWhat((cur) => (cur === which ? null : cur)), 1800)
    }
    if (copyViaAndroidBridge(text)) {
      markCopied()
      return
    }
    void navigator.clipboard?.writeText(text).then(markCopied)
  }

  const handleRestoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValidSyncKey(restoreInput)) {
      setRestoreErr("Paste a valid 24-character Sync Key or Magic Sync Link.")
      return
    }
    setRestoring(true)
    setRestoreErr(null)
    const ok = await onLinkCloudKey(restoreInput)
    setRestoring(false)
    if (ok) {
      setRestoreInput("")
      setShowRestoreForm(false)
      setProfileMenuOpen(false)
    } else {
      setRestoreErr("Could not unlock vault with that key — double-check it and try again.")
    }
  }

  const isSynced = cloudSyncStatus === "synced" || (linkedFileName && !linkedFileNeedsReconnect)
  const isSyncing = cloudSyncStatus === "syncing"
  const isOffline = cloudSyncStatus === "offline" || cloudSyncStatus === "error"
  const syncTimeLabel = cloudSyncLastAt
    ? new Date(cloudSyncLastAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "ready"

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
                <span className="text-xs font-medium whitespace-nowrap lg:hidden">{item.shortLabel}</span>
                <span className="hidden text-xs font-medium whitespace-nowrap lg:inline">{item.label}</span>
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

          {progression && onOpenStanding && (
            <div className="relative">
              <button
                type="button"
                onClick={onOpenStanding}
                title={`${progression.rank.title} · ${progression.points.toLocaleString()} Ember Renown${progression.nextRank ? ` (${progression.pointsToNextRank.toLocaleString()} ER to ${progression.nextRank.title})` : ""}`}
                aria-label={`Rank ${progression.rank.index + 1}: ${progression.rank.title}, ${progression.points} Ember Renown`}
                className={`relative inline-flex cursor-pointer items-center gap-1.5 overflow-hidden rounded-full border px-2.5 py-1.5 font-mono text-[10px] transition-all hover:brightness-125 ${
                  progression.rank.index >= 9 ? "eg-sovereign-aura" : ""
                }`}
                style={{
                  borderColor: `${progression.rank.accentHex}60`,
                  background: `linear-gradient(180deg, ${progression.rank.accentHex}20, rgba(16,12,13,0.92))`,
                }}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: progression.rank.accentHex,
                    boxShadow: `0 0 8px ${progression.rank.accentHex}`,
                  }}
                />
                <span className="hidden font-medium text-[#f5ebd8] 2xl:inline">
                  {progression.rank.shortTitle}
                </span>
                <span
                  className="font-semibold tabular-nums"
                  style={{ color: progression.rank.accentHex }}
                >
                  {progression.points.toLocaleString()} ER
                </span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-white/10"
                >
                  <span
                    className="block h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${progression.progressPct}%`,
                      backgroundColor: progression.rank.accentHex,
                    }}
                  />
                </span>
              </button>
              {floatingEr && (
                <span
                  key={floatingEr.seq}
                  aria-live="polite"
                  className="eg-er-float absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#cfa15a]/65 bg-[#150f0d]/95 px-2 py-0.5 font-mono text-[10px] font-bold text-[#f6d08a] shadow-lg"
                >
                  +{floatingEr.delta} ER
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenAlerts}
            title={
              unreadAlertsCount > 0
                ? `${unreadAlertsCount} new award or author update${unreadAlertsCount === 1 ? "" : "s"}`
                : "Award Watch & Following Updates"
            }
            aria-label={
              unreadAlertsCount > 0
                ? `Alerts (${unreadAlertsCount} new)`
                : "Award Watch & Following Updates"
            }
            className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[10px] transition-colors ${
              unreadAlertsCount > 0
                ? "border-[#cfa15a]/75 bg-[#261910]/95 text-[#f9e1b3] shadow-[0_0_16px_rgba(207,161,90,0.3)] hover:border-[#f0c784]"
                : "border-[#b69872]/25 bg-[#120e10]/85 text-[#cfc3b0] hover:border-[#cfa15a]/65 hover:text-[#f6ebd8]"
            }`}
          >
            <BellIcon className={`size-3.5 ${unreadAlertsCount > 0 ? "text-[#f0c784]" : "text-[#cfa15a]"}`} />
            <span className="hidden xl:inline">Alerts</span>
            {unreadAlertsCount > 0 && (
              <span className="inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#b83240] px-1 text-[9px] font-bold text-[#fff4e6]">
                {unreadAlertsCount}
              </span>
            )}
          </button>

          {androidPortal && (
            <button
              type="button"
              onClick={() => openAndroidPortal()}
              title="Return to Skin Portal (Switch between Emberglass & Perihelion)"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#cfa15a]/60 bg-[#241811]/92 px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#f8e6c1] uppercase transition-colors hover:border-[#f0c784] hover:bg-[#332116]"
            >
              <LayersIcon className="size-3.5 text-[#f0c784]" />
              <span className="hidden sm:inline">Portal</span>
            </button>
          )}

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
                isSyncing
                  ? "Encrypting and syncing profile to Cloudflare…"
                  : isOffline
                    ? "Cloud sync paused offline (saved locally in browser) — click to manage"
                    : cloudSyncStatus === "synced"
                      ? `Encrypted Cloud Sync active (v${cloudSyncVersion}) — click to view Sync Key or link another device`
                      : "Automatic encrypted Cloud Sync & profile backup"
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[10px] transition-all ${
                isSynced
                  ? "border-[#5d8c68]/55 bg-[#122016]/90 text-[#b4e7bf] hover:border-[#78b887]"
                  : isSyncing
                    ? "border-[#cfa15a]/75 bg-[#241910]/95 text-[#f7dca8] hover:border-[#f0c784]"
                    : isOffline
                      ? "border-[#d8863c]/80 bg-[#2d1b10]/95 text-[#f9ddb0] hover:border-[#f0c784]"
                      : "border-[#cfa15a]/55 bg-[#241610]/92 text-[#f4d8ac] hover:border-[#f0c784] hover:bg-[#311d14]"
              }`}
            >
              {isSyncing ? (
                <>
                  <Loader2Icon className="size-3 animate-spin text-[#f0c784]" />
                  <span>Syncing…</span>
                </>
              ) : isSynced ? (
                <>
                  <span className="size-2 rounded-full bg-[#6ec482]" />
                  <span className="hidden xl:inline">Cloud Synced</span>
                  <span className="xl:hidden">Synced</span>
                </>
              ) : isOffline ? (
                <>
                  <CloudOffIcon className="size-3.5 text-[#f0c784]" />
                  <span>Sync Offline</span>
                </>
              ) : (
                <>
                  <CloudIcon className="size-3.5 text-[#f0c784]" />
                  <span>Cloud Sync</span>
                </>
              )}
            </button>

            {profileMenuOpen && (
              <div
                role="dialog"
                aria-label="Profile and Encrypted Cloud Sync"
                className="absolute top-full right-0 z-60 mt-2.5 w-[min(92vw,23rem)] rounded-lg border border-[#cfa15a]/45 bg-[#120e10]/98 p-4 shadow-2xl backdrop-blur-md"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#b69872]/18 pb-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#f0c784] uppercase">
                    <LockIcon className="size-3.5" />
                    <span>Encrypted Cloud Sync</span>
                  </div>
                  <span className="font-mono text-[9px] text-[#8dc79b]">Zero-Knowledge E2E</span>
                </div>

                {/* Editable Reader Name */}
                <div className="mt-3 space-y-1">
                  <label
                    htmlFor="eg-topbar-profile-name"
                    className="flex items-center gap-1 font-mono text-[9.5px] tracking-wider text-[#9b907f] uppercase"
                  >
                    <UserIcon className="size-3" />
                    <span>Profile Name</span>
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

                {/* Local Multi-Profile Switcher */}
                {onSwitchProfile && onCreateProfile && (
                  <div className="mt-2.5 space-y-1.5 rounded border border-[#b69872]/22 bg-[#0b090a] p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 font-mono text-[9px] tracking-wider text-[#9b907f] uppercase">
                        <UsersIcon className="size-3 text-[#cfa15a]" />
                        <span>Local Profiles ({Math.max(1, profiles.length)})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowNewProfileForm((v) => !v)}
                        className="cursor-pointer font-mono text-[9px] text-[#f0c784] uppercase hover:underline"
                      >
                        {showNewProfileForm ? "Cancel" : "+ New"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {profiles.map((p) => {
                        const isActive = p.id === activeProfileId
                        const label = p.name.trim() || (p.id === "default" ? "Primary" : p.id)
                        return (
                          <div key={p.id} className="inline-flex items-center">
                            <button
                              type="button"
                              onClick={() => {
                                if (!isActive) onSwitchProfile(p.id)
                              }}
                              className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[9.5px] transition-colors ${
                                isActive
                                  ? "border-[#cfa15a]/75 bg-[#2a1c12] font-semibold text-[#f8ead2]"
                                  : "border-[#b69872]/25 bg-[#141011] text-[#b8ae9c] hover:border-[#cfa15a]/50 hover:text-white"
                              }`}
                            >
                              {label}
                            </button>
                            {p.id !== "default" && onDeleteProfile && (
                              <button
                                type="button"
                                onClick={() => onDeleteProfile(p.id)}
                                aria-label={`Delete profile ${label}`}
                                title={`Delete ${label}`}
                                className="ml-0.5 cursor-pointer rounded p-0.5 text-[#8a7f70] hover:text-[#e5929a]"
                              >
                                <Trash2Icon className="size-2.5" />
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                    {showNewProfileForm && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault()
                          if (!newProfileName.trim()) return
                          onCreateProfile(newProfileName.trim(), newProfileMode)
                          setNewProfileName("")
                          setShowNewProfileForm(false)
                        }}
                        className="mt-1.5 space-y-1.5 border-t border-[#b69872]/18 pt-1.5"
                      >
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={newProfileName}
                            onChange={(e) => setNewProfileName(e.target.value)}
                            placeholder="New reader name..."
                            className="h-7 min-w-0 flex-1 rounded border border-[#b69872]/30 bg-[#090809] px-2 text-[11px] text-[#f5ebd8] outline-none focus:border-[#d8863c]"
                          />
                          <select
                            value={newProfileMode}
                            onChange={(e) => setNewProfileMode(e.target.value as "starter" | "blank")}
                            aria-label="New profile starter mode"
                            className="h-7 rounded border border-[#b69872]/30 bg-[#141011] px-1.5 font-mono text-[9.5px] text-[#e5dac6] outline-none"
                          >
                            <option value="starter">Starter</option>
                            <option value="blank">Blank</option>
                          </select>
                          <button
                            type="submit"
                            disabled={!newProfileName.trim()}
                            className="shrink-0 cursor-pointer rounded border border-[#cfa15a]/70 bg-[#2d1c12] px-2 font-mono text-[9px] font-semibold text-[#f9ebd4] uppercase disabled:opacity-45"
                          >
                            Add
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {progression && onOpenStanding && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false)
                      onOpenStanding()
                    }}
                    className="mt-3 flex w-full cursor-pointer items-center justify-between gap-2 rounded border px-2.5 py-2 text-left transition-colors hover:brightness-115"
                    style={{
                      borderColor: `${progression.rank.accentHex}45`,
                      background: `linear-gradient(135deg, ${progression.rank.accentHex}16, rgba(14,11,12,0.9))`,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase text-[#cfc3b0]">
                        <CrownIcon className="size-3" style={{ color: progression.rank.accentHex }} />
                        <span>Rank {progression.rank.index + 1} · {progression.rank.title}</span>
                      </div>
                      <div className="mt-0.5 font-mono text-[9.5px] text-[#9b907f]">
                        {progression.points.toLocaleString()} ER · Saved in your Cloud Sync vault
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[9.5px] text-[#f0c784]">Ledger →</span>
                  </button>
                )}

                {/* Automatic Encrypted Cloud Vault Status */}
                <div className="mt-3 rounded border border-[#5d8c68]/45 bg-[#101a13] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#b4e7bf]">
                      {isSyncing ? (
                        <Loader2Icon className="size-3 animate-spin text-[#f0c784]" />
                      ) : isOffline ? (
                        <CloudOffIcon className="size-3 text-[#e6a04c]" />
                      ) : (
                        <CheckIcon className="size-3 text-[#6ec482]" />
                      )}
                      <span>
                        {isSyncing
                          ? "Encrypting & saving…"
                          : isOffline
                            ? "Offline — saved locally"
                            : cloudSyncVersion > 0
                              ? `Auto-synced · v${cloudSyncVersion} · ${syncTimeLabel}`
                              : "Auto-sync ready"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onSyncCloudNow}
                      disabled={isSyncing}
                      title="Sync with encrypted cloud vault now"
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#5d8c68]/50 bg-black/30 px-2 py-0.5 font-mono text-[9px] text-[#b4e7bf] uppercase hover:border-[#8dc79b] disabled:opacity-50"
                    >
                      <RefreshCwIcon className={`size-2.5 ${isSyncing ? "animate-spin" : ""}`} />
                      <span>Sync</span>
                    </button>
                  </div>
                  <p className="mt-1 text-[10.5px] leading-snug text-[#c6baa7]">
                    End-to-end HKDF + AES-256-GCM encrypted. One Unified Sync Key or Passkey unlocks both Emberglass
                    &amp; Perihelion across Web and Android.
                  </p>
                  {cloudSyncError && (
                    <p className="mt-1.5 rounded bg-[#2c1910] px-2 py-1 text-[10px] text-[#f5cfa0]">{cloudSyncError}</p>
                  )}

                  {/* Zero-Knowledge Passkey Controls */}
                  {androidPortal ? (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false)
                        openAndroidPortal()
                      }}
                      className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-[#5d8c68]/55 bg-[#132418] px-2.5 py-1.5 font-mono text-[9.5px] font-semibold text-[#c1f0cb] uppercase hover:border-[#8dc79b]"
                    >
                      <FingerprintIcon className="size-3.5 text-[#78d28e]" />
                      <span>Passkey Login on Android Portal →</span>
                    </button>
                  ) : (
                    passkeySupported && (
                      <div className="mt-2.5 space-y-1.5 rounded border border-[#cfa15a]/35 bg-[#0d0a0b]/92 p-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1 font-mono text-[9px] font-semibold tracking-wider text-[#f0c784] uppercase">
                            <ShieldCheckIcon className="size-3 text-[#78d28e]" />
                            <span>Zero-Knowledge Passkey</span>
                          </span>
                          {passkeys.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setShowPasskeysList((v) => !v)}
                              className="cursor-pointer font-mono text-[9px] text-[#8dc79b] hover:underline"
                            >
                              {passkeys.length} linked {showPasskeysList ? "▴" : "▾"}
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            disabled={passkeyBusy !== null}
                            onClick={() => void handleSignInPasskey()}
                            className="flex cursor-pointer items-center justify-center gap-1 rounded border border-[#5d8c68]/60 bg-[#142619] px-2 py-1.5 font-mono text-[9px] font-semibold text-[#c1f0cb] uppercase hover:border-[#8dc79b] disabled:opacity-50"
                          >
                            {passkeyBusy === "signin" ? (
                              <Loader2Icon className="size-3 animate-spin" />
                            ) : (
                              <FingerprintIcon className="size-3 text-[#78d28e]" />
                            )}
                            <span>Sign in</span>
                          </button>
                          <button
                            type="button"
                            disabled={passkeyBusy !== null || !cloudSyncKey}
                            onClick={() => void handleRegisterPasskey()}
                            className="flex cursor-pointer items-center justify-center gap-1 rounded border border-[#cfa15a]/55 bg-[#251a11] px-2 py-1.5 font-mono text-[9px] font-semibold text-[#f8ead2] uppercase hover:border-[#f0c784] disabled:opacity-50"
                          >
                            {passkeyBusy === "register" ? (
                              <Loader2Icon className="size-3 animate-spin" />
                            ) : (
                              <FingerprintIcon className="size-3 text-[#f0c784]" />
                            )}
                            <span>Add Passkey</span>
                          </button>
                        </div>

                        {passphrasePrompt && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault()
                              if (passphraseDraft.length < MIN_PASSPHRASE_LENGTH) return
                              const resolver = passphrasePrompt.resolve
                              setPassphrasePrompt(null)
                              resolver(passphraseDraft)
                              setPassphraseDraft("")
                            }}
                            className="mt-1.5 space-y-1.5 rounded border border-[#cfa15a]/50 bg-[#231810] p-2"
                          >
                            <p className="text-[10px] leading-snug text-[#f5dfb4]">
                              {passphrasePrompt.mode === "create"
                                ? "This authenticator lacks hardware PRF. Choose a Vault Passphrase (8+ chars, 600k PBKDF2) to encrypt your Sync Key:"
                                : "Enter your Vault Passphrase to unwrap this passkey's Sync Key:"}
                            </p>
                            <div className="flex gap-1.5">
                              <input
                                type="password"
                                autoComplete={passphrasePrompt.mode === "create" ? "new-password" : "current-password"}
                                minLength={MIN_PASSPHRASE_LENGTH}
                                value={passphraseDraft}
                                onChange={(e) => setPassphraseDraft(e.target.value)}
                                placeholder="8+ character passphrase"
                                className="h-7 min-w-0 flex-1 rounded border border-[#cfa15a]/50 bg-[#090809] px-2 font-mono text-[10px] text-[#f5ebd8] outline-none focus:border-[#f0c784]"
                              />
                              <button
                                type="submit"
                                disabled={passphraseDraft.length < MIN_PASSPHRASE_LENGTH}
                                className="shrink-0 cursor-pointer rounded border border-[#cfa15a]/70 bg-[#321e13] px-2 font-mono text-[9px] font-semibold text-[#f9ebd4] uppercase disabled:opacity-50"
                              >
                                OK
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const resolver = passphrasePrompt.resolve
                                  setPassphrasePrompt(null)
                                  setPassphraseDraft("")
                                  resolver(null)
                                }}
                                className="shrink-0 cursor-pointer rounded border border-[#b69872]/30 px-1.5 font-mono text-[9px] text-[#cfc3b0] uppercase"
                              >
                                ✕
                              </button>
                            </div>
                          </form>
                        )}

                        {showPasskeysList && passkeys.length > 0 && (
                          <div className="mt-1 space-y-1 border-t border-[#b69872]/18 pt-1.5">
                            {passkeys.map((pk) => (
                              <div
                                key={pk.credential_id}
                                className="flex items-center justify-between gap-2 rounded bg-[#161112] px-2 py-1 text-[9.5px]"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-mono text-[#ece3d2]">{pk.label}</div>
                                  <div className="font-mono text-[8.5px] text-[#9b907f]">
                                    {pk.kdf === "webauthn-prf-hkdf-v1" ? "Hardware PRF · HKDF" : "PBKDF2-600k"}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void handleRevokePasskey(pk.credential_id)}
                                  title="Remove this passkey"
                                  className="cursor-pointer rounded p-1 text-[#9b907f] hover:text-[#e5929a]"
                                >
                                  <Trash2Icon className="size-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {passkeyMsg && (
                          <p className={`text-[10px] leading-snug ${passkeyMsg.isError ? "text-[#e5929a]" : "text-[#9be2aa]"}`}>
                            {passkeyMsg.text}
                          </p>
                        )}
                      </div>
                    )
                  )}

                  {cloudSyncKey && (
                    <div className="mt-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-1.5 rounded border border-[#b69872]/28 bg-[#090809] px-2.5 py-1.5">
                        <code className="truncate font-mono text-[10px] tracking-wider text-[#f0c784] select-all">
                          {cloudSyncKey}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyText(cloudSyncKey, "key")}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded bg-[#271b12] px-1.5 py-0.5 font-mono text-[9px] text-[#f0c784] uppercase hover:bg-[#372416]"
                        >
                          {copiedWhat === "key" ? <CheckIcon className="size-2.5 text-[#78d28e]" /> : <CopyIcon className="size-2.5" />}
                          <span>{copiedWhat === "key" ? "Copied" : "Key"}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyText(buildMagicSyncLink(cloudSyncKey), "link")}
                          className="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#cfa15a]/50 bg-[#251a11] px-2 py-1.5 font-mono text-[9.5px] font-semibold text-[#f8ead2] uppercase hover:border-[#f0c784] hover:bg-[#322215]"
                        >
                          {copiedWhat === "link" ? <CheckIcon className="size-3 text-[#78d28e]" /> : <Link2Icon className="size-3" />}
                          <span>{copiedWhat === "link" ? "Link Copied!" : "Copy Sync Link"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowRestoreForm((v) => !v)
                            setRestoreErr(null)
                          }}
                          className="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#b69872]/28 bg-[#171314] px-2 py-1.5 font-mono text-[9.5px] text-[#dfd4c2] uppercase hover:border-[#cfa15a] hover:text-white"
                        >
                          <KeyRoundIcon className="size-3 text-[#cfa15a]" />
                          <span>Use Sync Key</span>
                        </button>
                      </div>

                      {androidPortal ? (
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false)
                              switchAndroidSkin("perihelion")
                            }}
                            className="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#cfa15a]/50 bg-[#261a12] px-2 py-1.5 font-mono text-[9.5px] font-semibold text-[#f8e6c1] uppercase hover:border-[#f0c784]"
                          >
                            <SparklesIcon className="size-3 text-[#f0c784]" />
                            <span>Perihelion</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              shareViaAndroidBridge(
                                "Unified Reading Sync Link",
                                buildMagicSyncLink(cloudSyncKey)
                              )
                            }}
                            className="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-[#b69872]/28 bg-[#171314] px-2 py-1.5 font-mono text-[9.5px] text-[#dfd4c2] uppercase hover:border-[#cfa15a]"
                          >
                            <Share2Icon className="size-3 text-[#cfa15a]" />
                            <span>Share Link</span>
                          </button>
                        </div>
                      ) : (
                        <a
                          href={buildCompanionRealmSyncLink(cloudSyncKey, "emberglass")}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setProfileMenuOpen(false)}
                          className="mt-1 flex items-center justify-center gap-1.5 rounded border border-[#cfa15a]/45 bg-[#231912] px-2.5 py-1.5 font-mono text-[9.5px] font-semibold text-[#f6e3bf] uppercase transition-colors hover:border-[#f0c784] hover:bg-[#312116]"
                        >
                          <LayersIcon className="size-3 text-[#f0c784]" />
                          <span>Open Perihelion with Unified Key ↗</span>
                        </a>
                      )}
                    </div>
                  )}

                  {/* Private Weekly Scan Steering Toggle */}
                  {onToggleSteering && (
                    <div className="mt-2.5 flex items-start justify-between gap-2.5 rounded border border-[#b69872]/28 bg-[#0c0a0b]/90 p-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 font-mono text-[9.5px] font-semibold tracking-wider text-[#f0c784] uppercase">
                          <SparklesIcon className="size-3 shrink-0 text-[#d8863c]" />
                          <span>Guide Weekly Scans</span>
                        </div>
                        <p className="mt-0.5 text-[10px] leading-snug text-[#a69b89]">
                          Shares only anonymized genre weights &amp; followed authors with your private scan worker. Ratings, log &amp; marginalia stay encrypted.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={steeringEnabled}
                        onClick={() => onToggleSteering(!steeringEnabled)}
                        className={`mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors ${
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

                  {showRestoreForm && (
                    <form onSubmit={handleRestoreSubmit} className="mt-2.5 space-y-1.5 border-t border-[#5d8c68]/25 pt-2.5">
                      <label className="block font-mono text-[9.5px] tracking-wider text-[#f0c784] uppercase">
                        Paste Sync Key or Magic Link
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={restoreInput}
                          onChange={(e) => {
                            setRestoreInput(e.target.value)
                            setRestoreErr(null)
                          }}
                          placeholder="XXXX-XXXX-XXXX-…"
                          className="h-8 min-w-0 flex-1 rounded border border-[#cfa15a]/50 bg-[#090809] px-2 font-mono text-[10.5px] text-[#f5ebd8] outline-none focus:border-[#f0c784]"
                        />
                        <button
                          type="submit"
                          disabled={restoring || !restoreInput.trim()}
                          className="shrink-0 cursor-pointer rounded border border-[#d8863c]/75 bg-[#321e13] px-2.5 font-mono text-[9.5px] font-semibold text-[#f9ebd4] uppercase hover:bg-[#412617] disabled:opacity-50"
                        >
                          {restoring ? "…" : "Load"}
                        </button>
                      </div>
                      {restoreErr && <p className="text-[10px] text-[#e5929a]">{restoreErr}</p>}
                    </form>
                  )}
                </div>

                {/* Collapsible Offline File Backup (.json) */}
                <div className="mt-3 border-t border-[#b69872]/18 pt-2.5">
                  <button
                    type="button"
                    onClick={() => setShowFileBackup((v) => !v)}
                    className="flex w-full cursor-pointer items-center justify-between font-mono text-[9.5px] tracking-wider text-[#9b907f] uppercase hover:text-[#ece3d2]"
                  >
                    <span className="flex items-center gap-1.5">
                      <HardDriveIcon className="size-3" />
                      <span>Offline File Backup (.json){linkedFileName ? ` · ${linkedFileName}` : ""}</span>
                    </span>
                    <ChevronDownIcon className={`size-3.5 transition-transform ${showFileBackup ? "rotate-180" : ""}`} />
                  </button>

                  {showFileBackup && (
                    <div className="mt-2.5 space-y-2">
                      {linkedFileName && (
                        <div className="flex items-center justify-between gap-2 rounded border border-[#b69872]/25 bg-[#171314] px-2.5 py-1.5 text-[10px]">
                          <span className="truncate font-mono text-[#dfd4c2]">
                            {linkedFileNeedsReconnect ? `Paused: ${linkedFileName}` : `Disk: ${linkedFileName}`}
                          </span>
                          <div className="flex items-center gap-1">
                            {linkedFileNeedsReconnect && (
                              <button
                                type="button"
                                onClick={() => {
                                  onReconnectMemoryFile()
                                  setProfileMenuOpen(false)
                                }}
                                className="cursor-pointer rounded bg-[#3a2213] px-1.5 py-0.5 font-mono text-[9px] text-[#f9ddb0] uppercase"
                              >
                                Resume
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={onUnlinkMemoryFile}
                              title="Unlink local disk file"
                              className="cursor-pointer rounded p-1 text-[#9b907f] hover:text-[#e5929a]"
                            >
                              <Link2OffIcon className="size-3" />
                            </button>
                          </div>
                        </div>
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
                          <span>Export</span>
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
                          {supportsDiskMemory ? <FolderOpenIcon className="size-3 text-[#cfa15a]" /> : <UploadIcon className="size-3 text-[#cfa15a]" />}
                          <span>Import</span>
                        </button>
                      </div>

                      {onExportPersonalIcs && (
                        <button
                          type="button"
                          onClick={() => {
                            onExportPersonalIcs()
                            setProfileMenuOpen(false)
                          }}
                          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-[#cfa15a]/40 bg-[#1a130f] px-2.5 py-1.5 font-mono text-[9.5px] text-[#f0d8ab] uppercase hover:border-[#f0c784]"
                        >
                          <DownloadIcon className="size-3 text-[#f0c784]" />
                          <span>Export My Release Calendar (.ics)</span>
                        </button>
                      )}

                      {supportsDiskMemory && (
                        <button
                          type="button"
                          onClick={() => {
                            onLinkNewMemoryFile()
                            setProfileMenuOpen(false)
                          }}
                          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-[#b69872]/28 bg-[#141011] px-2.5 py-1.5 font-mono text-[9.5px] text-[#cfc3b0] uppercase hover:border-[#f0c784] hover:text-[#f8ead2]"
                        >
                          <HardDriveIcon className="size-3 text-[#f0c784]" />
                          <span>{linkedFileName ? "Switch Disk File" : "Also Link Local Disk File"}</span>
                        </button>
                      )}
                    </div>
                  )}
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
