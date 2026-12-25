import type { TrustedKeys } from 'app-ota'

/**
 * Where updates come from and which keys may sign them.
 *
 * This is the committed example. `scripts/ota-local.sh` copies it to
 * `src/ota-local.ts` (ignored by git) when that file is missing. Fill the copy
 * before a release build:
 *
 *   curl -s https://SEU-HOST/v1/signing-key
 *
 * An empty server turns updates off and the app makes no request at all.
 */
export const OTA_SERVER = ''
export const OTA_KEYS: TrustedKeys = {}
