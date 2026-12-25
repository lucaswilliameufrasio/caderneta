export { Ota } from './Ota.nitro'
export { checkForUpdate, downloadUpdate, installedVersion, isNewer } from './client'
export type { OtaConfig, OtaStore } from './client'
export { manifestPayload, verifyManifest, base64Decode } from './manifest'
export type {
  Manifest,
  ManifestSignature,
  SignedManifest,
  TrustedKeys,
  VerifyVerdict,
  ExpectedManifest,
} from './manifest'
