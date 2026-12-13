"use client"

import * as React from "react"
import {
  AwardIcon,
  BellIcon,
  CalendarClockIcon,
  CheckCheckIcon,
  SparklesIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  UserIcon,
  XIcon,
} from "lucide-react"
import type { Author, ScoredBook } from "@/lib/types"
import {
  awardInfo,
  awardSeason,
  groupHonorAlertsByBook,
  honorStageLabel,
  isWin,
  type BookHonorAlertGroup,
  type HonorAlert,
} from "@/lib/honors"
import {
  isFollowed,
  makeAuthorResolver,
  seriesOf,
  type FollowAlert,
  type FollowState,
} from "@/lib/follows"
import { formatRelativeDate } from "@/lib/scoring"

export type EmberglassAlertTab = "awards" | "following"

export interface AwardWatchDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tab: EmberglassAlertTab
  onTabChange: (tab: EmberglassAlertTab) => void
  alerts: HonorAlert[]
  seenHonorKeys: Set<string>
  followAlerts: FollowAlert[]
  follows: FollowState
  books: ScoredBook[]
  authors: Author[]
  todayIso: string | null
  onOpenBookFromHonor: (bookId: string, keys: string[]) => void
  onMarkAllHonorsRead: () => void
  onOpenBookFromFollow: (bookId: string, alertKey?: string) => void
  onMarkAllFollowsRead: () => void
  onToggleFollowAuthor: (authorId: string) => void
  onToggleFollowSeries: (seriesName: string) => void
}

export function AwardWatchDrawer({
  open,
  onOpenChange,
  tab,
  onTabChange,
  alerts,
  seenHonorKeys,
  followAlerts,
  follows,
  books,
  authors,
  todayIso,
  onOpenBookFromHonor,
  onMarkAllHonorsRead,
  onOpenBookFromFollow,
  onMarkAllFollowsRead,
  onToggleFollowAuthor,
  onToggleFollowSeries,
}: AwardWatchDrawerProps) {
  React.useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, onOpenChange])

  const unreadHonors = React.useMemo(
    () => alerts.filter((a) => !seenHonorKeys.has(a.key)),
    [alerts, seenHonorKeys]
  )
  const earlierHonors = React.useMemo(
    () => alerts.filter((a) => seenHonorKeys.has(a.key)),
    [alerts, seenHonorKeys]
  )
  const unreadGroups = React.useMemo(() => groupHonorAlertsByBook(unreadHonors), [unreadHonors])
  const earlierGroups = React.useMemo(() => groupHonorAlertsByBook(earlierHonors), [earlierHonors])

  const seenFollowKeys = React.useMemo(() => new Set(follows.seen), [follows.seen])
  const unreadFollows = React.useMemo(
    () => followAlerts.filter((a) => !seenFollowKeys.has(a.key)),
    [followAlerts, seenFollowKeys]
  )
  const earlierFollows = React.useMemo(
    () => followAlerts.filter((a) => seenFollowKeys.has(a.key)),
    [followAlerts, seenFollowKeys]
  )

  const upcomingSeason = React.useMemo(
    () => (todayIso ? awardSeason(todayIso, 12).slice(0, 6) : []),
    [todayIso]
  )

  const followedAuthors = React.useMemo(
    () => authors.filter((a) => follows.authors[a.id]),
    [authors, follows.authors]
  )
  const followedSeries = React.useMemo(() => Object.values(follows.series), [follows.series])

  const upcomingFollowedBooks = React.useMemo(() => {
    const resolve = makeAuthorResolver(books, authors)
    return books
      .filter(
        (b) =>
          isFollowed(b, follows, resolve, books) &&
          (b.days_until_release === null || b.days_until_release >= 0)
      )
      .sort((a, b) => (a.release_date || "9999").localeCompare(b.release_date || "9999"))
      .slice(0, 8)
  }, [books, authors, follows])

  const wins = alerts.filter((a) => isWin(a.honor)).length
  const nominations = alerts.length - wins

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Emberglass Award Watch & Following Alerts"
      className="fixed inset-0 z-80 flex justify-end bg-black/65 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false)
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#cfa15a]/35 bg-[#0e0b0c] text-[#f3e8d6] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#b69872]/20 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-[#cfa15a] uppercase">
              <BellIcon className="size-3.5 text-[#d8863c]" />
              <span>Sanctum Herald</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-semibold text-[#f8eedb]">
              {tab === "following" ? "Following Updates" : "Award Watch"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#a69b89]">
              {tab === "following"
                ? "New releases, announcements, and publication date shifts from your followed authors & series."
                : "Wins, shortlists, and finalists across World Fantasy, Hugo, Nebula, Edgar, Agatha, CWA Dagger, and Mythopoeic prizes."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close alerts"
            className="cursor-pointer rounded border border-[#b69872]/25 p-1.5 text-[#a69b89] transition-colors hover:border-[#cfa15a] hover:text-white"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        {/* Channel Switcher */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-[#b69872]/15 bg-[#120e10] px-6 py-3">
          <button
            type="button"
            onClick={() => onTabChange("awards")}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border px-3 py-1.5 font-mono text-[10.5px] font-semibold tracking-wider uppercase transition-colors ${
              tab === "awards"
                ? "border-[#d8863c]/75 bg-[#291911] text-[#f9ebd4]"
                : "border-[#b69872]/20 bg-transparent text-[#9b907f] hover:text-[#ece3d2]"
            }`}
          >
            <AwardIcon className="size-3.5 text-[#cfa15a]" />
            <span>Awards{unreadGroups.length > 0 ? ` · ${unreadGroups.length}` : ""}</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange("following")}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border px-3 py-1.5 font-mono text-[10.5px] font-semibold tracking-wider uppercase transition-colors ${
              tab === "following"
                ? "border-[#d8863c]/75 bg-[#291911] text-[#f9ebd4]"
                : "border-[#b69872]/20 bg-transparent text-[#9b907f] hover:text-[#ece3d2]"
            }`}
          >
            <SparklesIcon className="size-3.5 text-[#d8863c]" />
            <span>Following{unreadFollows.length > 0 ? ` · ${unreadFollows.length}` : ""}</span>
          </button>
        </div>

        {/* Main Scrollable Content */}
        {tab === "awards" ? (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-4">
            {/* Summary Strip */}
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cfa15a]/50 bg-[#251a10] px-2.5 py-0.5 text-[#f4d799]">
                <AwardIcon className="size-3 text-[#f0c784]" />
                {wins} won
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8c1d28]/55 bg-[#241013] px-2.5 py-0.5 text-[#efc7cc]">
                <SparklesIcon className="size-3 text-[#d8863c]" />
                {nominations} nominated
              </span>
              {unreadGroups.length > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllHonorsRead}
                  className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded border border-[#b69872]/28 px-2 py-0.5 text-[10px] text-[#dfd4c2] hover:border-[#cfa15a] hover:text-white"
                >
                  <CheckCheckIcon className="size-3" />
                  Mark all read
                </button>
              )}
            </div>

            {alerts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#b69872]/28 bg-[#120e10] p-6 text-center text-xs text-[#9b907f]">
                <AwardIcon className="mx-auto mb-2 size-5 text-[#cfa15a]" />
                <p className="font-medium text-[#e5dac6]">No recorded honors on your current shelves yet</p>
                <p className="mt-1 leading-relaxed">
                  As World Fantasy, Hugo, Nebula, Edgar, Agatha, CWA Dagger, and Mythopoeic ballots land, awards for
                  your tracked volumes appear here automatically.
                </p>
              </div>
            ) : (
              <>
                {unreadGroups.length > 0 && (
                  <HonorGroupList
                    title="New"
                    groups={unreadGroups}
                    unread
                    onOpenBook={onOpenBookFromHonor}
                  />
                )}
                {earlierGroups.length > 0 && (
                  <HonorGroupList
                    title="Earlier"
                    groups={earlierGroups}
                    onOpenBook={onOpenBookFromHonor}
                  />
                )}
              </>
            )}

            {/* Upcoming Fantasy & Mystery Award Season */}
            {upcomingSeason.length > 0 && (
              <section className="space-y-2 border-t border-[#b69872]/15 pt-4">
                <h3 className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-[#cfa15a] uppercase">
                  <CalendarClockIcon className="size-3.5" />
                  <span>Upcoming Award Season</span>
                </h3>
                <ul className="space-y-1.5">
                  {upcomingSeason.map((entry) => (
                    <li
                      key={entry.key}
                      className="flex items-center justify-between gap-2 rounded border border-[#b69872]/18 bg-[#141011] px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-[#ece3d2]">{entry.label}</span>
                      <span className="shrink-0 font-mono text-[10px] text-[#9b907f]">
                        {entry.events.map((e) => `${e.kind} ${e.month}`).join(" · ")}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-4">
            {followedAuthors.length === 0 && followedSeries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#b69872]/28 bg-[#120e10] p-6 text-center text-xs text-[#9b907f]">
                <BellIcon className="mx-auto mb-2 size-5 text-[#cfa15a]" />
                <p className="font-medium text-[#e5dac6]">Not following any authors or series yet</p>
                <p className="mt-1 leading-relaxed">
                  Follow authors from Authors &amp; Backup or any book spread to track newly announced releases and date
                  shifts.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-mono text-[10px] tracking-[0.16em] text-[#cfa15a] uppercase">
                    New · {unreadFollows.length}
                  </h3>
                  {unreadFollows.length > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllFollowsRead}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#b69872]/28 px-2 py-0.5 font-mono text-[10px] text-[#dfd4c2] hover:border-[#cfa15a] hover:text-white"
                    >
                      <CheckCheckIcon className="size-3" />
                      Mark all read
                    </button>
                  )}
                </div>

                {unreadFollows.length === 0 ? (
                  <p className="text-xs text-[#9b907f]">
                    All caught up — no new release announcements or date shifts since your last visit.
                  </p>
                ) : (
                  <FollowAlertList alerts={unreadFollows} unread onOpenBook={onOpenBookFromFollow} />
                )}

                {upcomingFollowedBooks.length > 0 && (
                  <section className="space-y-2 border-t border-[#b69872]/15 pt-4">
                    <h3 className="font-mono text-[10px] tracking-[0.16em] text-[#cfa15a] uppercase">
                      Next From Your Followed Roster
                    </h3>
                    <ul className="space-y-1.5">
                      {upcomingFollowedBooks.map((b) => {
                        const s = seriesOf(b, books)
                        return (
                          <li key={b.id}>
                            <button
                              type="button"
                              onClick={() => onOpenBookFromFollow(b.id)}
                              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded border border-[#b69872]/18 bg-[#141011] px-3 py-2 text-left text-xs transition-colors hover:border-[#cfa15a]/50 hover:bg-[#1c1513]"
                            >
                              <span className="min-w-0 flex-1 truncate">
                                <span className="font-medium text-[#f3e8d6]">{b.title}</span>
                                <span className="text-[#9b907f]">
                                  {s ? ` · ${s.name}${s.number ? ` #${s.number}` : ""}` : ` · ${b.author}`}
                                </span>
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-[#cfa15a]">
                                {b.release_date || "TBA"}
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                )}

                <section className="space-y-2 border-t border-[#b69872]/15 pt-4">
                  <h3 className="font-mono text-[10px] tracking-[0.16em] text-[#9b907f] uppercase">
                    Following · {followedAuthors.length + followedSeries.length}
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {followedAuthors.map((a) => (
                      <span
                        key={a.id}
                        className="inline-flex items-center gap-1 rounded-full border border-[#cfa15a]/35 bg-[#191311] py-0.5 pr-1 pl-2.5 text-[11px] text-[#e8d9be]"
                      >
                        <UserIcon className="size-3 text-[#cfa15a]" />
                        <span>{a.name}</span>
                        <button
                          type="button"
                          onClick={() => onToggleFollowAuthor(a.id)}
                          aria-label={`Unfollow ${a.name}`}
                          className="cursor-pointer rounded-full p-0.5 text-[#9b907f] hover:text-white"
                        >
                          <XIcon className="size-3" />
                        </button>
                      </span>
                    ))}
                    {followedSeries.map((s) => (
                      <span
                        key={s.name}
                        className="inline-flex items-center gap-1 rounded-full border border-[#d8863c]/40 bg-[#211510] py-0.5 pr-1 pl-2.5 text-[11px] text-[#f3d39b]"
                      >
                        <SparklesIcon className="size-3 text-[#d8863c]" />
                        <span>{s.name}</span>
                        <button
                          type="button"
                          onClick={() => onToggleFollowSeries(s.name)}
                          aria-label={`Unfollow ${s.name}`}
                          className="cursor-pointer rounded-full p-0.5 text-[#9b907f] hover:text-white"
                        >
                          <XIcon className="size-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </section>

                {earlierFollows.length > 0 && (
                  <FollowAlertList title="Earlier" alerts={earlierFollows} onOpenBook={onOpenBookFromFollow} />
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function HonorGroupList({
  title,
  groups,
  unread = false,
  onOpenBook,
}: {
  title: string
  groups: BookHonorAlertGroup[]
  unread?: boolean
  onOpenBook: (bookId: string, keys: string[]) => void
}) {
  return (
    <section className="space-y-2">
      <h3 className="font-mono text-[10px] tracking-[0.16em] text-[#9b907f] uppercase">
        {title} · {groups.length}
      </h3>
      <ul className="space-y-2">
        {groups.map((g) => (
          <li key={g.book.id}>
            <button
              type="button"
              onClick={() => onOpenBook(g.book.id, g.keys)}
              className={`flex w-full cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors ${
                unread
                  ? "border-[#d8863c]/55 bg-[#20150f] hover:border-[#f0c784]"
                  : "border-[#b69872]/20 bg-[#141011] hover:border-[#cfa15a]/50 hover:bg-[#1a1414]"
              }`}
            >
              <span
                className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border ${
                  g.hasWin
                    ? "border-[#cfa15a]/65 bg-[#2b1d10] text-[#f3cf85]"
                    : "border-[#8c1d28]/65 bg-[#241013] text-[#e89ea6]"
                }`}
              >
                <AwardIcon className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-sm font-semibold text-[#f8eedb]">
                  {g.book.title}
                </span>
                <span className="block truncate text-xs text-[#9b907f]">{g.book.author}</span>
                <span className="mt-1.5 flex flex-col gap-1">
                  {g.alerts.map((a) => {
                    const won = isWin(a.honor)
                    return (
                      <span key={a.key} className="block text-xs text-[#dfd4c2]">
                        <span className={won ? "font-semibold text-[#f0c784]" : "font-semibold text-[#e69ca4]"}>
                          {won ? "Won" : honorStageLabel(a.honor)}
                        </span>{" "}
                        {awardInfo(a.honor.award).label}
                        {a.honor.category ? ` · ${a.honor.category}` : ""}
                        {a.honor.year ? ` · ${a.honor.year}` : ""}
                      </span>
                    )
                  })}
                </span>
              </span>
              {g.date && (
                <span className="shrink-0 font-mono text-[10px] text-[#8d8374]">{g.date.slice(5)}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function FollowAlertList({
  title,
  alerts,
  unread = false,
  onOpenBook,
}: {
  title?: string
  alerts: FollowAlert[]
  unread?: boolean
  onOpenBook: (bookId: string, alertKey?: string) => void
}) {
  return (
    <section className="space-y-2">
      {title && (
        <h3 className="font-mono text-[10px] tracking-[0.16em] text-[#9b907f] uppercase">
          {title} · {alerts.length}
        </h3>
      )}
      <ul className="space-y-2">
        {alerts.map((a) => {
          const Icon =
            a.kind === "slipped" ? TrendingDownIcon : a.kind === "moved-up" ? TrendingUpIcon : SparklesIcon
          return (
            <li key={a.key}>
              <button
                type="button"
                onClick={() => onOpenBook(a.book.id, a.key)}
                className={`flex w-full cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                  unread
                    ? "border-[#d8863c]/55 bg-[#20150f] hover:border-[#f0c784]"
                    : "border-[#b69872]/20 bg-[#141011] hover:border-[#cfa15a]/50 hover:bg-[#1a1414]"
                }`}
              >
                <Icon className="mt-0.5 size-4 shrink-0 text-[#cfa15a]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-[#f5ebd8]">{a.book.title}</span>
                  <span className="block truncate text-xs text-[#9b907f]">via {a.via}</span>
                  <span className="mt-1 block font-mono text-[10.5px] text-[#dfd4c2]">
                    {a.kind === "announced"
                      ? `New announcement · ${formatRelativeDate(null, a.to)}`
                      : a.kind === "slipped"
                        ? `Slipped${a.shiftDays ? ` ${a.shiftDays}d` : ""}: ${a.from} → ${a.to}`
                        : a.kind === "moved-up"
                          ? `Moved up${a.shiftDays ? ` ${Math.abs(a.shiftDays)}d` : ""}: ${a.from} → ${a.to}`
                          : `Release date set: ${a.to}`}
                  </span>
                </span>
                {a.date && (
                  <span className="shrink-0 font-mono text-[10px] text-[#8d8374]">{a.date.slice(5)}</span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
