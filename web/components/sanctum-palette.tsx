"use client"

import * as React from "react"
import {
  BookOpenIcon,
  EyeIcon,
  FlaskConicalIcon,
  GlobeIcon,
  ScaleIcon,
  SearchIcon,
  SparklesIcon,
  UsersIcon,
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
  onMixInCrucible?: (book: ScoredBook) => void
  onSelectChapter: (chapter: SanctumChapter) => void
  onToggleLoupe: () => void
  onOpenInitiation: () => void
}

export function SanctumPalette({
  open,
  onOpenChange,
  books,
  onSelectBook,
  onMixInCrucible,
  onSelectChapter,
  onToggleLoupe,
  onOpenInitiation,
}: SanctumPaletteProps) {
  const [query, setQuery] = React.useState("")
  const [rawSelectedIndex, setRawSelectedIndex] = React.useState(0)
  const inputRef = React.useRef<HTMLInputElement>(null)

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

  const selectedIndex = matches.length > 0 ? Math.min(rawSelectedIndex, matches.length - 1) : -1

  const closeAnd = React.useCallback(
    (fn: () => void) => {
      setQuery("")
      setRawSelectedIndex(0)
      onOpenChange(false)
      fn()
    },
    [onOpenChange]
  )

  React.useEffect(() => {
    if (!open) return
    const id = window.requestAnimationFrame(() => inputRef.current?.focus())
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onOpenChange(false)
      } else if (e.key === "ArrowDown") {
        e.preventDefault()
        setRawSelectedIndex((i) => (matches.length > 0 ? (i + 1) % matches.length : 0))
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setRawSelectedIndex((i) =>
          matches.length > 0 ? (i - 1 + matches.length) % matches.length : 0
        )
      } else if (e.key === "Enter" && selectedIndex >= 0 && matches[selectedIndex]) {
        e.preventDefault()
        const picked = matches[selectedIndex]
        closeAnd(() => onSelectBook(picked.id))
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.cancelAnimationFrame(id)
      window.removeEventListener("keydown", onKey)
    }
  }, [open, onOpenChange, matches, selectedIndex, closeAnd, onSelectBook])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Search"
      className="fixed inset-0 z-80 flex items-start justify-center bg-black/78 px-4 pt-[11dvh] backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false)
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-lg border border-[#cfa15a]/45 bg-[#110e0f] shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-[#b69872]/20 px-4 py-3">
          <SearchIcon className="size-4 text-[#cfa15a]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setRawSelectedIndex(0)
            }}
            placeholder="Search by title, author, series, or genre..."
            className="w-full bg-transparent text-sm text-[#f3e8d6] outline-none placeholder:text-[#786f62]"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close search"
            className="cursor-pointer rounded p-1 text-[#8f8575] hover:text-[#f3e8d6]"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        <div className="max-h-[64dvh] overflow-y-auto p-2">
          <div className="px-2 py-1 font-mono text-[9.5px] tracking-[0.18em] text-[#8d8374] uppercase">
            Quick Jump
          </div>
          <div className="mb-2 grid grid-cols-2 gap-1 sm:grid-cols-3">
            {[
              { label: "Library (3D Stage)", icon: BookOpenIcon, run: () => onSelectChapter("library") },
              { label: "Crucible (Discover)", icon: FlaskConicalIcon, run: () => onSelectChapter("crucible") },
              { label: "Taste Quiz", icon: ScaleIcon, run: () => onSelectChapter("quiz") },
              { label: "Authors & Backup", icon: UsersIcon, run: () => onSelectChapter("authors") },
              { label: "Hover Preview Glass", icon: EyeIcon, run: onToggleLoupe },
              { label: "Pick 20 Authors", icon: SparklesIcon, run: onOpenInitiation },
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

          <div className="flex items-center justify-between px-2 py-1 font-mono text-[9.5px] tracking-[0.18em] text-[#8d8374] uppercase">
            <span>Books ({matches.length})</span>
            <span className="hidden text-[9px] text-[#786f62] sm:inline">↑↓ Navigate · Enter Open</span>
          </div>

          {matches.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-4 py-7 text-center">
              <p className="text-xs text-[#9b907f]">
                No books in your library match &ldquo;{query.trim()}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => closeAnd(() => onSelectChapter("authors"))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#cfa15a]/55 bg-[#231811] px-3 py-1.5 font-mono text-[10px] font-semibold text-[#f5e7cf] uppercase hover:border-[#f0c784]"
              >
                <GlobeIcon className="size-3 text-[#d8863c]" />
                <span>Search Worldwide in Authors &amp; Backup →</span>
              </button>
            </div>
          ) : (
            <div className="space-y-0.5">
              {matches.map((book, idx) => {
                const isSelected = idx === selectedIndex
                return (
                  <div
                    key={book.id}
                    onMouseEnter={() => setRawSelectedIndex(idx)}
                    className={`flex items-center justify-between gap-2 rounded px-2 py-1.5 transition-colors ${
                      isSelected
                        ? "border border-[#cfa15a]/45 bg-[#201816]"
                        : "border border-transparent hover:bg-[#1a1516]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => closeAnd(() => onSelectBook(book.id))}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                    >
                      <div className="h-11 w-7.5 shrink-0 overflow-hidden rounded-xs border border-[#b69872]/25 bg-black">
                        {book.cover_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={book.cover_url} alt="" aria-hidden="true" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-mono text-[7px] text-[#cfa15a]">
                            TBA
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-display truncate text-base font-semibold text-[#f2e8d5]">
                          {book.title}
                        </div>
                        <div className="truncate text-[11px] text-[#9b907f]">
                          {book.author}
                          {book.series ? ` · ${book.series}` : ""}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-[10px] text-[#cfa15a]">
                        {formatPrediction(book.prediction)}
                      </span>
                      {onMixInCrucible && (
                        <button
                          type="button"
                          title="Mix this book in the Scrying Crucible"
                          onClick={() => closeAnd(() => onMixInCrucible(book))}
                          className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#b9a4bc]/35 bg-[#19131b] px-2 py-1 font-mono text-[9px] text-[#e7d6ea] uppercase hover:border-[#d8863c] hover:text-white"
                        >
                          <FlaskConicalIcon className="size-2.5 text-[#d8863c]" />
                          <span>Mix</span>
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
