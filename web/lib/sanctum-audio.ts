/*
 * Optional synthesized chiaroscuro bookshop foley via Web Audio API.
 * Zero external audio assets, zero network calls, strictly muted until toggled on.
 */

let ctx: AudioContext | null = null
let enabled = false
let rainNode: { stop: () => void } | null = null

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()
  }
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {})
  }
  return ctx
}

export function isFoleyEnabled(): boolean {
  return enabled
}

export function setFoleyEnabled(on: boolean): void {
  enabled = on
  if (!on && rainNode) {
    rainNode.stop()
    rainNode = null
  }
}

/** Crisp dry parchment page turn when opening a Case Folio or flipping a card. */
export function playPageTurn(): void {
  if (!enabled) return
  const ac = getCtx()
  if (!ac) return
  const dur = 0.16
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate)
  const ch = buf.getChannelData(0)
  for (let i = 0; i < ch.length; i++) {
    const t = i / ch.length
    const env = Math.sin(Math.PI * t) * Math.pow(1 - t, 1.2)
    ch[i] = (Math.random() * 2 - 1) * env * 0.14
  }
  const src = ac.createBufferSource()
  src.buffer = buf
  const bp = ac.createBiquadFilter()
  bp.type = "bandpass"
  bp.frequency.setValueAtTime(1600, ac.currentTime)
  bp.frequency.exponentialRampToValueAtTime(720, ac.currentTime + dur)
  bp.Q.value = 1.4
  src.connect(bp).connect(ac.destination)
  src.start()
}

/** Heavy cast-iron signet thump + faint tarnished brass overtone on Seal/Boost. */
export function playWaxSeal(): void {
  if (!enabled) return
  const ac = getCtx()
  if (!ac) return
  const now = ac.currentTime

  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = "triangle"
  osc.frequency.setValueAtTime(125, now)
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.18)
  gain.gain.setValueAtTime(0.18, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
  osc.connect(gain).connect(ac.destination)
  osc.start(now)
  osc.stop(now + 0.23)

  const chime = ac.createOscillator()
  const cGain = ac.createGain()
  chime.type = "sine"
  chime.frequency.setValueAtTime(528, now + 0.03)
  cGain.gain.setValueAtTime(0.035, now + 0.03)
  cGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.55)
  chime.connect(cGain).connect(ac.destination)
  chime.start(now + 0.03)
  chime.stop(now + 0.58)
}

/** Quiet antique bronze bell arpeggio when unsealing a parcel or release. */
export function playUnsealChime(): void {
  if (!enabled) return
  const ac = getCtx()
  if (!ac) return
  const now = ac.currentTime
  const notes = [392, 466.16, 587.33] // G4, Bb4, D5 (dark minor triad)
  notes.forEach((freq, idx) => {
    const osc = ac.createOscillator()
    const g = ac.createGain()
    osc.type = "sine"
    osc.frequency.setValueAtTime(freq, now + idx * 0.08)
    g.gain.setValueAtTime(0.04, now + idx * 0.08)
    g.gain.exponentialRampToValueAtTime(0.0006, now + idx * 0.08 + 0.7)
    osc.connect(g).connect(ac.destination)
    osc.start(now + idx * 0.08)
    osc.stop(now + idx * 0.08 + 0.72)
  })
}

/** Subtle filtered rain-on-slate ambience when Storm-Lashed Glass + Foley are active. */
export function syncRainAmbience(active: boolean): void {
  if (!active || !enabled) {
    if (rainNode) {
      rainNode.stop()
      rainNode = null
    }
    return
  }
  if (rainNode) return
  const ac = getCtx()
  if (!ac) return

  const len = ac.sampleRate * 2
  const buf = ac.createBuffer(1, len, ac.sampleRate)
  const ch = buf.getChannelData(0)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.997 * b0 + white * 0.029
    b1 = 0.985 * b1 + white * 0.032
    b2 = 0.950 * b2 + white * 0.048
    ch[i] = (b0 + b1 + b2 + white * 0.015) * 0.08
  }
  const src = ac.createBufferSource()
  src.buffer = buf
  src.loop = true
  const lp = ac.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 1150
  const gain = ac.createGain()
  gain.gain.value = 0.16
  src.connect(lp).connect(gain).connect(ac.destination)
  src.start()

  rainNode = {
    stop: () => {
      try {
        src.stop()
        src.disconnect()
      } catch {
        // Ignore already stopped
      }
    },
  }
}
