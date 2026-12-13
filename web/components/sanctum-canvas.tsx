"use client"

import * as React from "react"
import type { WeatherPreset } from "@/lib/tonal-profile"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"

export interface SanctumCanvasProps {
  /** Active dynamic weather & hearth preset (updates smoothly live) */
  weather: WeatherPreset
  /** When true, switches to a calm, minimal mist glow */
  still?: boolean
  /** Dominant hex accent of the spotlight book or Crucible brew */
  accentHex: string
  /** Optional secondary accent for blended Crucible flames / twilight */
  secondaryHex?: string
  /** Increment to trigger a dramatic golden-crimson spark burst & ripple */
  burstKey: number
  /** When true (Crucible view), ambient sparks & mist gently swirl toward center */
  vortexActive?: boolean
}

interface AmbientParticle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
  life: number
  maxLife: number
  kind: "primary" | "secondary" | "gold" | "silver" | "ember"
  burst?: boolean
}

interface RainStreak {
  x: number
  y: number
  len: number
  speed: number
  alpha: number
}

interface FogBank {
  x: number
  y: number
  radiusX: number
  radiusY: number
  vx: number
  baseAlpha: number
  phase: number
  layer: 0 | 1 // 0 = far mid-height mist, 1 = near low rolling fog bank
  pushX: number
  pushY: number
}

interface FireflyMote {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  phase: number
  twinkleSpeed: number
  warm: boolean
}

interface ShockwaveRing {
  x: number
  y: number
  r: number
  maxR: number
  life: number
  maxLife: number
  primary: boolean
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "")
  if (clean.length !== 6) return [216, 134, 60]
  const n = parseInt(clean, 16)
  if (Number.isNaN(n)) return [216, 134, 60]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const PUFF_SIZE = 128

function paintMistSprite(sprite: HTMLCanvasElement, rgb: string) {
  const sctx = sprite.getContext("2d")
  if (!sctx) return
  sctx.clearRect(0, 0, PUFF_SIZE, PUFF_SIZE)
  const half = PUFF_SIZE / 2
  const g = sctx.createRadialGradient(half, half, 0, half, half, half)
  g.addColorStop(0, `rgba(${rgb}, 1)`)
  g.addColorStop(0.52, `rgba(${rgb}, 0.46)`)
  g.addColorStop(1, `rgba(${rgb}, 0)`)
  sctx.fillStyle = g
  sctx.fillRect(0, 0, PUFF_SIZE, PUFF_SIZE)
}

/**
 * Silent 60fps Dynamic Reactive Backdrop, Living Fog & Weather Engine:
 *  - Pre-rendered offscreen mist puff sprites for silky 60fps rolling fog banks
 *    with proportional resize redistribution and automatic tab-visibility pause.
 *  - Interactive "Part the Fog" lantern effect around the cursor.
 *  - Expanding dual-tone Crucible / ember shockwave rings on brews & saves.
 *  - Slow-twinkling silver-gold starlight / firefly motes, gothic rain streaks,
 *    dragonfire embers, and subtle Crucible alchemy vortex.
 */
export function SanctumCanvas({
  weather,
  still = false,
  accentHex,
  secondaryHex = "#8c1d28",
  burstKey,
  vortexActive = false,
}: SanctumCanvasProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const reducedMotion = usePrefersReducedMotion()

  const pointerRef = React.useRef<{ x: number; y: number; active: boolean }>({
    x: 0.45,
    y: 0.45,
    active: false,
  })
  const burstQueueRef = React.useRef<number>(0)
  const weatherRef = React.useRef<WeatherPreset>(weather)
  const stillRef = React.useRef<boolean>(still)
  const vortexRef = React.useRef<boolean>(vortexActive)
  const accentRef = React.useRef<[number, number, number]>(hexToRgb(accentHex))
  const secondaryRef = React.useRef<[number, number, number]>(hexToRgb(secondaryHex))

  React.useEffect(() => {
    weatherRef.current = weather
  }, [weather])

  React.useEffect(() => {
    stillRef.current = still
  }, [still])

  React.useEffect(() => {
    vortexRef.current = vortexActive
  }, [vortexActive])

  React.useEffect(() => {
    accentRef.current = hexToRgb(accentHex)
  }, [accentHex])

  React.useEffect(() => {
    secondaryRef.current = hexToRgb(secondaryHex)
  }, [secondaryHex])

  React.useEffect(() => {
    if (burstKey > 0) {
      burstQueueRef.current += 1
    }
  }, [burstKey])

  React.useEffect(() => {
    if (reducedMotion) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    // Pre-rendered radial mist puff canvases (updated only when mood RGB shifts)
    const puffPrimary = document.createElement("canvas")
    puffPrimary.width = PUFF_SIZE
    puffPrimary.height = PUFF_SIZE
    const puffSecondary = document.createElement("canvas")
    puffSecondary.width = PUFF_SIZE
    puffSecondary.height = PUFF_SIZE
    let lastFogPrimaryKey = ""
    let lastFogSecondaryKey = ""

    // Seed two parallax layers of dense, mystical drifting fog banks (16 billows total)
    const fogBanks: FogBank[] = [
      ...Array.from({ length: 8 }, (_, i) => ({
        x: (width / 7) * i - 100 + Math.random() * 140,
        y: height * (0.24 + Math.random() * 0.46),
        radiusX: 280 + Math.random() * 240,
        radiusY: 165 + Math.random() * 130,
        vx: (i % 2 === 0 ? 1 : -1) * (0.14 + Math.random() * 0.18),
        baseAlpha: 0.068 + Math.random() * 0.045,
        phase: Math.random() * Math.PI * 2,
        layer: 0 as const,
        pushX: 0,
        pushY: 0,
      })),
      ...Array.from({ length: 8 }, (_, i) => ({
        x: (width / 7) * i - 80 + Math.random() * 120,
        y: height * (0.64 + Math.random() * 0.34),
        radiusX: 320 + Math.random() * 270,
        radiusY: 155 + Math.random() * 120,
        vx: (i % 2 === 0 ? -1 : 1) * (0.24 + Math.random() * 0.28),
        baseAlpha: 0.095 + Math.random() * 0.055,
        phase: Math.random() * Math.PI * 2,
        layer: 1 as const,
        pushX: 0,
        pushY: 0,
      })),
    ]

    // Seed subtle slow-twinkling silver-gold starlight & firefly motes
    const fireflies: FireflyMote[] = Array.from({ length: 30 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.86,
      vx: (Math.random() - 0.5) * 0.16,
      vy: (Math.random() - 0.5) * 0.12,
      size: 0.9 + Math.random() * 1.45,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.9 + Math.random() * 1.5,
      warm: Math.random() < 0.52,
    }))

    // Seed rain streaks (smoothly crossfaded when weather is "rain")
    const rain: RainStreak[] = Array.from({ length: 88 }, () => ({
      x: Math.random() * (width + 240),
      y: Math.random() * height,
      len: 22 + Math.random() * 38,
      speed: 7.5 + Math.random() * 8,
      alpha: 0.055 + Math.random() * 0.125,
    }))

    const shockwaves: ShockwaveRing[] = []

    const resize = () => {
      const prevW = Math.max(1, width)
      const prevH = Math.max(1, height)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      // Proportionally redistribute mist banks & fireflies so widened screens stay evenly veiled
      const sx = width / prevW
      const sy = height / prevH
      if (Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01) {
        for (const bank of fogBanks) {
          bank.x *= sx
          bank.y *= sy
        }
        for (const f of fireflies) {
          f.x *= sx
          f.y *= sy
        }
        for (const drop of rain) {
          drop.x *= sx
          drop.y *= sy
        }
      }
    }
    resize()
    window.addEventListener("resize", resize)

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true }
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true })

    // Seed ambient sparks / embers / moonlit motes
    const particles: AmbientParticle[] = []
    const spawnAmbient = (randomY = false): AmbientParticle => {
      const w = weatherRef.current
      const isMoon = w === "moonlight"
      const isDragon = w === "dragonfire"
      const isCrucible = w === "crucible"

      const kindRoll = Math.random()
      const kind: AmbientParticle["kind"] = isMoon
        ? kindRoll < 0.52
          ? "silver"
          : "secondary"
        : isCrucible
          ? kindRoll < 0.45
            ? "primary"
            : kindRoll < 0.8
              ? "secondary"
              : "gold"
          : isDragon
            ? kindRoll < 0.45
              ? "ember"
              : kindRoll < 0.78
                ? "gold"
                : "secondary"
            : kindRoll < 0.55
              ? "gold"
              : "ember"

      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : isMoon ? Math.random() * height : height + Math.random() * 70,
        vx: (Math.random() - 0.5) * (isDragon ? 0.65 : isMoon ? 0.35 : 0.42),
        vy: isMoon
          ? -(0.14 + Math.random() * 0.34)
          : isDragon
            ? -(0.65 + Math.random() * 1.35)
            : -(0.28 + Math.random() * 0.68),
        size: isDragon ? 1.3 + Math.random() * 2.8 : 1.1 + Math.random() * 2.1,
        alpha: isDragon ? 0.38 + Math.random() * 0.58 : 0.24 + Math.random() * 0.52,
        life: 0,
        maxLife: 170 + Math.random() * 230,
        kind,
      }
    }

    const baseTargetCount = 54
    for (let i = 0; i < baseTargetCount; i++) particles.push(spawnAmbient(true))

    const spawnBurst = () => {
      const isVortex = vortexRef.current
      const originX = isVortex ? width * 0.5 : width * 0.36
      const originY = isVortex ? height * 0.42 : height * 0.44

      // Dual-tone expanding alchemical shockwave rings (especially dramatic in Crucible mode)
      shockwaves.push(
        {
          x: originX,
          y: originY,
          r: isVortex ? 48 : 34,
          maxR: isVortex ? 320 : 230,
          life: 0,
          maxLife: 48,
          primary: true,
        },
        {
          x: originX,
          y: originY,
          r: isVortex ? 24 : 18,
          maxR: isVortex ? 240 : 170,
          life: 0,
          maxLife: 56,
          primary: false,
        }
      )

      for (let i = 0; i < 48; i++) {
        const angle = Math.random() * Math.PI * 2
        const speed = 1.8 + Math.random() * 5.8
        particles.push({
          x: originX + (Math.random() - 0.5) * 34,
          y: originY + (Math.random() - 0.5) * 34,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          size: 1.5 + Math.random() * 3.1,
          alpha: 0.95,
          life: 0,
          maxLife: 54 + Math.random() * 56,
          kind: i % 3 === 0 ? "primary" : i % 3 === 1 ? "gold" : "secondary",
          burst: true,
        })
      }
    }

    let rafId = 0
    let paused = document.visibilityState === "hidden"
    let t = 0
    let rainOpacity = weatherRef.current === "rain" ? 1 : 0
    let curR = accentRef.current[0]
    let curG = accentRef.current[1]
    let curB = accentRef.current[2]
    let secR = secondaryRef.current[0]
    let secG = secondaryRef.current[1]
    let secB = secondaryRef.current[2]

    const draw = () => {
      if (paused) return
      t += 0.016
      ctx.clearRect(0, 0, width, height)

      const w = weatherRef.current
      const isStill = stillRef.current
      const isVortex = vortexRef.current

      // Smoothly crossfade primary & secondary ambient light hues
      curR += (accentRef.current[0] - curR) * 0.045
      curG += (accentRef.current[1] - curG) * 0.045
      curB += (accentRef.current[2] - curB) * 0.045
      secR += (secondaryRef.current[0] - secR) * 0.045
      secG += (secondaryRef.current[1] - secG) * 0.045
      secB += (secondaryRef.current[2] - secB) * 0.045

      const targetRain = !isStill && w === "rain" ? 1 : 0
      rainOpacity += (targetRain - rainOpacity) * 0.05

      while (burstQueueRef.current > 0) {
        burstQueueRef.current -= 1
        spawnBurst()
      }

      // 1. Volumetric breathing focal hearth / crucible glow
      const flickerSpeed = w === "dragonfire" || w === "crucible" ? 3.2 : 2.1
      const flicker = isStill
        ? 0.85
        : 0.86 + Math.sin(t * flickerSpeed) * 0.075 + Math.sin(t * (flickerSpeed * 2.4)) * 0.045

      const focusX = isVortex ? width * 0.5 : width * 0.34
      const focusY = isVortex ? height * 0.42 : height * 0.45
      const auraR = Math.max(width, height) * (w === "dragonfire" || isVortex ? 0.54 : 0.48)
      const auraStrength = isStill ? 0.09 : w === "dragonfire" || isVortex ? 0.22 : 0.17

      const mainAura = ctx.createRadialGradient(focusX, focusY, 10, focusX, focusY, auraR)
      mainAura.addColorStop(
        0,
        `rgba(${Math.round(curR)}, ${Math.round(curG)}, ${Math.round(curB)}, ${(auraStrength * flicker).toFixed(3)})`
      )
      mainAura.addColorStop(
        0.44,
        `rgba(${Math.round(secR)}, ${Math.round(secG)}, ${Math.round(secB)}, ${(0.085 * flicker).toFixed(3)})`
      )
      mainAura.addColorStop(1, "rgba(7, 7, 9, 0)")
      ctx.fillStyle = mainAura
      ctx.fillRect(0, 0, width, height)

      // Counter-corner ambient twilight fill
      const rimX = isVortex ? width * 0.5 : width * 0.84
      const rimY = isVortex ? height * 0.88 : height * 0.18
      const rimAura = ctx.createRadialGradient(rimX, rimY, 8, rimX, rimY, Math.max(width, height) * 0.42)
      rimAura.addColorStop(
        0,
        `rgba(${Math.round(secR)}, ${Math.round(secG)}, ${Math.round(secB)}, ${(0.08 * flicker).toFixed(3)})`
      )
      rimAura.addColorStop(1, "rgba(7, 7, 9, 0)")
      ctx.fillStyle = rimAura
      ctx.fillRect(0, 0, width, height)

      // 2. Layered Living Parallax Fog & Rolling Mist (cached offscreen puff sprites)
      const q = (v: number) => Math.round(v / 4) * 4
      const fogRgb =
        w === "rain"
          ? "128, 146, 178"
          : w === "moonlight"
            ? "166, 134, 178"
            : w === "crucible"
              ? `${q((curR + 135) / 2)}, ${q((curG + 125) / 2)}, ${q((curB + 160) / 2)}`
              : w === "dragonfire"
                ? "198, 114, 56"
                : "184, 134, 82"

      const fogSecondaryRgb =
        w === "rain"
          ? "76, 94, 126"
          : w === "moonlight"
            ? "116, 68, 114"
            : w === "crucible"
              ? `${q(secR)}, ${q(secG)}, ${q(secB)}`
              : "126, 62, 34"

      if (fogRgb !== lastFogPrimaryKey) {
        lastFogPrimaryKey = fogRgb
        paintMistSprite(puffPrimary, fogRgb)
      }
      if (fogSecondaryRgb !== lastFogSecondaryKey) {
        lastFogSecondaryKey = fogSecondaryRgb
        paintMistSprite(puffSecondary, fogSecondaryRgb)
      }

      const fogScale = isStill ? 0.42 : 1
      const px = pointerRef.current.x
      const py = pointerRef.current.y
      const pointerOn = pointerRef.current.active

      for (const bank of fogBanks) {
        if (!isStill) {
          bank.x += bank.vx * (isVortex ? 1.25 : 1)
          if (bank.x < -bank.radiusX * 1.1) bank.x = width + bank.radiusX * 0.9
          if (bank.x > width + bank.radiusX * 1.1) bank.x = -bank.radiusX * 0.9
        }

        const bobY = bank.y + Math.sin(t * (bank.layer === 0 ? 0.34 : 0.48) + bank.phase) * 24

        // "Part the Fog": cursor lantern gently pushes away & thins nearby mist banks
        let lanternThin = 1
        if (pointerOn) {
          const dx = bank.x + bank.pushX - px
          const dy = bobY + bank.pushY - py
          const dist = Math.hypot(dx, dy)
          const clearR = 320
          if (dist < clearR && dist > 1) {
            const proximity = 1 - dist / clearR
            lanternThin = 1 - proximity * 0.72
            bank.pushX += (dx / dist) * proximity * 2.1
            bank.pushY += (dy / dist) * proximity * 1.2
          }
        }
        bank.pushX *= 0.955
        bank.pushY *= 0.955

        const drawX = bank.x + bank.pushX
        const drawY = bobY + bank.pushY
        const a = bank.baseAlpha * fogScale * lanternThin * flicker
        const sprite = bank.layer === 1 ? puffPrimary : puffSecondary

        ctx.globalAlpha = Math.max(0, Math.min(1, a))
        ctx.drawImage(
          sprite,
          drawX - bank.radiusX,
          drawY - bank.radiusY,
          bank.radiusX * 2,
          bank.radiusY * 2
        )
      }
      ctx.globalAlpha = 1

      // Ground-hugging dark-fantasy mist shelf along the bottom edge
      const lowMist = ctx.createLinearGradient(0, height * 0.64, 0, height)
      lowMist.addColorStop(0, "rgba(0, 0, 0, 0)")
      lowMist.addColorStop(0.65, `rgba(${fogRgb}, ${(0.068 * fogScale * flicker).toFixed(4)})`)
      lowMist.addColorStop(1, `rgba(${fogSecondaryRgb}, ${(0.14 * fogScale * flicker).toFixed(4)})`)
      ctx.fillStyle = lowMist
      ctx.fillRect(0, height * 0.64, width, height * 0.36)

      // 2.5 Expanding Crucible / Burst Alchemical Shockwave Rings
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i]
        sw.life += 1
        const prog = sw.life / sw.maxLife
        if (prog >= 1) {
          shockwaves.splice(i, 1)
          continue
        }
        const ease = 1 - Math.pow(1 - prog, 3)
        const radius = sw.r + (sw.maxR - sw.r) * ease
        const alpha = (1 - prog) * (sw.primary ? 0.42 : 0.28)
        const rgb = sw.primary
          ? `${Math.round(curR)}, ${Math.round(curG)}, ${Math.round(curB)}`
          : `${Math.round(secR)}, ${Math.round(secG)}, ${Math.round(secB)}`

        ctx.save()
        ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`
        ctx.lineWidth = Math.max(0.8, 3.2 * (1 - prog))
        ctx.beginPath()
        ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      // 3. Slow-Twinkling Silver-Gold Firefly & Starlight Motes in the Mist
      for (const f of fireflies) {
        if (!isStill) {
          f.x += f.vx + Math.sin(t * 0.4 + f.phase) * 0.08
          f.y += f.vy + Math.cos(t * 0.35 + f.phase) * 0.06
          if (f.x < -20) f.x = width + 20
          if (f.x > width + 20) f.x = -20
          if (f.y < -20) f.y = height * 0.86
          if (f.y > height * 0.9) f.y = 10
        }
        const twinkle = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(t * f.twinkleSpeed + f.phase))
        const alpha = twinkle * (isStill ? 0.3 : 0.62)
        const rgb = f.warm ? "246, 206, 134" : "210, 208, 236"

        ctx.fillStyle = `rgba(${rgb}, ${(alpha * 0.26).toFixed(3)})`
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.size * 3.1, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2)
        ctx.fill()
      }

      // 4. Cursor Warm Brass Lantern Pool (cuts warmly through the mist)
      if (pointerOn) {
        const cursorGlow = ctx.createRadialGradient(px, py, 0, px, py, 290)
        cursorGlow.addColorStop(
          0,
          `rgba(${Math.round((curR + 245) / 2)}, ${Math.round((curG + 178) / 2)}, ${Math.round((curB + 95) / 2)}, ${(0.125 * flicker).toFixed(3)})`
        )
        cursorGlow.addColorStop(0.48, `rgba(${Math.round(curR)}, ${Math.round(curG)}, ${Math.round(curB)}, 0.036)`)
        cursorGlow.addColorStop(1, "rgba(0, 0, 0, 0)")
        ctx.fillStyle = cursorGlow
        ctx.fillRect(0, 0, width, height)
      }

      // 5. Rain-Streaked Gothic Glass (crossfades smoothly when active)
      if (rainOpacity > 0.015) {
        ctx.lineWidth = 1.05
        for (const drop of rain) {
          drop.x -= drop.speed * 0.25
          drop.y += drop.speed
          if (drop.y > height + 44 || drop.x < -44) {
            drop.x = Math.random() * (width + 200)
            drop.y = -32 - Math.random() * 90
          }
          ctx.strokeStyle = `rgba(182, 204, 224, ${(drop.alpha * rainOpacity).toFixed(3)})`
          ctx.beginPath()
          ctx.moveTo(drop.x, drop.y)
          ctx.lineTo(drop.x - drop.len * 0.25, drop.y + drop.len)
          ctx.stroke()
        }
      }

      // 6. Living embers, moonlit sparks, cozy dust motes, or swirling Crucible vortex
      const activeTarget = isStill ? 16 : w === "dragonfire" || isVortex ? 66 : 42
      const vortexX = width * 0.5
      const vortexY = height * 0.42

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.life += 1

        if (isVortex && !p.burst) {
          const dx = vortexX - p.x
          const dy = vortexY - p.y
          const dist = Math.hypot(dx, dy) + 1
          if (dist > 70 && dist < 540) {
            p.vx += (-dy / dist) * 0.026 + (dx / dist) * 0.013
            p.vy += (dx / dist) * 0.026 + (dy / dist) * 0.013
          } else {
            p.vx += Math.sin(t * 1.6 + i) * 0.014
          }
        } else {
          p.vx += Math.sin(t * 1.45 + i * 0.7) * (w === "dragonfire" ? 0.02 : 0.012)
        }

        if (pointerOn) {
          const dx = p.x - px
          const dy = p.y - py
          const dist2 = dx * dx + dy * dy
          if (dist2 < 22000 && dist2 > 25) {
            const force = 0.09 / Math.sqrt(dist2)
            p.vx += dx * force
            p.vy += dy * force
          }
        }

        p.vx *= 0.982
        if (p.burst) p.vy *= 0.985
        p.x += p.vx
        p.y += p.vy

        const progress = p.life / p.maxLife
        const fade = progress < 0.14 ? progress / 0.14 : Math.max(0, 1 - (progress - 0.14) / 0.86)
        const a = p.alpha * fade * (isStill && !p.burst ? 0.55 : 1)

        if (p.life >= p.maxLife || p.y < -50 || p.x < -60 || p.x > width + 60) {
          if (particles.length > activeTarget) {
            particles.splice(i, 1)
          } else {
            particles[i] = spawnAmbient(false)
          }
          continue
        }

        const rgb =
          p.kind === "primary"
            ? `${Math.round(curR)}, ${Math.round(curG)}, ${Math.round(curB)}`
            : p.kind === "secondary"
              ? `${Math.round(secR)}, ${Math.round(secG)}, ${Math.round(secB)}`
              : p.kind === "gold"
                ? "246, 202, 122"
                : p.kind === "silver"
                  ? "212, 198, 226"
                  : "234, 134, 58"

        ctx.fillStyle = `rgba(${rgb}, ${a.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()

        if (p.size > 2.0 && a > 0.28) {
          ctx.fillStyle = `rgba(${rgb}, ${(a * 0.24).toFixed(3)})`
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size * 2.6, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      if (particles.length < activeTarget && Math.random() < 0.35) {
        particles.push(spawnAmbient(false))
      }

      rafId = window.requestAnimationFrame(draw)
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        paused = true
        window.cancelAnimationFrame(rafId)
      } else if (paused) {
        paused = false
        rafId = window.requestAnimationFrame(draw)
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange)

    if (!paused) {
      rafId = window.requestAnimationFrame(draw)
    }

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener("resize", resize)
      window.removeEventListener("pointermove", onPointerMove)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [reducedMotion])

  if (reducedMotion) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1]"
    />
  )
}
