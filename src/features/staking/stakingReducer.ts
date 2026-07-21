import { INITIAL_BALANCE_BASE_UNITS } from '../../constants/staking'
import type { StakingState } from './stakingTypes'

export const initialStakingState: StakingState = {
  availableBalanceBaseUnits: INITIAL_BALANCE_BASE_UNITS,
  stakedBaseUnits: 0n,
  accumulatedRewardBaseUnits: 0n,
  stakedAt: null,
  transactionStatus: 'idle',
  activeAction: null,
  receipt: null,
  error: null,
}
