import { Ota, checkForUpdate, downloadUpdate, type OtaConfig } from 'app-ota'
import { Platform } from 'nitro-ui-core'

import { OTA_KEYS, OTA_SERVER } from './ota-local'

/**
 * Updates of the JavaScript part through Pocket OTA. Native code only changes
 * through the store. The request says the app version and build, nothing about
 * the person or the shifts.
 */
const config: OtaConfig = {
  server: OTA_SERVER,
  app: 'caderneta',
  platform: Platform.select({ ios: 'ios', android: 'android' }) ?? 'android',
  channel: 'stable',
  /** Shipped version, baked at build time. Keep equal to `sinete-app.toml`. */
  version: '1.2.0',
  trustedKeys: OTA_KEYS,
}

const ota = new Ota()

/** Call once the first screen is up: an update that never gets here is discarded. */
export function confirmLaunch(): void {
  ota.confirmLaunch()
}

/** Downloads a newer verified bundle and returns its version, or null when there is none. */
export async function fetchUpdate(): Promise<string | null> {
  const manifest = await checkForUpdate(config, ota)
  if (manifest === null) {
    return null
  }
  await downloadUpdate(manifest, ota)
  return manifest.version
}

/** Restarts the JavaScript runtime so the stored bundle takes over now. */
export function applyUpdate(): void {
  ota.reload()
}
