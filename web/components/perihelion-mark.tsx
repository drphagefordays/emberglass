"use client"

import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"

/**
 * EMBERGLASS Brand Mark: an antique wrought-iron lantern & compass diamond
 * holding a single breathing coal-ember flame.
 */
export function PerihelionMark({ className }: { className?: string }) {
  const reducedMotion = usePrefersReducedMotion()
  return (
    <svg
      viewBox="-12 -12 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="emberglass-coal" cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="#f4d38e" />
          <stop offset="55%" stopColor="#cf7b34" />
          <stop offset="100%" stopColor="#962b33" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Compass hairline ring */}
      <circle
        cx="0"
        cy="0"
        r="9.5"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.34"
        strokeWidth="0.75"
        strokeDasharray="1.8 1.6"
      />
      {/* Wrought-iron lantern diamond frame */}
      <polygon
        points="0,-9 6.5,0 0,9 -6.5,0"
        fill="none"
        stroke="#c49e6c"
        strokeOpacity="0.82"
        strokeWidth="0.95"
      />
      {/* Breathing ember glow */}
      <circle cx="0" cy="0.5" r="4.6" fill="url(#emberglass-coal)">
        {!reducedMotion && (
          <animate
            attributeName="r"
            values="4.2;5.3;4.2"
            dur="4.2s"
            repeatCount="indefinite"
          />
        )}
      </circle>
      {/* Tallow flame tear */}
      <path d="M0,-3.3 C1.7,-1 2.2,1.6 0,3.2 C-2.2,1.6 -1.7,-1 0,-3.3 Z" fill="#e8b46d" />
    </svg>
  )
}
