import type { SafeStorageLike } from '../credentialStore'
import { EncryptedFile } from '../encryptedFile'
import type { RecordingTarget } from './blob'

export type RecordingConfig = {
  target: RecordingTarget
  /** Off until the operator turns it on. */
  enabled: boolean
  /** Epoch ms recording was last turned on; nothing older is ever sent. */
  enabledAt?: number
}

/** Keyed by view key (`<loginId>~<patientId>`). */
export type RecordingConfigs = Record<string, RecordingConfig>

/**
 * Per-patient recording settings, encrypted with safeStorage because they
 * contain AWS keys. Refuses to write plaintext.
 */
export class RecordingConfigStore {
  private readonly file: EncryptedFile

  constructor(file: string, safe: SafeStorageLike) {
    this.file = new EncryptedFile(file, safe)
  }

  /** Empty when nothing is stored; throws when the stored settings cannot be read. */
  async load(): Promise<RecordingConfigs> {
    return ((await this.file.read()) ?? {}) as RecordingConfigs
  }

  save(configs: RecordingConfigs): Promise<void> {
    return this.file.write(configs)
  }

  clear(): void {
    this.file.remove()
  }
}
