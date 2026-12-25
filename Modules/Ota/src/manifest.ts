import { ed25519 } from '@noble/curves/ed25519.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'

/**
 * Manifest signature verification.
 *
 * The update manifest travels over plain HTTPS from a CDN or a self-hosted
 * origin. HTTPS protects the bytes in transit, not the bytes at the origin: a
 * compromised host could serve any bundle it wanted, and `sha256` would happily
 * match it because the attacker writes both fields. Signing closes that hole.
 *
 * The signed payload is a fixed, line-based form built here and in
 * `App\Support\ManifestSigner` on the server. Every field is appended in the
 * same order, with free text replaced by its SHA-256 so no escaping rules can
 * drift between implementations.
 */

export const MANIFEST_SIGNATURE_VERSION = 'pocket-ota/1'

/** What the signature covers. `url` is deliberately excluded (CDNs rotate). */
export type SignedManifest = {
  app: string
  platform: string
  channel: string
  version: string
  sha256: string
  size: number
  minNative: number
  mandatory: boolean
  notes: string
  publishedAt: string
}

export type ManifestSignature = {
  alg: string
  kid: string
  value: string
}

export type Manifest = SignedManifest & {
  url: string
  signature: ManifestSignature
}

/** kid → base64 Ed25519 public key. Pinned in the app, never fetched. */
export type TrustedKeys = Record<string, string>

export type VerifyVerdict =
  | { ok: true }
  | { ok: false; reason: string }

export type ExpectedManifest = {
  app: string
  platform: string
  channel?: string
}

/**
 * The exact bytes the server signed. Kept dumb on purpose: no JSON
 * canonicalisation, no key ordering, no number formatting differences.
 */
export function manifestPayload(manifest: SignedManifest): string {
  return (
    [
      MANIFEST_SIGNATURE_VERSION,
      `app=${manifest.app}`,
      `platform=${manifest.platform}`,
      `channel=${manifest.channel}`,
      `version=${manifest.version}`,
      `sha256=${manifest.sha256}`,
      `size=${manifest.size}`,
      `minNative=${manifest.minNative}`,
      `mandatory=${manifest.mandatory ? '1' : '0'}`,
      `notes=${bytesToHex(sha256(utf8ToBytes(manifest.notes)))}`,
      `publishedAt=${manifest.publishedAt}`,
    ].join('\n') + '\n'
  )
}

/**
 * Returns a verdict instead of throwing: the caller decides whether a rejected
 * manifest is hidden from the user or surfaced as a warning.
 */
export function verifyManifest(
  manifest: Manifest,
  trustedKeys: TrustedKeys,
  expected?: ExpectedManifest,
): VerifyVerdict {
  const shape = validate(manifest)
  if (shape !== null) {
    return { ok: false, reason: shape }
  }

  // A manifest for another app signed with the same key would still verify;
  // the expected identity check is what stops cross-app substitution.
  if (expected) {
    if (manifest.app !== expected.app) {
      return { ok: false, reason: `manifest is for app "${manifest.app}", expected "${expected.app}"` }
    }
    if (manifest.platform !== expected.platform) {
      return {
        ok: false,
        reason: `manifest is for platform "${manifest.platform}", expected "${expected.platform}"`,
      }
    }
    if (expected.channel !== undefined && manifest.channel !== expected.channel) {
      return {
        ok: false,
        reason: `manifest is for channel "${manifest.channel}", expected "${expected.channel}"`,
      }
    }
  }

  const { signature } = manifest
  if (signature.alg !== 'ed25519') {
    return { ok: false, reason: `unsupported signature algorithm "${signature.alg}"` }
  }

  const pinned = trustedKeys[signature.kid]
  if (pinned === undefined) {
    return { ok: false, reason: `unknown signing key "${signature.kid}"` }
  }

  let verified = false
  try {
    verified = ed25519.verify(
      base64Decode(signature.value),
      utf8ToBytes(manifestPayload(manifest)),
      base64Decode(pinned),
      // Strict RFC 8032 verification: the server signs with libsodium, so there
      // is no reason to relax the rules the way ZIP215 does.
      { zip215: false },
    )
  } catch (error) {
    return { ok: false, reason: `signature could not be checked: ${String(error)}` }
  }

  return verified ? { ok: true } : { ok: false, reason: 'signature does not match the manifest' }
}

function validate(manifest: Manifest): string | null {
  if (manifest === null || typeof manifest !== 'object') {
    return 'manifest is not an object'
  }
  for (const field of ['app', 'platform', 'channel', 'version', 'sha256', 'notes', 'publishedAt']) {
    if (typeof (manifest as Record<string, unknown>)[field] !== 'string') {
      return `manifest field "${field}" is not a string`
    }
  }
  for (const field of ['size', 'minNative']) {
    const value = (manifest as Record<string, unknown>)[field]
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
      return `manifest field "${field}" is not a non-negative integer`
    }
  }
  if (typeof manifest.mandatory !== 'boolean') {
    return 'manifest field "mandatory" is not a boolean'
  }
  if (!/^[0-9a-f]{64}$/.test(manifest.sha256)) {
    return 'manifest field "sha256" is not 64 lowercase hex chars'
  }
  if (manifest.signature === null || typeof manifest.signature !== 'object') {
    return 'manifest has no signature'
  }
  for (const field of ['alg', 'kid', 'value']) {
    if (typeof (manifest.signature as unknown as Record<string, unknown>)[field] !== 'string') {
      return `signature field "${field}" is missing`
    }
  }
  return null
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/**
 * Hermes does not ship `atob`, so the 32-byte key and 64-byte signature are
 * decoded here. Input is short and fixed-size; no streaming needed.
 */
export function base64Decode(input: string): Uint8Array {
  const clean = input.replace(/=+$/, '')
  const output = new Uint8Array(Math.floor((clean.length * 3) / 4))
  let bits = 0
  let acc = 0
  let index = 0
  for (const char of clean) {
    const value = ALPHABET.indexOf(char)
    if (value === -1) {
      throw new Error('invalid base64')
    }
    acc = (acc << 6) | value
    bits += 6
    if (bits >= 8) {
      bits -= 8
      output[index] = (acc >> bits) & 0xff
      index += 1
    }
  }
  return index === output.length ? output : output.subarray(0, index)
}
