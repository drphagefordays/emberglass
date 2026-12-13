"use client"

import * as React from "react"
import { usePrefersReducedMotion } from "./use-reduced-motion"

// Lyrical Elven-inspired glyph pools strictly within Latin-1 / Uncial Antiqua + Cormorant Garamond
// metrics so characters never trigger mid-word font fallback jitter.
const ELVEN_VOWELS = ["á", "é", "í", "ó", "ú", "ë", "ï", "â", "ê", "î", "ô", "û", "æ", "œ"]
const ELVEN_CONSONANTS = ["l", "r", "n", "v", "m", "s", "f", "h", "ñ", "c", "g", "w", "y", "d", "t"]
const ELVEN_UPPER = ["Á", "É", "Í", "Ó", "Ú", "Ë", "Æ", "Ñ", "L", "R", "V", "N", "S", "M", "F"]
const ASTRAL_MARKS = ["✧", "✦", "⟡"]

const VOWEL_RE = /[aeiouyAEIOUY]/
const PRESERVE_RE = /[\s.,:;!?'"()[\]—–\-·/\\0-9]/

function pickElvenChar(sourceChar: string, seed: number, isFrontier: boolean): string {
  if (PRESERVE_RE.test(sourceChar)) return sourceChar
  if (isFrontier && seed % 7 === 0) {
    return ASTRAL_MARKS[seed % ASTRAL_MARKS.length]
  }
  if (sourceChar >= "A" && sourceChar <= "Z") {
    return ELVEN_UPPER[seed % ELVEN_UPPER.length]
  }
  if (VOWEL_RE.test(sourceChar)) {
    return ELVEN_VOWELS[seed % ELVEN_VOWELS.length]
  }
  return ELVEN_CONSONANTS[seed % ELVEN_CONSONANTS.length]
}

export interface ElvenDecodeState {
  settled: string
  edge: string
  tail: string
  veil: string
  shown: string
  decoding: boolean
}

function buildFrame(
  text: string,
  settledCount: number,
  animLen: number,
  shimmerStep: number
): ElvenDecodeState {
  const settled = text.slice(0, settledCount)
  const edgeEnd = Math.min(animLen, settledCount + 3)
  let edge = ""
  for (let i = settledCount; i < edgeEnd; i++) {
    edge += pickElvenChar(text[i], i * 17 + shimmerStep * 11, true)
  }

  let tail = ""
  const elvenTailEnd = Math.min(animLen, edgeEnd + 28)
  for (let i = edgeEnd; i < elvenTailEnd; i++) {
    tail += pickElvenChar(text[i], i * 29 + shimmerStep * 5, false)
  }

  // Remaining text past the Elven shimmer frontier stays softly mist-veiled until reached
  const veil = elvenTailEnd < text.length ? text.slice(elvenTailEnd) : ""

  return {
    settled,
    edge,
    tail,
    veil,
    shown: `${settled}${edge}${tail}${veil}`,
    decoding: true,
  }
}

/**
 * Translates text left-to-right from luminous lyrical Elven calligraphy into
 * crisp English ink. Uses a gentle ~58ms cadence, mist-veils unread text past
 * the shimmer wave, and prevents 1-frame English flashes on book switches.
 */
export function useDecodeTextState(
  text: string,
  durationMs = 680,
  triggerKey?: string | number
): ElvenDecodeState {
  const reducedMotion = usePrefersReducedMotion()
  const sig = `${triggerKey ?? ""}::${text}`

  const [state, setState] = React.useState<ElvenDecodeState & { sig: string; hydrated: boolean }>(() => ({
    sig,
    hydrated: false,
    settled: text,
    edge: "",
    tail: "",
    veil: "",
    shown: text,
    decoding: false,
  }))

  React.useEffect(() => {
    if (reducedMotion || !text) return

    const animLen = Math.min(text.length, 220)
    const effectiveMs = Math.max(360, Math.min(durationMs, 1150))
    let frame = 0
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start
      const t = Math.min(1, elapsed / effectiveMs)
      const eased = 1 - (1 - t) * (1 - t)
      const settledCount = Math.floor(eased * animLen)
      const shimmerStep = Math.floor(elapsed / 58)

      if (t >= 1) {
        setState({
          sig,
          hydrated: true,
          settled: text,
          edge: "",
          tail: "",
          veil: "",
          shown: text,
          decoding: false,
        })
        return
      }

      setState({
        sig,
        hydrated: true,
        ...buildFrame(text, settledCount, animLen, shimmerStep),
      })
      frame = window.requestAnimationFrame(tick)
    }

    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [sig, text, durationMs, reducedMotion])

  if (reducedMotion || !text) {
    return { settled: text, edge: "", tail: "", veil: "", shown: text, decoding: false }
  }

  // On client-side swaps between books/brews, render frame-0 Elven immediately
  // so there is zero 1-frame flash of settled English before rAF begins.
  if (state.hydrated && state.sig !== sig) {
    return buildFrame(text, 0, Math.min(text.length, 220), 0)
  }

  return state
}

/**
 * Backwards-compatible hook returning only the currently visible string.
 */
export function useDecodeText(
  text: string,
  durationMs = 680,
  triggerKey?: string | number
): string {
  return useDecodeTextState(text, durationMs, triggerKey).shown
}
