/*
 * Typed, origin-verified bridge between the static web app and the native
 * Kotlin + Jetpack Compose Android host (`se.davidparker.readingportal`).
 *
 * Security invariants:
 *  - Only activates when running inside the locked `https://*.appassets.androidplatform.net`
 *    AndroidX WebViewAssetLoader origin AND `window.ReadingPortalAndroid` is injected.
 *  - Every value crossing from native -> JS (such as a shared Sync Key) is
 *    validated with `normalizeSyncKey` before use.
 *  - No-ops cleanly on desktop and mobile web browsers (`perihelion.davidparker.se`
 *    and `emberglass.davidparker.se`).
 */
import { normalizeSyncKey } from "./cloud-sync"

export type PortalSkinId = "perihelion" | "emberglass"

export interface SkinPortalSummary {
  skin: PortalSkinId
  profileName: string
  rankTitle: string
  points: number
  pointsUnit: "TP" | "ER"
  accentHex: string
  authorsCount: number
  booksCount: number
  nextReleaseTitle?: string
}

interface NativeAndroidBridge {
  openPortal?: () => void
  switchSkin?: (skin: string) => void
  exportDocument?: (filename: string, mimeType: string, content: string) => boolean
  shareText?: (title: string, text: string) => boolean
  copyToClipboard?: (text: string) => boolean
  getSharedSyncKey?: () => string
  setSharedSyncKey?: (syncKey: string) => void
  isSharedSyncEnabled?: () => boolean
  reportSkinSummary?: (summaryJson: string) => void
}

interface PortalWindow extends Window {
  ReadingPortalAndroid?: NativeAndroidBridge
  __readingPortalHandleBack?: () => boolean
}

const ALLOWED_ANDROID_ASSET_HOSTS = new Set([
  "perihelion.appassets.androidplatform.net",
  "emberglass.appassets.androidplatform.net",
])

function getVerifiedBridge(): NativeAndroidBridge | null {
  if (typeof window === "undefined") return null
  if (!ALLOWED_ANDROID_ASSET_HOSTS.has(window.location.hostname)) return null
  const w = window as PortalWindow
  if (!w.ReadingPortalAndroid || typeof w.ReadingPortalAndroid !== "object") return null
  return w.ReadingPortalAndroid
}

export function isAndroidPortal(): boolean {
  return getVerifiedBridge() !== null
}

export function openAndroidPortal(): boolean {
  const bridge = getVerifiedBridge()
  if (!bridge?.openPortal) return false
  try {
    bridge.openPortal()
    return true
  } catch {
    return false
  }
}

export function switchAndroidSkin(target: PortalSkinId): boolean {
  const bridge = getVerifiedBridge()
  if (!bridge?.switchSkin) return false
  try {
    bridge.switchSkin(target)
    return true
  } catch {
    return false
  }
}

export function exportViaAndroidBridge(
  filename: string,
  mimeType: string,
  content: string
): boolean {
  const bridge = getVerifiedBridge()
  if (!bridge?.exportDocument) return false
  const safeName = filename.replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 120) || "profile.json"
  try {
    return Boolean(bridge.exportDocument(safeName, mimeType, content))
  } catch {
    return false
  }
}

export function shareViaAndroidBridge(title: string, text: string): boolean {
  const bridge = getVerifiedBridge()
  if (!bridge?.shareText) return false
  try {
    return Boolean(bridge.shareText(title.slice(0, 160), text))
  } catch {
    return false
  }
}

export function copyViaAndroidBridge(text: string): boolean {
  const bridge = getVerifiedBridge()
  if (!bridge?.copyToClipboard) return false
  try {
    return Boolean(bridge.copyToClipboard(text))
  } catch {
    return false
  }
}

export function isSharedAndroidSyncEnabled(): boolean {
  const bridge = getVerifiedBridge()
  if (!bridge?.isSharedSyncEnabled) return false
  try {
    return Boolean(bridge.isSharedSyncEnabled())
  } catch {
    return false
  }
}

export function getSharedAndroidSyncKey(): string | null {
  const bridge = getVerifiedBridge()
  if (!bridge?.getSharedSyncKey) return null
  try {
    if (bridge.isSharedSyncEnabled && !bridge.isSharedSyncEnabled()) return null
    const raw = bridge.getSharedSyncKey()
    return typeof raw === "string" ? normalizeSyncKey(raw) : null
  } catch {
    return null
  }
}

export function syncSharedAndroidVaultKey(syncKey: string): void {
  const bridge = getVerifiedBridge()
  if (!bridge?.setSharedSyncKey) return
  const normalized = normalizeSyncKey(syncKey)
  if (!normalized) return
  try {
    if (bridge.isSharedSyncEnabled && !bridge.isSharedSyncEnabled()) return
    bridge.setSharedSyncKey(normalized)
  } catch {
    // Ignore native bridge errors
  }
}

export function publishSkinSummaryToPortal(summary: SkinPortalSummary): void {
  const bridge = getVerifiedBridge()
  if (!bridge?.reportSkinSummary) return
  try {
    bridge.reportSkinSummary(JSON.stringify(summary))
  } catch {
    // Ignore native bridge errors
  }
}

export function registerAndroidBackHandler(handler: () => boolean): () => void {
  if (typeof window === "undefined") return () => {}
  const w = window as PortalWindow
  w.__readingPortalHandleBack = handler
  return () => {
    if (w.__readingPortalHandleBack === handler) {
      delete w.__readingPortalHandleBack
    }
  }
}
