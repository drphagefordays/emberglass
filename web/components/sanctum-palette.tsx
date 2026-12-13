"use client"

import * as React from "react"
import {
  BookOpenIcon,
  CompassIcon,
  EyeIcon,
  MailIcon,
  ScrollTextIcon,
  SearchIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react"
import type { ScoredBook } from "@/lib/types"
import type { SanctumChapter } from "@/lib/tonal-profile"
import { formatPrediction } from "@/lib/scoring"

export interface SanctumPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  books: ScoredBook[]
  onSelectBook: (bookId: string) => void
  onSelectChapter: (chapter: SanctumChapter) => void
  onToggleLoupe: () => void
  onOpenInitiation: () => void
}

export function SanctumPalette({
  open,
  onOpenChange,
  books,
  onSelectBook,
  onSelectChapter,
  onToggleLoupe,
  onOpenInitiation,
}: SanctumPaletteProps) {
  const [query, setQuery] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!open) return
    const id = window.requestAnimationFrame(() => inputRef.current?.focus())
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false)
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.cancelAnimationFrame(id)
      window.removeEventListener("keydown", onKey)
    }
  }, [open, onOpenChange])

  const matches = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    const pool = books.filter((b) => b.user_signal !== "dismissed")
    if (!q) return pool.slice(0, 12)
    return pool.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.series ?? "").toLowerCase().includes(q) ||
        (b.tags ?? []).some((t) => t.toLowerCase().includes(q))
    )
  }, [books, query])

  if (!open) return null

  const closeAnd = (fn: () => void) => {
    setQuery("")
    onOpenChange(false)
    fn()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Index"
      className="fixed inset-0 z-80 flex items-start justify-center bg-black/78 px-4 pt-[12dvh] backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false)
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-md border border-[#cfa15a]/40 bg-[#110e0f] shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-[#b69872]/20 px-4 py-3">
          <SearchIcon className="size-4 text-[#cfa15a]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a title, author, series, or archive room..."
            className="w-full bg-transparent text-sm text-[#f3e8d6] outline-none placeholder:text-[#786f62]"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close quick index"
            className="cursor-pointer rounded p-1 text-[#8f8575] hover:text-[#f3e8d6]"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        <div className="max-h-[62dvh] overflow-y-auto p-2">
          {/* Quick Room & Tool Jumps */}
          <div className="px-2 py-1 font-mono text-[9.5px] tracking-[0.18em] text-[#8d8374] uppercase">
            Sanctum Actions
          </div>
          <div className="mb-2 grid grid-cols-2 gap-1 sm:grid-cols-3">
            {[
              { label: "I · Shelves", icon: BookOpenIcon, run: () => onSelectChapter("alcoves") },
              { label: "II · Astrolabe", icon: CompassIcon, run: () => onSelectChapter("astrolabe") },
              { label: "III · Letters", icon: MailIcon, run: () => onSelectChapter("correspondence") },
              { label: "IV · Ledger", icon: ScrollTextIcon, run: () => onSelectChapter("ledger") },
              { label: "Scrying Glass", icon: EyeIcon, run: onToggleLoupe },
              { label: "20-Author Setup", icon: SparklesIcon, run: onOpenInitiation },
            ].map((act) => {
              const Icon = act.icon
              return (
                <button
                  key={act.label}
                  type="button"
                  onClick={() => closeAnd(act.run)}
                  className="flex cursor-pointer items-center gap-2 rounded border border-transparent px-2.5 py-2 text-left text-xs text-[#cfc3b0] transition-colors hover:border-[#b69872]/25 hover:bg-[#1b1617] hover:text-[#f5ebd8]"
                >
                  <Icon className="size-3.5 text-[#cfa15a]" />
                  <span>{act.label}</span>
                </button>
              )
            })}
          </div>

          <div className="my-1 border-t border-[#b69872]/15" />

          <div className="px-2 py-1 font-mono text-[9.5px] tracking-[0.18em] text-[#8d8374] uppercase">
            Volumes ({matches.length})
          </div>

          {matches.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-[#8d8374]">No matching volumes found.</p>
          ) : (
            <div className="space-y-0.5">
              {matches.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => closeAnd(() => onSelectBook(book.id))}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded px-2.5 py-2 text-left transition-colors hover:bg-[#1c1617]"
                >
                  <div className="min-w-0">
                    <div className="font-display truncate text-base font-semibold text-[#f2e8d5]">
                      {book.title}
                    </div>
                    <div className="truncate text-[11px] text-[#9b907f]">
                      {book.author}
                      {book.series ? ` · ${book.series}` : ""}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] text-[#cfa15a]">
                    {formatPrediction(book.prediction)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
