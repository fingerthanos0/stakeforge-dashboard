import { describe, expect, it } from 'vitest'
import { calculatePendingReward } from './rewardCalculator'

const RATE = 10n // ppm per second
const START = 1_753_000_000_000 // an arbitrary realistic Date.now() value

describe('calculatePendingReward', () => {
  it('returns zero when there is no active stake (stakedAt is null)', () => {
    const reward = calculatePendingReward({
      stakedBaseUnits: 100_000_000n,
      stakedAt: null,
      now: START + 60_000,
      ratePerSecondPpm: RATE,
    })

    expect(reward).toBe(0n)
  })

  it('returns zero when the staked amount is zero', () => {
    const reward = calculatePendingReward({
      stakedBaseUnits: 0n,
      stakedAt: START,
      now: START + 60_000,
      ratePerSecondPpm: RATE,
    })

    expect(reward).toBe(0n)
  })

  it('returns zero with no elapsed time', () => {
    const reward = calculatePendingReward({
      stakedBaseUnits: 100_000_000n,
      stakedAt: START,
      now: START,
      ratePerSecondPpm: RATE,
    })

    expect(reward).toBe(0n)
  })

  it('accrues reward proportional to staked amount and elapsed time', () => {
    const reward = calculatePendingReward({
      stakedBaseUnits: 100_000_000n, // 100 SPT
      stakedAt: START,
      now: START + 60_000, // 60 seconds later
      ratePerSecondPpm: RATE,
    })

    // 100 SPT * 60s * 10ppm = 60,000 base units (0.06 SPT)
    expect(reward).toBe(60_000n)
  })

  it('clamps negative elapsed time (clock skew) to zero instead of a negative reward', () => {
    const reward = calculatePendingReward({
      stakedBaseUnits: 100_000_000n,
      stakedAt: START,
      now: START - 5_000,
      ratePerSecondPpm: RATE,
    })

    expect(reward).toBe(0n)
  })
})
