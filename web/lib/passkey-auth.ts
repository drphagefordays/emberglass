/*
 * Zero-knowledge WebAuthn Passkey authentication + client-side Sync Key wrapping.
 *
 * Cryptographic design:
 *  - Every reader's root secret remains their 120-bit (24-char Base32) Unified Sync Key,
 *    which unlocks both Perihelion & Emberglass across Web and Android.
 *  - When registering a Passkey, the authenticator signs a WebAuthn attestation AND
 *    evaluates the CTAP2 `hmac-secret` / WebAuthn `prf` extension over a domain-separated
 *    32-byte salt:
 *        prfSalt = SHA-256("reading-sync:webauthn-prf-salt:v1")
 *  - From the 32-byte hardware `prfOutput` and a fresh 16-byte `wrapSalt`, the client
 *    derives a 256-bit Key-Encryption Key (KEK) via RFC 5869 HKDF-SHA256:
 *        KEK = HKDF-SHA256(
 *          ikm  = prfOutput,
 *          salt = wrapSalt,
 *          info = "reading-sync:passkey-kek:v1:" + credentialIdB64Url,
 *          len  = 32 bytes
 *        )
 *  - The Unified Sync Key is encrypted under `KEK` with AES-256-GCM (96-bit random IV,
 *    128-bit tag) and credential-bound Additional Authenticated Data:
 *        AAD = "reading-sync:passkey-wrap:v1:" + credentialIdB64Url
 *  - If an authenticator lacks WebAuthn `prf`, the client falls back to a reader-chosen
 *    Vault Passphrase (>= 8 chars) stretched via 600,000-iteration PBKDF2-HMAC-SHA256
 *    with the same AES-256-GCM + AAD envelope (`kdf = "pbkdf2-sha256-600k"`).
 *  - Cloudflare D1 stores ONLY the COSE public key and the wrapped Sync Key ciphertext.
 *    Cloudflare never sees the raw Sync Key, PRF output, passphrase, or KEK.
 */
import {
  DEFAULT_SYNC_API_BASE,
  deriveSyncCredentials,
  normalizeSyncKey,
} from "./cloud-sync"
import { assertSecureSyncApiBase } from "./security"

export const CANONICAL_PASSKEY_RP_ID = "perihelion.davidparker.se"
export const EMBERGLASS_FALLBACK_RP_ID = "emberglass.davidparker.se"
export const PRF_SALT_DOMAIN = "reading-sync:webauthn-prf-salt:v1"
export const PASSKEY_KEK_INFO_PREFIX = "reading-sync:passkey-kek:v1:"
export const PASSKEY_WRAP_AAD_PREFIX = "reading-sync:passkey-wrap:v1:"
export const PBKDF2_ITERATIONS = 600_000
export const MIN_PASSPHRASE_LENGTH = 8

export type PasskeyKdf = "webauthn-prf-hkdf-v1" | "pbkdf2-sha256-600k"

export interface WrappedSyncKeyBundle {
  kdf: PasskeyKdf
  wrappedSyncKey: string
  wrapIv: string
  wrapSalt: string
}

export interface RegisteredPasskeySummary {
  credential_id: string
  rp_id: string
  kdf: PasskeyKdf
  label: string
  created_at: string
  last_used_at: string
}

export interface PasskeySignInResult {
  syncKey: string
  credentialId: string
  rpId: string
  kdf: PasskeyKdf
  label: string
}

// ---------------------------------------------------------------- encoding helpers

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = ""
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(bin)
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const clean = b64.replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/")
  const padMod = clean.length % 4
  if (padMod === 1) {
    throw new Error("Malformed base64 string")
  }
  const padded = padMod === 0 ? clean : clean + "=".repeat(4 - padMod)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i)
  }
  return out
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

export function base64UrlToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  return base64ToBytes(b64url)
}

// ---------------------------------------------------------------- pure WebCrypto primitives

export async function computePrfEvalSalt(): Promise<Uint8Array<ArrayBuffer>> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(PRF_SALT_DOMAIN)
  )
  return new Uint8Array(digest)
}

function buildPasskeyWrapAad(credentialIdB64Url: string): Uint8Array<ArrayBuffer> {
  if (!credentialIdB64Url) {
    throw new Error("Missing credential ID for AAD binding")
  }
  return new Uint8Array(
    new TextEncoder().encode(`${PASSKEY_WRAP_AAD_PREFIX}${credentialIdB64Url}`)
  )
}

async function derivePrfKek(
  prfOutput: Uint8Array,
  salt16: Uint8Array<ArrayBuffer>,
  credentialIdB64Url: string
): Promise<CryptoKey> {
  if (prfOutput.byteLength < 32) {
    throw new Error("Authenticator PRF output must be at least 32 bytes")
  }
  if (salt16.byteLength !== 16) {
    throw new Error("Passkey wrap salt must be 16 bytes")
  }
  const ikm = new Uint8Array(32)
  ikm.set(prfOutput.subarray(0, 32))
  const baseKey = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveKey"])
  const info = new Uint8Array(
    new TextEncoder().encode(`${PASSKEY_KEK_INFO_PREFIX}${credentialIdB64Url}`)
  )
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: salt16, info },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  )
}

async function derivePassphraseKek(
  passphrase: string,
  salt16: Uint8Array<ArrayBuffer>
): Promise<CryptoKey> {
  const normalizedPass = passphrase.normalize("NFKC")
  if (normalizedPass.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters`)
  }
  if (salt16.byteLength !== 16) {
    throw new Error("Passkey wrap salt must be 16 bytes")
  }
  const passBytes = new Uint8Array(new TextEncoder().encode(normalizedPass))
  const baseKey = await crypto.subtle.importKey("raw", passBytes, "PBKDF2", false, [
    "deriveKey",
  ])
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt16,
      iterations: PBKDF2_ITERATIONS,
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  )
}

export async function wrapSyncKeyWithPrf(opts: {
  syncKey: string
  prfOutput: Uint8Array
  credentialId: string
  fixedSalt16?: Uint8Array
  fixedIv12?: Uint8Array
}): Promise<WrappedSyncKeyBundle> {
  const normalized = normalizeSyncKey(opts.syncKey)
  if (!normalized) {
    throw new Error("Invalid Sync Key format")
  }
  const salt = new Uint8Array(16)
  if (opts.fixedSalt16) {
    if (opts.fixedSalt16.byteLength !== 16) throw new Error("fixedSalt16 must be 16 bytes")
    salt.set(opts.fixedSalt16)
  } else {
    crypto.getRandomValues(salt)
  }
  const iv = new Uint8Array(12)
  if (opts.fixedIv12) {
    if (opts.fixedIv12.byteLength !== 12) throw new Error("fixedIv12 must be 12 bytes")
    iv.set(opts.fixedIv12)
  } else {
    crypto.getRandomValues(iv)
  }

  const kek = await derivePrfKek(opts.prfOutput, salt, opts.credentialId)
  const additionalData = buildPasskeyWrapAad(opts.credentialId)
  const plaintext = new Uint8Array(new TextEncoder().encode(normalized))
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData, tagLength: 128 },
    kek,
    plaintext
  )
  return {
    kdf: "webauthn-prf-hkdf-v1",
    wrappedSyncKey: bytesToBase64(new Uint8Array(ct)),
    wrapIv: bytesToBase64(iv),
    wrapSalt: bytesToBase64(salt),
  }
}

export async function unwrapSyncKeyWithPrf(opts: {
  wrappedSyncKey: string
  wrapIv: string
  wrapSalt: string
  prfOutput: Uint8Array
  credentialId: string
}): Promise<string> {
  const ct = base64ToBytes(opts.wrappedSyncKey)
  const iv = base64ToBytes(opts.wrapIv)
  const salt = base64ToBytes(opts.wrapSalt)
  if (iv.byteLength !== 12 || salt.byteLength !== 16 || ct.byteLength < 36) {
    throw new Error("Malformed wrapped Sync Key envelope")
  }
  const kek = await derivePrfKek(opts.prfOutput, salt, opts.credentialId)
  const additionalData = buildPasskeyWrapAad(opts.credentialId)
  let plainBuf: ArrayBuffer
  try {
    plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData, tagLength: 128 },
      kek,
      ct
    )
  } catch {
    throw new Error("Could not unwrap Sync Key with Passkey hardware secret")
  }
  const decoded = new TextDecoder().decode(new Uint8Array(plainBuf))
  const normalized = normalizeSyncKey(decoded)
  if (!normalized) {
    throw new Error("Unwrapped Passkey payload did not contain a valid Sync Key")
  }
  return normalized
}

export async function wrapSyncKeyWithPassphrase(opts: {
  syncKey: string
  passphrase: string
  credentialId: string
  fixedSalt16?: Uint8Array
  fixedIv12?: Uint8Array
}): Promise<WrappedSyncKeyBundle> {
  const normalized = normalizeSyncKey(opts.syncKey)
  if (!normalized) {
    throw new Error("Invalid Sync Key format")
  }
  const salt = new Uint8Array(16)
  if (opts.fixedSalt16) {
    if (opts.fixedSalt16.byteLength !== 16) throw new Error("fixedSalt16 must be 16 bytes")
    salt.set(opts.fixedSalt16)
  } else {
    crypto.getRandomValues(salt)
  }
  const iv = new Uint8Array(12)
  if (opts.fixedIv12) {
    if (opts.fixedIv12.byteLength !== 12) throw new Error("fixedIv12 must be 12 bytes")
    iv.set(opts.fixedIv12)
  } else {
    crypto.getRandomValues(iv)
  }

  const kek = await derivePassphraseKek(opts.passphrase, salt)
  const additionalData = buildPasskeyWrapAad(opts.credentialId)
  const plaintext = new Uint8Array(new TextEncoder().encode(normalized))
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData, tagLength: 128 },
    kek,
    plaintext
  )
  return {
    kdf: "pbkdf2-sha256-600k",
    wrappedSyncKey: bytesToBase64(new Uint8Array(ct)),
    wrapIv: bytesToBase64(iv),
    wrapSalt: bytesToBase64(salt),
  }
}

export async function unwrapSyncKeyWithPassphrase(opts: {
  wrappedSyncKey: string
  wrapIv: string
  wrapSalt: string
  passphrase: string
  credentialId: string
}): Promise<string> {
  const ct = base64ToBytes(opts.wrappedSyncKey)
  const iv = base64ToBytes(opts.wrapIv)
  const salt = base64ToBytes(opts.wrapSalt)
  if (iv.byteLength !== 12 || salt.byteLength !== 16 || ct.byteLength < 36) {
    throw new Error("Malformed wrapped Sync Key envelope")
  }
  const kek = await derivePassphraseKek(opts.passphrase, salt)
  const additionalData = buildPasskeyWrapAad(opts.credentialId)
  let plainBuf: ArrayBuffer
  try {
    plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData, tagLength: 128 },
      kek,
      ct
    )
  } catch {
    throw new Error("Incorrect vault passphrase — could not unlock Sync Key")
  }
  const decoded = new TextDecoder().decode(new Uint8Array(plainBuf))
  const normalized = normalizeSyncKey(decoded)
  if (!normalized) {
    throw new Error("Unwrapped Passkey payload did not contain a valid Sync Key")
  }
  return normalized
}

// ---------------------------------------------------------------- WebAuthn browser ceremonies

export function isWebAuthnPasskeySupported(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false
  if (window.location.hostname.endsWith(".appassets.androidplatform.net")) {
    return false
  }
  return (
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator.credentials?.create === "function" &&
    typeof navigator.credentials?.get === "function"
  )
}

export function defaultPasskeyDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Passkey"
  const ua = navigator.userAgent || ""
  if (/iPhone|iPad|iPod/i.test(ua)) return "iCloud Passkey"
  if (/Android/i.test(ua)) return "Android Passkey"
  if (/Mac OS X|Macintosh/i.test(ua)) return "Mac Passkey"
  if (/Windows/i.test(ua)) return "Windows Hello Passkey"
  if (/Linux/i.test(ua)) return "Linux Passkey"
  return "Browser Passkey"
}

export function candidateRpIdsForHost(hostname?: string): string[] {
  const host = (
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : "")
  ).toLowerCase()
  if (host === "localhost" || host === "127.0.0.1") return ["localhost"]
  if (host === EMBERGLASS_FALLBACK_RP_ID) {
    return [CANONICAL_PASSKEY_RP_ID, EMBERGLASS_FALLBACK_RP_ID]
  }
  return [CANONICAL_PASSKEY_RP_ID]
}

interface PrfExtensionOutput {
  prf?: {
    enabled?: boolean
    results?: {
      first?: BufferSource
    }
  }
}

function extractPrfOutput(cred: PublicKeyCredential): {
  bytes: Uint8Array | null
  enabled: boolean
} {
  const ext = cred.getClientExtensionResults() as unknown as PrfExtensionOutput
  const first = ext?.prf?.results?.first
  let bytes: Uint8Array | null = null
  if (first instanceof ArrayBuffer && first.byteLength >= 32) {
    bytes = new Uint8Array(first)
  } else if (ArrayBuffer.isView(first) && first.byteLength >= 32) {
    bytes = new Uint8Array(first.buffer, first.byteOffset, first.byteLength)
  }
  return { bytes, enabled: Boolean(ext?.prf?.enabled || bytes) }
}

async function fetchChallenge(opts: {
  apiBase: string
  purpose: "register" | "authenticate"
  rpId: string
  fetchImpl: typeof fetch
}): Promise<{ challenge_id: string; challenge: string; rp_id: string }> {
  const res = await opts.fetchImpl(`${opts.apiBase}/v1/passkey/challenge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose: opts.purpose, rp_id: opts.rpId }),
    cache: "no-store",
  })
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(errBody.error || `Challenge failed (HTTP ${res.status})`)
  }
  return (await res.json()) as { challenge_id: string; challenge: string; rp_id: string }
}

function isRelatedOriginUnsupportedError(err: unknown): boolean {
  if (!(err instanceof Error)) return false
  return err.name === "SecurityError" || /relying party|rpId|related origin|domain/i.test(err.message)
}

export async function registerPasskey(opts: {
  syncKey: string
  profileName?: string
  deviceLabel?: string
  requestPassphrase?: () => Promise<string | null>
  apiBase?: string
  fetchImpl?: typeof fetch
}): Promise<RegisteredPasskeySummary> {
  if (!isWebAuthnPasskeySupported()) {
    throw new Error("Passkeys are not supported in this browser.")
  }
  const fetchFn = opts.fetchImpl ?? fetch
  const apiBase = assertSecureSyncApiBase(opts.apiBase ?? DEFAULT_SYNC_API_BASE)
  const creds = await deriveSyncCredentials(opts.syncKey)
  const prfSalt = await computePrfEvalSalt()
  const rpCandidates = candidateRpIdsForHost()

  const userIdBytes = base64ToBytes(
    btoa(
      String.fromCharCode(
        ...Array.from({ length: 32 }, (_, i) =>
          parseInt(creds.vaultId.slice(i * 2, i * 2 + 2), 16)
        )
      )
    )
  )
  const readerLabel = opts.profileName?.trim() || "Perihelion & Emberglass Reader"
  const accountHandle = `${readerLabel} (${creds.normalizedKey.slice(0, 9)}…)`

  let createdCred: PublicKeyCredential | null = null
  let activeChallenge: { challenge_id: string; challenge: string; rp_id: string } | null = null
  let chosenRpId = rpCandidates[0]

  for (let i = 0; i < rpCandidates.length; i++) {
    const candidateRp = rpCandidates[i]
    const ch = await fetchChallenge({
      apiBase,
      purpose: "register",
      rpId: candidateRp,
      fetchImpl: fetchFn,
    })
    try {
      const publicKeyOpts: PublicKeyCredentialCreationOptions = {
        rp: {
          id: candidateRp,
          name: "Perihelion & Emberglass Reading Portal",
        },
        user: {
          id: userIdBytes,
          name: accountHandle,
          displayName: readerLabel,
        },
        challenge: base64UrlToBytes(ch.challenge),
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -8 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          residentKey: "required",
          requireResidentKey: true,
          userVerification: "required",
        },
        attestation: "none",
        timeout: 60_000,
        extensions: {
          prf: {
            eval: {
              first: prfSalt,
            },
          },
        } as AuthenticationExtensionsClientInputs,
      }
      createdCred = (await navigator.credentials.create({
        publicKey: publicKeyOpts,
      })) as PublicKeyCredential | null
      activeChallenge = ch
      chosenRpId = candidateRp
      break
    } catch (err) {
      if (i + 1 < rpCandidates.length && isRelatedOriginUnsupportedError(err)) {
        continue
      }
      throw err
    }
  }

  if (!createdCred || !activeChallenge) {
    throw new Error("Passkey creation was cancelled.")
  }

  const rawIdBytes = new Uint8Array(createdCred.rawId)
  const credentialId = bytesToBase64Url(rawIdBytes)
  const attResp = createdCred.response as AuthenticatorAttestationResponse
  const attestationObject = bytesToBase64Url(new Uint8Array(attResp.attestationObject))
  const clientDataJson = bytesToBase64Url(new Uint8Array(attResp.clientDataJSON))

  const initialPrf = extractPrfOutput(createdCred)
  let prfBytes = initialPrf.bytes
  const prfEnabled = initialPrf.enabled

  if (!prfBytes && prfEnabled) {
    const localEvalChallenge = new Uint8Array(32)
    crypto.getRandomValues(localEvalChallenge)
    const evalCred = (await navigator.credentials.get({
      publicKey: {
        challenge: localEvalChallenge,
        rpId: chosenRpId,
        allowCredentials: [{ type: "public-key", id: rawIdBytes }],
        userVerification: "required",
        timeout: 60_000,
        extensions: {
          prf: {
            eval: {
              first: prfSalt,
            },
          },
        } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null
    if (evalCred) {
      prfBytes = extractPrfOutput(evalCred).bytes
    }
  }

  let wrappedBundle: WrappedSyncKeyBundle
  if (prfBytes) {
    wrappedBundle = await wrapSyncKeyWithPrf({
      syncKey: creds.normalizedKey,
      prfOutput: prfBytes,
      credentialId,
    })
  } else {
    if (!opts.requestPassphrase) {
      throw new Error(
        "Your passkey provider does not support hardware PRF encryption — enter a Vault Passphrase to protect your Sync Key."
      )
    }
    const passphrase = await opts.requestPassphrase()
    if (!passphrase) {
      throw new Error("Passkey setup cancelled — a passphrase is required when PRF is unavailable.")
    }
    wrappedBundle = await wrapSyncKeyWithPassphrase({
      syncKey: creds.normalizedKey,
      passphrase,
      credentialId,
    })
  }

  const label = (opts.deviceLabel?.trim() || defaultPasskeyDeviceLabel()).slice(0, 64)
  const regRes = await fetchFn(`${apiBase}/v1/passkey/register`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.writeToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      challenge_id: activeChallenge.challenge_id,
      vault_id: creds.vaultId,
      attestation_object: attestationObject,
      client_data_json: clientDataJson,
      kdf: wrappedBundle.kdf,
      wrapped_sync_key: wrappedBundle.wrappedSyncKey,
      wrap_iv: wrappedBundle.wrapIv,
      wrap_salt: wrappedBundle.wrapSalt,
      label,
    }),
    cache: "no-store",
  })

  if (!regRes.ok) {
    const errBody = (await regRes.json().catch(() => ({}))) as { error?: string }
    throw new Error(errBody.error || `Passkey registration failed (HTTP ${regRes.status})`)
  }
  const saved = (await regRes.json()) as {
    credential_id: string
    rp_id: string
    kdf: PasskeyKdf
    label: string
    created_at: string
  }
  return {
    credential_id: saved.credential_id,
    rp_id: saved.rp_id,
    kdf: saved.kdf,
    label: saved.label,
    created_at: saved.created_at,
    last_used_at: saved.created_at,
  }
}

export async function signInWithPasskey(opts?: {
  requestPassphrase?: () => Promise<string | null>
  apiBase?: string
  fetchImpl?: typeof fetch
}): Promise<PasskeySignInResult> {
  if (!isWebAuthnPasskeySupported()) {
    throw new Error("Passkeys are not supported in this browser.")
  }
  const fetchFn = opts?.fetchImpl ?? fetch
  const apiBase = assertSecureSyncApiBase(opts?.apiBase ?? DEFAULT_SYNC_API_BASE)
  const prfSalt = await computePrfEvalSalt()
  const rpCandidates = candidateRpIdsForHost()

  let assertedCred: PublicKeyCredential | null = null
  let activeChallenge: { challenge_id: string; challenge: string; rp_id: string } | null = null

  for (let i = 0; i < rpCandidates.length; i++) {
    const candidateRp = rpCandidates[i]
    const ch = await fetchChallenge({
      apiBase,
      purpose: "authenticate",
      rpId: candidateRp,
      fetchImpl: fetchFn,
    })
    try {
      assertedCred = (await navigator.credentials.get({
        publicKey: {
          challenge: base64UrlToBytes(ch.challenge),
          rpId: candidateRp,
          userVerification: "required",
          timeout: 60_000,
          extensions: {
            prf: {
              eval: {
                first: prfSalt,
              },
            },
          } as AuthenticationExtensionsClientInputs,
        },
      })) as PublicKeyCredential | null
      activeChallenge = ch
      break
    } catch (err) {
      if (i + 1 < rpCandidates.length && isRelatedOriginUnsupportedError(err)) {
        continue
      }
      throw err
    }
  }

  if (!assertedCred || !activeChallenge) {
    throw new Error("Passkey sign-in was cancelled.")
  }

  const credentialId = bytesToBase64Url(new Uint8Array(assertedCred.rawId))
  const assertion = assertedCred.response as AuthenticatorAssertionResponse
  const authenticatorData = bytesToBase64Url(new Uint8Array(assertion.authenticatorData))
  const clientDataJson = bytesToBase64Url(new Uint8Array(assertion.clientDataJSON))
  const signature = bytesToBase64Url(new Uint8Array(assertion.signature))

  const authRes = await fetchFn(`${apiBase}/v1/passkey/authenticate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      challenge_id: activeChallenge.challenge_id,
      credential_id: credentialId,
      authenticator_data: authenticatorData,
      client_data_json: clientDataJson,
      signature,
    }),
    cache: "no-store",
  })

  if (!authRes.ok) {
    const errBody = (await authRes.json().catch(() => ({}))) as { error?: string }
    if (authRes.status === 404) {
      throw new Error("This passkey is not linked to a Reading Sync vault yet.")
    }
    throw new Error(errBody.error || `Passkey verification failed (HTTP ${authRes.status})`)
  }

  const verified = (await authRes.json()) as {
    credential_id: string
    rp_id: string
    kdf: PasskeyKdf
    wrapped_sync_key: string
    wrap_iv: string
    wrap_salt: string
    label: string
  }

  let syncKey: string
  if (verified.kdf === "webauthn-prf-hkdf-v1") {
    const { bytes: prfBytes } = extractPrfOutput(assertedCred)
    if (!prfBytes) {
      throw new Error(
        "This browser did not return the Passkey hardware encryption secret (PRF). Sign in on Chrome, Edge, Safari, or Android, or paste your Sync Key."
      )
    }
    syncKey = await unwrapSyncKeyWithPrf({
      wrappedSyncKey: verified.wrapped_sync_key,
      wrapIv: verified.wrap_iv,
      wrapSalt: verified.wrap_salt,
      prfOutput: prfBytes,
      credentialId: verified.credential_id,
    })
  } else {
    if (!opts?.requestPassphrase) {
      throw new Error("PASSPHRASE_REQUIRED")
    }
    const passphrase = await opts.requestPassphrase()
    if (!passphrase) {
      throw new Error("Vault passphrase is required to unlock this passkey.")
    }
    syncKey = await unwrapSyncKeyWithPassphrase({
      wrappedSyncKey: verified.wrapped_sync_key,
      wrapIv: verified.wrap_iv,
      wrapSalt: verified.wrap_salt,
      passphrase,
      credentialId: verified.credential_id,
    })
  }

  return {
    syncKey,
    credentialId: verified.credential_id,
    rpId: verified.rp_id,
    kdf: verified.kdf,
    label: verified.label,
  }
}

export async function listRegisteredPasskeys(opts: {
  syncKey: string
  apiBase?: string
  fetchImpl?: typeof fetch
}): Promise<RegisteredPasskeySummary[]> {
  const fetchFn = opts.fetchImpl ?? fetch
  const apiBase = assertSecureSyncApiBase(opts.apiBase ?? DEFAULT_SYNC_API_BASE)
  const creds = await deriveSyncCredentials(opts.syncKey)
  const res = await fetchFn(`${apiBase}/v1/passkey/list/${creds.vaultId}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${creds.writeToken}` },
    cache: "no-store",
  })
  if (!res.ok) return []
  const data = (await res.json()) as { passkeys?: RegisteredPasskeySummary[] }
  return Array.isArray(data.passkeys) ? data.passkeys : []
}

export async function deleteRegisteredPasskey(opts: {
  syncKey: string
  credentialId: string
  apiBase?: string
  fetchImpl?: typeof fetch
}): Promise<boolean> {
  const fetchFn = opts.fetchImpl ?? fetch
  const apiBase = assertSecureSyncApiBase(opts.apiBase ?? DEFAULT_SYNC_API_BASE)
  const creds = await deriveSyncCredentials(opts.syncKey)
  const res = await fetchFn(
    `${apiBase}/v1/passkey/credential/${creds.vaultId}/${encodeURIComponent(opts.credentialId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${creds.writeToken}` },
      cache: "no-store",
    }
  )
  return res.ok
}
