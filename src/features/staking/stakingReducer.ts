import { INITIAL_BALANCE_BASE_UNITS } from '../../constants/staking'
import type { MockTransactionReceipt, StakingState, TransactionAction } from './stakingTypes'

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

export type StakingAction =
  | { type: 'TRANSACTION_START'; payload: { action: TransactionAction } }
  | { type: 'TRANSACTION_SUCCESS'; payload: { receipt: MockTransactionReceipt } }
  | { type: 'TRANSACTION_ERROR'; payload: string }

export function stakingReducer(state: StakingState, action: StakingAction): StakingState {
  switch (action.type) {
    case 'TRANSACTION_START':
      return {
        ...state,
        transactionStatus: 'pending',
        activeAction: action.payload.action,
        error: null,
      }

    case 'TRANSACTION_SUCCESS': {
      const { receipt } = action.payload
      const amountBaseUnits = BigInt(receipt.amountBaseUnits)

      if (receipt.action === 'stake') {
        return {
          ...state,
          availableBalanceBaseUnits: state.availableBalanceBaseUnits - amountBaseUnits,
          stakedBaseUnits: state.stakedBaseUnits + amountBaseUnits,
          stakedAt: state.stakedAt ?? receipt.timestamp,
          transactionStatus: 'confirmed',
          activeAction: null,
          receipt,
          error: null,
        }
      }

      return {
        ...state,
        availableBalanceBaseUnits: state.availableBalanceBaseUnits + state.stakedBaseUnits,
        stakedBaseUnits: 0n,
        stakedAt: null,
        transactionStatus: 'confirmed',
        activeAction: null,
        receipt,
        error: null,
      }
    }

    case 'TRANSACTION_ERROR':
      return {
        ...state,
        transactionStatus: 'failed',
        activeAction: null,
        error: action.payload,
      }

    default:
      return state
  }
}
