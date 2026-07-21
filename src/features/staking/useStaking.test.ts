import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStaking } from './useStaking'
import { INITIAL_BALANCE_BASE_UNITS } from '../../constants/staking'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useStaking', () => {
  it('enters pending state immediately after stake() is called', async () => {
    const { result } = renderHook(() => useStaking('0xAAA...', '0xaa36a7'))

    act(() => {
      result.current.setAmountInput('10')
    })

    act(() => {
      void result.current.stake()
    })

    expect(result.current.state.transactionStatus).toBe('pending')
    expect(result.current.state.activeAction).toBe('stake')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
  })

  it('blocks a duplicate stake() call fired before the first has resolved', async () => {
    const { result } = renderHook(() => useStaking('0xAAA...', '0xaa36a7'))

    act(() => {
      result.current.setAmountInput('10')
    })

    await act(async () => {
      // Both calls share the same closure/pendingRef since no render happens
      // between them — the second must be a no-op, not a second transaction.
      void result.current.stake()
      void result.current.stake()
      await vi.advanceTimersByTimeAsync(2000)
    })

    expect(result.current.state.stakedBaseUnits).toBe(10_000_000n)
    expect(result.current.state.availableBalanceBaseUnits).toBe(
      INITIAL_BALANCE_BASE_UNITS - 10_000_000n,
    )
  })

  it('produces a receipt and updates balances only after the ~2s mining delay', async () => {
    const { result } = renderHook(() => useStaking('0xAAA...', '0xaa36a7'))

    act(() => {
      result.current.setAmountInput('10')
    })

    act(() => {
      void result.current.stake()
    })

    // Before the delay elapses, nothing should have been applied yet.
    expect(result.current.state.receipt).toBeNull()
    expect(result.current.state.stakedBaseUnits).toBe(0n)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })

    expect(result.current.state.transactionStatus).toBe('confirmed')
    expect(result.current.state.receipt?.action).toBe('stake')
    expect(result.current.state.stakedBaseUnits).toBe(10_000_000n)
    expect(result.current.state.availableBalanceBaseUnits).toBe(
      INITIAL_BALANCE_BASE_UNITS - 10_000_000n,
    )
  })

  it('realizes reward accrued while staked when unstaking (catches up after elapsed time)', async () => {
    const { result } = renderHook(() => useStaking('0xAAA...', '0xaa36a7'))

    act(() => {
      result.current.setAmountInput('100')
    })

    await act(async () => {
      void result.current.stake()
      await vi.advanceTimersByTimeAsync(2000)
    })

    expect(result.current.state.stakedBaseUnits).toBe(100_000_000n)

    // 60 seconds pass while staked — e.g. the tab was backgrounded and throttled.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000)
    })

    await act(async () => {
      void result.current.unstake()
      await vi.advanceTimersByTimeAsync(2000)
    })

    // 100 SPT staked for 62s total (60s idle + 2s unstake mining delay) at 10ppm/s.
    const expectedReward = (100_000_000n * 62n * 10n) / 1_000_000n
    expect(result.current.state.accumulatedRewardBaseUnits).toBe(expectedReward)
    expect(result.current.state.stakedBaseUnits).toBe(0n)
    expect(result.current.state.stakedAt).toBeNull()
  })

  it('discards a pending stake if the account changes mid-transaction', async () => {
    const { result, rerender } = renderHook(
      ({ account, chainId }: { account: string | null; chainId: string | null }) =>
        useStaking(account, chainId),
      { initialProps: { account: '0xAAA...' as string | null, chainId: '0xaa36a7' as string | null } },
    )

    act(() => {
      result.current.setAmountInput('10')
    })

    act(() => {
      void result.current.stake()
    })

    expect(result.current.state.transactionStatus).toBe('pending')

    // The user switches to a different account inside MetaMask mid-flight.
    rerender({ account: '0xBBB...', chainId: '0xaa36a7' })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })

    expect(result.current.state.transactionStatus).toBe('failed')
    expect(result.current.state.error).toMatch(/wallet context changed/i)
    expect(result.current.state.stakedBaseUnits).toBe(0n)
    expect(result.current.state.availableBalanceBaseUnits).toBe(INITIAL_BALANCE_BASE_UNITS)
  })

  it('discards a pending stake if the network changes mid-transaction', async () => {
    const { result, rerender } = renderHook(
      ({ account, chainId }: { account: string | null; chainId: string | null }) =>
        useStaking(account, chainId),
      { initialProps: { account: '0xAAA...' as string | null, chainId: '0xaa36a7' as string | null } },
    )

    act(() => {
      result.current.setAmountInput('10')
    })

    act(() => {
      void result.current.stake()
    })

    // The user switches from Sepolia to Ethereum Mainnet mid-flight.
    rerender({ account: '0xAAA...', chainId: '0x1' })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })

    expect(result.current.state.transactionStatus).toBe('failed')
    expect(result.current.state.error).toMatch(/wallet context changed/i)
    expect(result.current.state.stakedBaseUnits).toBe(0n)
    expect(result.current.state.availableBalanceBaseUnits).toBe(INITIAL_BALANCE_BASE_UNITS)
  })
})
