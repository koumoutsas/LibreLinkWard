import type { SafeStorageLike } from '../credentialStore'
import { EncryptedFile } from '../encryptedFile'

export type NightscoutConfig = {
  enabled: boolean
  url: string
  apiSecret: string
  deviceName: string
}

export const DEFAULT_DEVICE_NAME = 'LibreLinkWard'

export type NightscoutConfigs = Record<string, NightscoutConfig>

/**
 * Per-patient Nightscout settings, encrypted with safeStorage because they
 * contain API secrets. Refuses to write plaintext.
 */
export class NightscoutConfigStore {
  private readonly file: EncryptedFile

  constructor(file: string, safe: SafeStorageLike) {
    this.file = new EncryptedFile(file, safe)
  }

  /** Empty when nothing is stored; throws when the stored settings cannot be read. */
  async load(): Promise<NightscoutConfigs> {
    return ((await this.file.read()) ?? {}) as NightscoutConfigs
  }

  save(configs: NightscoutConfigs): Promise<void> {
    return this.file.write(configs)
  }
}
