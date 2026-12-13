"use client"

import * as React from "react"
import { CircleDotIcon, CrownIcon, KeyRoundIcon, ShieldOffIcon, SwordsIcon } from "lucide-react"
import type { ReadingStatus } from "@/lib/types"

export interface GuildCoinProps {
  status?: ReadingStatus
  onChangeStatus: (next: ReadingStatus | undefined) => void
  compact?: boolean
}

interface CoinFace {
  key: ReadingStatus | "unread"
  value: ReadingStatus | undefined
  label: string
  hint: string
  icon: typeof KeyRoundIcon
}

const COIN_FACES: CoinFace[] = [
  { key: "unread", value: undefined, label: "Unread", hint: "Not yet shelved", icon: CircleDotIcon },
  { key: "want", value: "want", label: "Want", hint: "On to-read list", icon: KeyRoundIcon },
  { key: "reading", value: "reading", label: "Reading", hint: "In progress", icon: SwordsIcon },
  { key: "read", value: "read", label: "Read", hint: "Finished", icon: CrownIcon },
  { key: "dnf", value: "dnf", label: "DNF", hint: "Set aside", icon: ShieldOffIcon },
]

const CYCLE_ORDER: (ReadingStatus | undefined)[] = [undefined, "want", "reading", "read"]

export function GuildCoin({ status, onChangeStatus, compact = false }: GuildCoinProps) {
  const [flipping, setFlipping] = React.useState(false)
  const [menuOpen, setMenuOpen] = React.useState(false)
  const wrapRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!menuOpen) return
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener("mousedown", onDocClick)
    return () => document.removeEventListener("mousedown", onDocClick)
  }, [menuOpen])

  const currentFace = COIN_FACES.find((f) => f.value === status) ?? COIN_FACES[0]
  const Icon = currentFace.icon

  const triggerFlip = (next: ReadingStatus | undefined) => {
    setFlipping(true)
    onChangeStatus(next)
    setMenuOpen(false)
    window.setTimeout(() => setFlipping(false), 480)
  }

  const handleQuickCycle = (e: React.MouseEvent) => {
    e.stopPropagation()
    const idx = CYCLE_ORDER.indexOf(status)
    const next = idx === -1 ? "want" : CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length]
    triggerFlip(next)
  }

  if (compact) {
    return (
      <div className="eg-coin-wrap inline-flex items-center">
        <button
          type="button"
          onClick={handleQuickCycle}
          title={`Reading status: ${currentFace.label} — click coin to flip`}
          aria-label={`Reading status: ${currentFace.label}. Click to flip.`}
          className="eg-coin-disc size-7 cursor-pointer"
          data-status={status ?? "unread"}
          data-flipping={flipping ? "true" : undefined}
        >
          <Icon className="size-3.5" />
        </button>
      </div>
    )
  }

  return (
    <div ref={wrapRef} className="eg-coin-wrap relative inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleQuickCycle}
        title={`Flip reading token (${currentFace.label})`}
        aria-label={`Flip reading token: currently ${currentFace.label}`}
        className="eg-coin-disc size-10 shrink-0 cursor-pointer"
        data-status={status ?? "unread"}
        data-flipping={flipping ? "true" : undefined}
      >
        <Icon className="size-4" />
      </button>

      <div className="flex flex-col">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setMenuOpen((o) => !o)
          }}
          className="flex cursor-pointer items-center gap-1.5 rounded border border-[#c49e6c]/25 bg-[#120f10] px-2.5 py-1 text-left transition-colors hover:border-[#cfa15a]/55"
        >
          <span className="font-mono text-[10.5px] font-semibold tracking-[0.12em] text-[#ece3d2] uppercase">
            {currentFace.label}
          </span>
          <span className="font-mono text-[9px] text-[#9b907f]">▾</span>
        </button>
        <span className="mt-0.5 font-mono text-[9px] tracking-[0.06em] text-[#8d8374]">
          {currentFace.hint}
        </span>
      </div>

      {menuOpen && (
        <div
          role="menu"
          className="absolute top-full left-0 z-30 mt-1.5 w-44 rounded border border-[#c49e6c]/35 bg-[#120f10]/98 p-1 shadow-2xl backdrop-blur-sm"
        >
          {COIN_FACES.map((face) => {
            const FaceIcon = face.icon
            const active = face.value === status
            return (
              <button
                key={face.key}
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation()
                  triggerFlip(face.value)
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs transition-colors ${
                  active
                    ? "bg-[#8c1d28]/35 text-[#f4e6ce]"
                    : "text-[#c4b8a5] hover:bg-white/5 hover:text-[#f4e6ce]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <FaceIcon className="size-3.5 text-[#cfa15a]" />
                  <span>{face.label}</span>
                </span>
                <span className="font-mono text-[9px] text-[#8f8577]">{face.hint.split(" ")[0]}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
