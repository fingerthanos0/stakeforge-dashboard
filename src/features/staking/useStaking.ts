import { useCallback, useReducer, useRef, useState } from 'react'
import { initialStakingState, stakingReducer } from './stakingReducer'
import { simulateTransaction } from './mockTransaction'
import { parseTokenAmount, validateStakeAmount } from '../../utils/amount'
import { TOKEN_DECIMALS } from '../../constants/staking'

export function useStaking() {
  const [state, dispatch] = useReducer(stakingReducer, initialStakingState)
  const [amountInput, setAmountInput] = useState('')
  // Synchronous re-entrancy guard: React state updates aren't visible until
  // the next render, so a second click before that render can't be caught
  // by checking state.transactionStatus alone.
  const pendingRef = useRef(false)

  const amountError = amountInput
    ? validateStakeAmount(amountInput, state.availableBalanceBaseUnits, TOKEN_DECIMALS)
    : null

  const stake = useCallback(async () => {
    if (pendingRef.current || state.transactionStatus === 'pending') {
      return
    }

    const error = validateStakeAmount(amountInput, state.availableBalanceBaseUnits, TOKEN_DECIMALS)

    if (error) {
      dispatch({ type: 'TRANSACTION_ERROR', payload: error })
      return
    }

    const amountBaseUnits = parseTokenAmount(amountInput, TOKEN_DECIMALS)

    pendingRef.current = true
    dispatch({ type: 'TRANSACTION_START', payload: { action: 'stake' } })

    try {
      const receipt = await simulateTransaction('stake', amountBaseUnits)
      dispatch({ type: 'TRANSACTION_SUCCESS', payload: { receipt } })
      setAmountInput('')
    } catch {
      dispatch({ type: 'TRANSACTION_ERROR', payload: 'Stake transaction failed.' })
    } finally {
      pendingRef.current = false
    }
  }, [amountInput, state.availableBalanceBaseUnits, state.transactionStatus])

  const unstake = useCallback(async () => {
    if (pendingRef.current || state.transactionStatus === 'pending') {
      return
    }

    if (state.stakedBaseUnits <= 0n) {
      return
    }

    pendingRef.current = true
    dispatch({ type: 'TRANSACTION_START', payload: { action: 'unstake' } })

    try {
      const receipt = await simulateTransaction('unstake', state.stakedBaseUnits)
      dispatch({ type: 'TRANSACTION_SUCCESS', payload: { receipt } })
    } catch {
      dispatch({ type: 'TRANSACTION_ERROR', payload: 'Unstake transaction failed.' })
    } finally {
      pendingRef.current = false
    }
  }, [state.transactionStatus, state.stakedBaseUnits])

  return {
    state,
    amountInput,
    setAmountInput,
    amountError,
    stake,
    unstake,
  }
}
