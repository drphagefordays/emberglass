"use client"

import * as React from "react"
import { useDecodeTextState } from "@/lib/use-decode-text"

interface DecodedTextProps {
  text: string
  className?: string
  durationMs?: number
  triggerKey?: string | number
}

/**
 * Mysterious Elven Language Translation Modulation:
 * Sweeps left-to-right from glowing, mist-softened Elven calligraphy into
 * crisp English ink whenever a book title, synopsis, brew verdict, or mystery
 * reveal appears, keeping unread text softly veiled in mist until reached.
 */
export function DecodedText({
  text,
  className,
  durationMs = 680,
  triggerKey,
}: DecodedTextProps) {
  const { settled, edge, tail, veil, decoding } = useDecodeTextState(text, durationMs, triggerKey)

  return (
    <span
      className={`decoded-text ${className ?? ""}`}
      data-decoding={decoding ? "true" : undefined}
      aria-label={text}
    >
      <span aria-hidden={decoding ? "true" : undefined}>
        {settled}
        {decoding && edge && <span className="eg-elven-edge">{edge}</span>}
        {decoding && tail && <span className="eg-elven-tail">{tail}</span>}
        {decoding && veil && <span className="eg-elven-veil">{veil}</span>}
      </span>
    </span>
  )
}
