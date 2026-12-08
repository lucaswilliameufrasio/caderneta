import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Storage'

/**
 * Small, synchronous file store. The ledger is a few kilobytes of JSON, so a
 * synchronous read at launch and a write per edit are cheap; a database would
 * be more machinery than the app needs.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridStorage' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridStorage' } })
export declare class Storage extends HybridObject {
  public constructor()

  /** Reads `key` as UTF-8, or an empty string when it does not exist. */
  read(key: string): string

  /** Writes atomically, replacing whatever was there. */
  write(key: string, value: string): void

  /** Deletes `key`; a missing key is not an error. */
  remove(key: string): void
}
