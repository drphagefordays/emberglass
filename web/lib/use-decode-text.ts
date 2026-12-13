"use client"

import * as React from "react"
import { usePrefersReducedMotion } from "./use-reduced-motion"

// Lyrical Elven-inspired phonetic glyph pools (guaranteed full rendering in Cormorant Garamond latin-ext)
const ELVEN_VOWELS = ["á", "é", "í", "ó", "ú", "ë", "ï", "â", "ê", "î", "ô", "û", "æ", "œ"]
const ELVEN_CONSONANTS = ["l", "r", "n", "v", "m", "s", "f", "h", "ð", "þ", "ł", "ñ", "c", "g", "w", "y"]
const ELVEN_UPPER = ["Á", "É", "Í", "Ó", "Ú", "Ë", "Æ", "Ð", "Þ", "Ł", "Ñ", "L", "R", "V", "N", "S"]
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
  shown: string
  decoding: boolean
}

/**
 * Translates text left-to-right from luminous lyrical Elven script into crisp
 * English. Uses a gentle ~55ms glyph cadence so it reads like enchanted ink
 * translating on parchment rather than harsh digital static.
 */
export function useDecodeTextState(
  text: string,
  durationMs = 680,
  triggerKey?: string | number
): ElvenDecodeState {
  const reducedMotion = usePrefersReducedMotion()
  const [state, setState] = React.useState<ElvenDecodeState>({
    settled: text,
    edge: "",
    tail: "",
    shown: text,
    decoding: false,
  })

  React.useEffect(() => {
    if (reducedMotion || !text) return

    // Cap animated length on long synopses so only the opening sweep shimmers cleanly
    const animLen = Math.min(text.length, 220)
    const effectiveMs = Math.max(360, Math.min(durationMs, 1150))
    let frame = 0
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start
      const t = Math.min(1, elapsed / effectiveMs)
      // Smooth ease-out-quad progression so the opening lingers slightly in Elven before resolving
      const eased = 1 - (1 - t) * (1 - t)
      const settledCount = Math.floor(eased * animLen)
      const shimmerStep = Math.floor(elapsed / 58)

      if (t >= 1) {
        setState({ settled: text, edge: "", tail: "", shown: text, decoding: false })
        return
      }

      const settled = text.slice(0, settledCount)
      const edgeEnd = Math.min(animLen, settledCount + 3)
      let edge = ""
      for (let i = settledCount; i < edgeEnd; i++) {
        edge += pickElvenChar(text[i], i * 17 + shimmerStep * 11, true)
      }

      let tail = ""
      // Render an atmospheric Elven tail up to 28 chars ahead of the frontier, then dim translated text
      const elvenTailEnd = Math.min(animLen, edgeEnd + 28)
      for (let i = edgeEnd; i < elvenTailEnd; i++) {
        tail += pickElvenChar(text[i], i * 29 + shimmerStep * 5, false)
      }
      if (elvenTailEnd < text.length) {
        tail += text.slice(elvenTailEnd)
      }

      setState({
        settled,
        edge,
        tail,
        shown: `${settled}${edge}${tail}`,
        decoding: true,
      })
      frame = window.requestAnimationFrame(tick)
    }

    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [text, durationMs, triggerKey, reducedMotion])

  if (reducedMotion || !text) {
    return { settled: text, edge: "", tail: "", shown: text, decoding: false }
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
