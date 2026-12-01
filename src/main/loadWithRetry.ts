export type RetryOptions = {
  /** Named in the log. */
  what: string
  /** Called after each failed attempt. */
  onFailure?: () => void
  baseDelayMs?: number
  maxDelayMs?: number
}

/**
 * Runs `load` until it succeeds, doubling the delay after each failure. Returns
 * a function that cancels further attempts.
 */
export function loadWithRetry(load: () => Promise<unknown>, options: RetryOptions): () => void {
  const { what, onFailure, baseDelayMs = 1000, maxDelayMs = 60_000 } = options
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  let failures = 0

  const attempt = async () => {
    try {
      await load()
      // A warning so that packaged builds, which drop info messages, record the recovery.
      if (failures) console.warn(`Loaded ${what} after ${failures} failed attempt(s)`)
    } catch (e) {
      if (stopped) return
      const delay = Math.min(maxDelayMs, baseDelayMs * 2 ** failures)
      failures += 1
      // Quiet once the delay has stopped growing, so a lasting failure does not fill the log.
      if (baseDelayMs * 2 ** (failures - 2) < maxDelayMs) {
        console.warn(`Could not load ${what} (attempt ${failures}), will retry:`, e instanceof Error ? e.message : e)
      }
      timer = setTimeout(() => void attempt(), delay)
      onFailure?.()
    }
  }
  void attempt()

  return () => {
    stopped = true
    if (timer) clearTimeout(timer)
  }
}
