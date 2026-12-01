import fs from 'fs'
import path from 'path'
import type { SafeStorageLike } from './credentialStore'

/**
 * A file encrypted with the OS keychain. A saved file that cannot be read is an
 * error, never "nothing saved", and it is not overwritten until it has been read.
 */
export class EncryptedFile {
  private known = false

  constructor(
    private readonly file: string,
    private readonly safe: SafeStorageLike,
  ) {}

  /** Undefined when nothing is saved; throws when the saved file cannot be read. */
  async read(): Promise<unknown> {
    if (!fs.existsSync(this.file)) return undefined
    if (!(await this.safe.isAvailable())) {
      throw new Error('Secure storage is not available')
    }
    const value: unknown = JSON.parse(await this.safe.decrypt(fs.readFileSync(this.file)))
    this.known = true
    return value
  }

  async write(value: unknown): Promise<void> {
    // Checked before the first await: a value built before the file was read must not replace it.
    if (!this.known && fs.existsSync(this.file)) {
      throw new Error('Saved settings have not been read yet, so they cannot be changed. Try again shortly.')
    }
    if (!(await this.safe.isAvailable())) {
      throw new Error('Secure storage is not available on this system')
    }
    fs.mkdirSync(path.dirname(this.file), { recursive: true })
    fs.writeFileSync(this.file, await this.safe.encrypt(JSON.stringify(value)), { mode: 0o600 })
    this.known = true
  }

  remove(): void {
    fs.rmSync(this.file, { force: true })
  }
}
