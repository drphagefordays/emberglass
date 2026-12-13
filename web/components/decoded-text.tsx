"use client"

import * as React from "react"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"

interface DecodedTextProps {
  text: string
  className?: string
  durationMs?: number
  triggerKey?: string | number
}

/**
 * Candle-warmed iron-gall ink reveal (replaces cyberpunk character scrambling).
 * Uses a CSS animation keyed on triggerKey so zero synchronous setState is
 * needed inside effects.
 */
export function DecodedText({
  text,
  className,
  durationMs = 420,
  triggerKey,
}: DecodedTextProps) {
  const reducedMotion = usePrefersReducedMotion()
  const [warming, setWarming] = React.useState(false)

  React.useEffect(() => {
    if (reducedMotion) return
    const startId = window.requestAnimationFrame(() => setWarming(true))
    const endId = window.setTimeout(() => setWarming(false), Math.min(durationMs, 480))
    return () => {
      window.cancelAnimationFrame(startId)
      window.clearTimeout(endId)
    }
  }, [text, triggerKey, durationMs, reducedMotion])

  return (
    <span
      className={`decoded-text ${className ?? ""}`}
      data-decoding={warming ? "true" : undefined}
    >
      {text}
    </span>
  )
}
