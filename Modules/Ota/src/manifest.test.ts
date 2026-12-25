import { describe, expect, test } from 'bun:test'
import { base64Decode, manifestPayload, verifyManifest, type Manifest } from './manifest'

/**
 * The vector below was produced by libsodium through Laravel
 * (`App\Support\ManifestSigner`), not by this file: it is the cross-language
 * contract. If PHP or TypeScript drift, this test fails.
 */
const VECTOR_PUBLIC_KEY = 'gH4SaKV3Lr80VLs35zQcPysaeoeKQLq6yDi7NN5OcYw='
const VECTOR_SIGNATURE =
  'Wv/BuMNEGKhSi7GSUfsBjqcXUwEgtbHFma/eFaB5nNRCQv5IA77gTOBIqfpCtMaODbtwH83FzBxB5g5zpp/RAQ=='

const manifest: Manifest = {
  app: 'roleta',
  platform: 'ios',
  channel: 'stable',
  version: '1.2.0',
  sha256: 'ab'.repeat(32),
  size: 8888,
  minNative: 7,
  mandatory: false,
  notes: 'corrige o giro travado',
  publishedAt: '2026-12-07T10:00:00Z',
  url: 'http://10.99.99.134:8090/artifacts/' + 'ab'.repeat(32),
  signature: { alg: 'ed25519', kid: 'k-test', value: VECTOR_SIGNATURE },
}

const keys = { 'k-test': VECTOR_PUBLIC_KEY }

describe('manifestPayload', () => {
  test('matches the payload the PHP server signs', () => {
    expect(manifestPayload(manifest)).toBe(
      [
        'pocket-ota/1',
        'app=roleta',
        'platform=ios',
        'channel=stable',
        'version=1.2.0',
        'sha256=' + 'ab'.repeat(32),
        'size=8888',
        'minNative=7',
        'mandatory=0',
        'notes=' + '2c9c26636a68bd7bc4eb337ce5397a91b11bc9fad14722c666517000b7b9335c',
        'publishedAt=2026-12-07T10:00:00Z',
      ].join('\n') + '\n',
    )
  })
})

describe('verifyManifest', () => {
  test('accepts a manifest signed by the server key', () => {
    expect(verifyManifest(manifest, keys, { app: 'roleta', platform: 'ios' })).toEqual({ ok: true })
  })

  test('rejects a flipped artifact digest', () => {
    const tampered = { ...manifest, sha256: 'cd'.repeat(32) }
    const verdict = verifyManifest(tampered, keys)
    expect(verdict.ok).toBe(false)
  })

  test('rejects a changed version or notes', () => {
    expect(verifyManifest({ ...manifest, version: '9.9.9' }, keys).ok).toBe(false)
    expect(verifyManifest({ ...manifest, notes: 'algo inocente' }, keys).ok).toBe(false)
  })

  test('rejects a manifest for another app or platform', () => {
    expect(verifyManifest(manifest, keys, { app: 'racha', platform: 'ios' }).ok).toBe(false)
    expect(verifyManifest(manifest, keys, { app: 'roleta', platform: 'android' }).ok).toBe(false)
    expect(verifyManifest(manifest, keys, { app: 'roleta', platform: 'ios', channel: 'beta' }).ok).toBe(
      false,
    )
  })

  test('rejects an unknown key id instead of falling back', () => {
    const verdict = verifyManifest(
      { ...manifest, signature: { ...manifest.signature, kid: 'k-old' } },
      keys,
    )
    expect(verdict).toEqual({ ok: false, reason: 'unknown signing key "k-old"' })
  })

  test('rejects an algorithm the client does not implement', () => {
    const verdict = verifyManifest(
      { ...manifest, signature: { ...manifest.signature, alg: 'ml-dsa-65' } },
      keys,
    )
    expect(verdict).toEqual({ ok: false, reason: 'unsupported signature algorithm "ml-dsa-65"' })
  })

  test('rejects a manifest without a signature', () => {
    const { signature: _ignored, ...unsigned } = manifest
    const verdict = verifyManifest(unsigned as unknown as Manifest, keys)
    expect(verdict.ok).toBe(false)
  })

  test('rejects a malformed digest instead of hashing whatever it got', () => {
    const verdict = verifyManifest({ ...manifest, sha256: 'not-hex' }, keys)
    expect(verdict).toEqual({
      ok: false,
      reason: 'manifest field "sha256" is not 64 lowercase hex chars',
    })
  })
})

describe('base64Decode', () => {
  test('decodes with and without padding', () => {
    expect(Array.from(base64Decode('AQID'))).toEqual([1, 2, 3])
    expect(Array.from(base64Decode('AQI='))).toEqual([1, 2])
    expect(base64Decode(VECTOR_PUBLIC_KEY).length).toBe(32)
    expect(base64Decode(VECTOR_SIGNATURE).length).toBe(64)
  })

  test('refuses characters outside the alphabet', () => {
    expect(() => base64Decode('AQI$')).toThrow('invalid base64')
  })
})
