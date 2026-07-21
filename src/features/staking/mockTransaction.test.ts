import { describe, expect, it, vi } from 'vitest'
import { createMockBlockNumber, createMockTxHash, simulateTransaction } from './mockTransaction'

describe('createMockTxHash', () => {
  it('produces a 0x-prefixed 64-character hex hash', () => {
    expect(createMockTxHash()).toMatch(/^0x[0-9a-f]{64}$/)
  })

  it('produces a different hash on each call', () => {
    expect(createMockTxHash()).not.toBe(createMockTxHash())
  })
})

describe('createMockBlockNumber', () => {
  it('produces a block number in the expected mainnet-scale range', () => {
    const blockNumber = createMockBlockNumber()

    expect(blockNumber).toBeGreaterThanOrEqual(19_000_000)
    expect(blockNumber).toBeLessThan(20_000_000)
  })
})

describe('simulateTransaction', () => {
  it('resolves with a receipt only after the ~2s mining delay', async () => {
    vi.useFakeTimers()

    const promise = simulateTransaction('stake', 100n)
    let resolved = false
    promise.then(() => {
      resolved = true
    })

    await vi.advanceTimersByTimeAsync(1999)
    expect(resolved).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    const receipt = await promise

    expect(resolved).toBe(true)
    expect(receipt.action).toBe('stake')
    expect(receipt.amountBaseUnits).toBe('100')
    expect(receipt.status).toBe('success')
    expect(receipt.transactionHash).toMatch(/^0x[0-9a-f]{64}$/)

    vi.useRealTimers()
  })
})
