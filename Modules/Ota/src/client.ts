import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { verifyManifest, type Manifest, type TrustedKeys } from './manifest'

/** What the client needs from the native module. A plain object in tests. */
export type OtaStore = {
  nativeBuild(): number
  storedVersion(): string
  rejectedVersion(): string
  store(bytes: ArrayBuffer, version: string): void
}

export type OtaConfig = {
  /** Origin of the Pocket OTA API. Empty turns updates off: no request is made. */
  server: string
  app: string
  platform: string
  channel: string
  /** Version shipped in this bundle. */
  version: string
  trustedKeys: TrustedKeys
}

/** The version a restart would run: the stored bundle, or the shipped one. */
export function installedVersion(config: OtaConfig, store: OtaStore): string {
  const stored = store.storedVersion()
  return stored === '' ? config.version : stored
}

/** Numeric `x.y.z` comparison. Anything malformed is never newer. */
export function isNewer(candidate: string, current: string): boolean {
  const pattern = /^\d{1,10}\.\d{1,10}\.\d{1,10}$/
  if (!pattern.test(candidate) || !pattern.test(current)) {
    return false
  }
  const left = candidate.split('.').map(Number)
  const right = current.split('.').map(Number)
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) {
      return left[index] > right[index]
    }
  }
  return false
}

/**
 * Returns the verified manifest of a newer bundle, or null when there is none.
 *
 * Throws when the signature does not verify: "no update" is a safe state, "an
 * unverified update" is not.
 */
export async function checkForUpdate(config: OtaConfig, store: OtaStore): Promise<Manifest | null> {
  if (config.server === '') {
    return null
  }
  const native = store.nativeBuild()
  const installed = installedVersion(config, store)
  const query = `channel=${config.channel}&native=${native}&version=${installed}`
  const response = await fetch(`${config.server}/v1/apps/${config.app}/manifest/${config.platform}?${query}`)
  if (response.status === 204) {
    return null
  }
  if (!response.ok) {
    throw new Error(`manifest ${response.status}`)
  }
  const manifest = (await response.json()) as Manifest
  const verdict = verifyManifest(manifest, config.trustedKeys, {
    app: config.app,
    platform: config.platform,
    channel: config.channel,
  })
  if (!verdict.ok) {
    throw new Error(`manifest rejected: ${verdict.reason}`)
  }
  // The server filters these too, but it is not the one that has to start up.
  if (manifest.minNative > native || !isNewer(manifest.version, installed)) {
    return null
  }
  // It already failed to start here; downloading it again would only loop.
  if (manifest.version === store.rejectedVersion()) {
    return null
  }
  return manifest
}

/** Downloads the bundle, checks size and digest, and only then stores it. */
export async function downloadUpdate(manifest: Manifest, store: OtaStore): Promise<void> {
  const response = await fetch(manifest.url)
  if (!response.ok) {
    throw new Error(`bundle ${response.status}`)
  }
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength !== manifest.size) {
    throw new Error(`bundle has ${buffer.byteLength} bytes, expected ${manifest.size}`)
  }
  const digest = bytesToHex(sha256(new Uint8Array(buffer)))
  if (digest !== manifest.sha256) {
    throw new Error('bundle digest does not match the manifest')
  }
  store.store(buffer, manifest.version)
}
