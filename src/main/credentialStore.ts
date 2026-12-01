import { Credentials } from '../shared/linkup'
import { EncryptedFile } from './encryptedFile'

/** The subset of Electron's safeStorage we use; injectable for tests. */
export interface SafeStorageLike {
  isAvailable(): Promise<boolean>
  encrypt(plain: string): Promise<Buffer>
  decrypt(encrypted: Buffer): Promise<string>
}

/** Adapts Electron's safeStorage (async API) to SafeStorageLike. */
export const toSafeStorage = (s: {
  isAsyncEncryptionAvailable(): Promise<boolean>
  encryptStringAsync(plain: string): Promise<Buffer>
  decryptStringAsync(encrypted: Buffer): Promise<{ result: string }>
}): SafeStorageLike => ({
  isAvailable: () => s.isAsyncEncryptionAvailable(),
  encrypt: (plain) => s.encryptStringAsync(plain),
  decrypt: async (encrypted) => (await s.decryptStringAsync(encrypted)).result,
})

/** One LibreLinkUp login. Each login is one view in the UI. */
export type LinkUpAccount = Credentials & { id: string; kind?: 'linkup' }

/** A Nightscout site read as a reading source; one patient per site. */
export type NightscoutAccount = {
  id: string
  kind: 'nightscout'
  url: string
  /** Empty for sites that allow public reads. */
  apiSecret: string
  /** Shown as the patient's name. */
  name: string
}

export type StoredAccount = LinkUpAccount | NightscoutAccount

/** Id for a stored login without one (older files): the lower-cased username. */
const legacyId = (username: string) => username.trim().toLowerCase()

type RawAccount = { kind?: string; url?: string; username?: string; password?: string; country?: string }

const valid = (raw: unknown): raw is StoredAccount => {
  const a = raw as RawAccount | null | undefined
  return a?.kind === 'nightscout' ? !!a.url : !!(a?.username && a?.password && a?.country)
}

/**
 * LibreLinkUp credentials (any number of logins) encrypted with the OS
 * keychain (safeStorage). Refuses to write when encryption is unavailable
 * instead of falling back to plaintext.
 */
export class CredentialStore {
  private readonly file: EncryptedFile

  constructor(file: string, safe: SafeStorageLike) {
    this.file = new EncryptedFile(file, safe)
  }

  saveAll(accounts: StoredAccount[]): Promise<void> {
    return this.file.write(accounts)
  }

  /**
   * Empty when nothing is stored; throws when the stored logins cannot be read.
   * Reads the older single-login format too.
   */
  async loadAll(): Promise<StoredAccount[]> {
    const parsed = await this.file.read()
    if (parsed === undefined) return []
    const list: unknown[] = Array.isArray(parsed) ? parsed : [parsed]
    return list
      .filter(valid)
      .map((a) => ({ ...a, id: a.id || legacyId((a as Credentials).username) }) as StoredAccount)
  }

  clear(): void {
    this.file.remove()
  }
}
