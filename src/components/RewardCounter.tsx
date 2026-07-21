import { useEffect, useState } from 'react'
import { Card, CardContent, Stack, Typography } from '@mui/material'
import { useStakingContext } from '../features/staking/StakingProvider'
import { calculatePendingReward } from '../features/staking/rewardCalculator'
import { REWARD_RATE_PER_SECOND_PPM, TOKEN_DECIMALS, TOKEN_SYMBOL } from '../constants/staking'
import { formatTokenAmount } from '../utils/amount'

const TICK_INTERVAL_MS = 250

export function RewardCounter() {
  const { state } = useStakingContext()
  const [now, setNow] = useState(() => Date.now())

  // The interval only triggers a rerender — the reward itself is derived
  // from elapsed wall-clock time below, so throttled background tabs never
  // cause drift, only a delayed-but-correct catch-up on the next tick.
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(Date.now())
    }, TICK_INTERVAL_MS)

    return () => window.clearInterval(intervalId)
  }, [])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setNow(Date.now())
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  const pendingReward = calculatePendingReward({
    stakedBaseUnits: state.stakedBaseUnits,
    stakedAt: state.stakedAt,
    now,
    ratePerSecondPpm: REWARD_RATE_PER_SECOND_PPM,
  })

  const totalReward = state.accumulatedRewardBaseUnits + pendingReward

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={0.5}>
          <Typography variant="h6" component="h2">
            Rewards
          </Typography>
          <Typography variant="h5" sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatTokenAmount(totalReward, TOKEN_DECIMALS)} {TOKEN_SYMBOL}
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  )
}
