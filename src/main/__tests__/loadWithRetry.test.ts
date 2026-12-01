/** @jest-environment node */
import { loadWithRetry } from '../loadWithRetry'

describe('loadWithRetry', () => {
  let warn: jest.SpyInstance
  beforeEach(() => {
    jest.useFakeTimers()
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('retries with doubling delays until the load succeeds', async () => {
    const load = jest.fn().mockRejectedValueOnce(new Error('locked')).mockRejectedValueOnce(new Error('locked')).mockResolvedValue(1)
    const onFailure = jest.fn()
    loadWithRetry(load, { what: 'x', onFailure })
    await jest.advanceTimersByTimeAsync(999)
    expect(load).toHaveBeenCalledTimes(1)
    await jest.advanceTimersByTimeAsync(1)
    expect(load).toHaveBeenCalledTimes(2)
    await jest.advanceTimersByTimeAsync(2000)
    expect(load).toHaveBeenCalledTimes(3)
    await jest.advanceTimersByTimeAsync(600_000)
    expect(load).toHaveBeenCalledTimes(3)
    expect(onFailure).toHaveBeenCalledTimes(2)
    expect(warn).toHaveBeenLastCalledWith('Loaded x after 2 failed attempt(s)')
  })

  it('caps the delay and stops logging a lasting failure', async () => {
    const load = jest.fn().mockRejectedValue(new Error('locked'))
    const stop = loadWithRetry(load, { what: 'x', baseDelayMs: 10, maxDelayMs: 40 })
    await jest.advanceTimersByTimeAsync(1000)
    expect(load.mock.calls.length).toBeGreaterThan(20)
    expect(warn.mock.calls.length).toBeLessThan(6)
    stop()
    const calls = load.mock.calls.length
    await jest.advanceTimersByTimeAsync(1000)
    expect(load).toHaveBeenCalledTimes(calls)
  })
})
