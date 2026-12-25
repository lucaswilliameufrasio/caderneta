import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Ota'

/**
 * Native side of over-the-air updates: keeps the downloaded bundle and tells
 * the NitroUI host which one to run (`OTABundleProvider`).
 */
@iOS({ language: 'swift', implementation: { className: 'HybridOta' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridOta' } })
export declare class Ota extends HybridObject {
  public constructor()

  /** Build number of the installed binary (`versionCode` / `CFBundleVersion`). */
  nativeBuild(): number

  /** Version of the stored bundle, or an empty string when there is none. */
  storedVersion(): string

  /** Version that failed to start on this binary, or an empty string. */
  rejectedVersion(): string

  /** Stores the bundle and makes it the one to run on the next start. */
  store(bytes: ArrayBuffer, version: string): void

  /** Marks the running bundle as healthy. Until then a failure discards it. */
  confirmLaunch(): void

  /** Deletes the stored bundle so the next start uses the shipped one. */
  clear(): void

  /** Restarts the JavaScript runtime so the stored bundle takes over now. */
  reload(): void
}
