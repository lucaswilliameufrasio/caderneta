import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Transfer'

/**
 * File hand-off with the system: the share sheet for CSV and backup exports,
 * and the document picker for restoring a backup. Neither asks for storage
 * permission — the system grants access to the one file at a time.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridTransfer' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridTransfer' } })
export declare class Transfer extends HybridObject {
  public constructor()

  /**
   * Opens the share sheet with a file named `filename` whose text is
   * `content`. Resolves when the sheet is presented.
   */
  shareFile(filename: string, content: string, mimeType: string): Promise<void>

  /**
   * Opens the system picker for a text/JSON file and resolves with its content.
   * Cancelling resolves with an empty string.
   */
  pickTextFile(): Promise<string>
}
