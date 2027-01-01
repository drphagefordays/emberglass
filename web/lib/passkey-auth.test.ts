import { describe, it, expect } from "vitest"
import {
  CANONICAL_PASSKEY_RP_ID,
  PERIHELION_FALLBACK_RP_ID,
  bytesToBase64Url,
  candidateRpIdsForHost,
  computePrfEvalSalt,
  unwrapSyncKeyWithPassphrase,
  unwrapSyncKeyWithPrf,
  wrapSyncKeyWithPassphrase,
  wrapSyncKeyWithPrf,
} from "./passkey-auth"
import { generateSyncKey } from "./cloud-sync"

describe("passkey-auth zero-knowledge key wrapping (Emberglass)", () => {
  it("computes deterministic 32-byte SHA-256 PRF evaluation salt", async () => {
    const a = await computePrfEvalSalt()
    const b = await computePrfEvalSalt()
    expect(a.byteLength).toBe(32)
    expect(bytesToBase64Url(a)).toBe(bytesToBase64Url(b))
  })

  it("wraps and unwraps Sync Keys via PRF -> HKDF-SHA256 -> AES-256-GCM and enforces credentialId AAD binding", async () => {
    const syncKey = "K7M9-P4QX-R2VN-T8WJ-B3YF-C6HD"
    const prfOutput = new Uint8Array(32)
    for (let i = 0; i < 32; i++) prfOutput[i] = (i * 7 + 13) & 0xff
    const credentialId = "cred_emberglass_vector_01"

    const wrapped = await wrapSyncKeyWithPrf({
      syncKey,
      prfOutput,
      credentialId,
    })
    expect(wrapped.kdf).toBe("webauthn-prf-hkdf-v1")

    const recovered = await unwrapSyncKeyWithPrf({
      ...wrapped,
      prfOutput,
      credentialId,
    })
    expect(recovered).toBe(syncKey)

    await expect(
      unwrapSyncKeyWithPrf({
        ...wrapped,
        prfOutput,
        credentialId: "cred_wrong_id",
      })
    ).rejects.toThrow(/unwrap/i)
  })

  it("wraps and unwraps Sync Keys via 600k-iteration PBKDF2-HMAC-SHA256 fallback", async () => {
    const syncKey = generateSyncKey()
    const credentialId = "cred_pbkdf2_eg_01"
    const passphrase = "hearth-ember-crucible-seal"

    const wrapped = await wrapSyncKeyWithPassphrase({
      syncKey,
      passphrase,
      credentialId,
    })
    expect(wrapped.kdf).toBe("pbkdf2-sha256-600k")

    const recovered = await unwrapSyncKeyWithPassphrase({
      ...wrapped,
      passphrase,
      credentialId,
    })
    expect(recovered).toBe(syncKey)
  })

  it("selects shared Related Origin RP ID first on Perihelion with fallback", () => {
    expect(candidateRpIdsForHost("emberglass.davidparker.se")).toEqual([
      CANONICAL_PASSKEY_RP_ID,
    ])
    expect(candidateRpIdsForHost("perihelion.davidparker.se")).toEqual([
      CANONICAL_PASSKEY_RP_ID,
      PERIHELION_FALLBACK_RP_ID,
    ])
  })
})
