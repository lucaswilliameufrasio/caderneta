import { afterEach, describe, expect, test } from 'bun:test'
import { ed25519 } from '@noble/curves/ed25519.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'
import { checkForUpdate, downloadUpdate, isNewer, type OtaConfig, type OtaStore } from './client'
import { manifestPayload, type Manifest } from './manifest'

const secret = new Uint8Array(32).fill(7)
const publicKey = Buffer.from(ed25519.getPublicKey(secret)).toString('base64')
const bundle = utf8ToBytes('hermes bytecode')

const config: OtaConfig = {
  server: 'https://ota.example',
  app: 'app',
  platform: 'android',
  channel: 'stable',
  version: '1.0.0',
  trustedKeys: { k1: publicKey },
}

function signed(overrides: Partial<Manifest> = {}): Manifest {
  const manifest: Manifest = {
    app: 'app',
    platform: 'android',
    channel: 'stable',
    version: '1.1.0',
    sha256: bytesToHex(sha256(bundle)),
    size: bundle.length,
    minNative: 1,
    mandatory: false,
    notes: '',
    publishedAt: '2026-12-24T12:00:00Z',
    url: 'https://ota.example/bundle',
    signature: { alg: 'ed25519', kid: 'k1', value: '' },
    ...overrides,
  }
  const signature = ed25519.sign(utf8ToBytes(manifestPayload(manifest)), secret)
  manifest.signature = { ...manifest.signature, value: Buffer.from(signature).toString('base64') }
  return manifest
}

function memoryStore(overrides: Partial<OtaStore> = {}) {
  const saved: { version: string; bytes: number }[] = []
  const store: OtaStore = {
    nativeBuild: () => 1,
    storedVersion: () => '',
    rejectedVersion: () => '',
    store: (bytes, version) => {
      saved.push({ version, bytes: bytes.byteLength })
    },
    ...overrides,
  }
  return { store, saved }
}

const realFetch = globalThis.fetch
let requested: string[] = []

function respond(response: () => Response) {
  requested = []
  globalThis.fetch = (async (url: string) => {
    requested.push(url)
    return response()
  }) as unknown as typeof fetch
}

afterEach(() => {
  globalThis.fetch = realFetch
})

describe('isNewer', () => {
  test('compares numbers, not text', () => {
    expect(isNewer('1.10.0', '1.9.9')).toBe(true)
    expect(isNewer('1.9.9', '1.10.0')).toBe(false)
    expect(isNewer('1.0.0', '1.0.0')).toBe(false)
    expect(isNewer('../../x', '1.0.0')).toBe(false)
  })
})

describe('checkForUpdate', () => {
  test('makes no request without a server', async () => {
    respond(() => new Response(null, { status: 500 }))
    expect(await checkForUpdate({ ...config, server: '' }, memoryStore().store)).toBeNull()
    expect(requested).toEqual([])
  })

  test('sends the native build and the stored version', async () => {
    respond(() => new Response(null, { status: 204 }))
    const { store } = memoryStore({ nativeBuild: () => 4, storedVersion: () => '1.0.5' })
    expect(await checkForUpdate(config, store)).toBeNull()
    expect(requested).toEqual([
      'https://ota.example/v1/apps/app/manifest/android?channel=stable&native=4&version=1.0.5',
    ])
  })

  test('returns a verified newer manifest', async () => {
    respond(() => Response.json(signed()))
    expect((await checkForUpdate(config, memoryStore().store))?.version).toBe('1.1.0')
  })

  test('throws when the pinned key does not match', async () => {
    respond(() => Response.json(signed()))
    const other = Buffer.from(ed25519.getPublicKey(new Uint8Array(32).fill(9))).toString('base64')
    const attempt = checkForUpdate({ ...config, trustedKeys: { k1: other } }, memoryStore().store)
    await expect(attempt).rejects.toThrow('manifest rejected')
  })

  test('ignores a downgrade, a newer native build and a rejected version', async () => {
    respond(() => Response.json(signed({ version: '0.9.0' })))
    expect(await checkForUpdate(config, memoryStore().store)).toBeNull()
    respond(() => Response.json(signed({ minNative: 2 })))
    expect(await checkForUpdate(config, memoryStore().store)).toBeNull()
    respond(() => Response.json(signed()))
    expect(await checkForUpdate(config, memoryStore({ rejectedVersion: () => '1.1.0' }).store)).toBeNull()
  })
})

describe('downloadUpdate', () => {
  test('stores the bytes with their version', async () => {
    respond(() => new Response(bundle))
    const { store, saved } = memoryStore()
    await downloadUpdate(signed(), store)
    expect(saved).toEqual([{ version: '1.1.0', bytes: bundle.length }])
  })

  test('stores nothing when size or digest differ', async () => {
    const { store, saved } = memoryStore()
    respond(() => new Response('short'))
    await expect(downloadUpdate(signed(), store)).rejects.toThrow('bytes')
    respond(() => new Response('hermes bytecodE'))
    await expect(downloadUpdate(signed(), store)).rejects.toThrow('digest')
    expect(saved).toEqual([])
  })
})
