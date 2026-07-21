import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { initialStakingState, stakingReducer } from './stakingReducer'
import { simulateTransaction } from './mockTransaction'
import { parseTokenAmount, validateStakeAmount } from '../../utils/amount'
import { TOKEN_DECIMALS } from '../../constants/staking'

type WalletContext = {
  account: string | null
  chainId: string | null
}

const STALE_CONTEXT_MESSAGE =
  'Wallet context changed while the transaction was pending. The transaction was discarded.'

export function useStaking(walletAccount: string | null, walletChainId: string | null) {
  const [state, dispatch] = useReducer(stakingReducer, initialStakingState)
  const [amountInput, setAmountInput] = useState('')
  // Synchronous re-entrancy guard: React state updates aren't visible until
  // the next render, so a second click before that render can't be caught
  // by checking state.transactionStatus alone.
  const pendingRef = useRef(false)
  // Always holds the latest wallet identity so an in-flight transaction can
  // recheck it after the mining delay, independent of when its closure formed.
  const walletRef = useRef<WalletContext>({ account: walletAccount, chainId: walletChainId })

  useEffect(() => {
    walletRef.current = { account: walletAccount, chainId: walletChainId }
  }, [walletAccount, walletChainId])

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
    const context: WalletContext = { account: walletAccount, chainId: walletChainId }

    pendingRef.current = true
    dispatch({ type: 'TRANSACTION_START', payload: { action: 'stake' } })

    try {
      const receipt = await simulateTransaction('stake', amountBaseUnits)

      if (
        walletRef.current.account !== context.account ||
        walletRef.current.chainId !== context.chainId
      ) {
        dispatch({ type: 'TRANSACTION_ERROR', payload: STALE_CONTEXT_MESSAGE })
        return
      }

      dispatch({ type: 'TRANSACTION_SUCCESS', payload: { receipt } })
      setAmountInput('')
    } catch {
      dispatch({ type: 'TRANSACTION_ERROR', payload: 'Stake transaction failed.' })
    } finally {
      pendingRef.current = false
    }
  }, [amountInput, state.availableBalanceBaseUnits, state.transactionStatus, walletAccount, walletChainId])

  const unstake = useCallback(async () => {
    if (pendingRef.current || state.transactionStatus === 'pending') {
      return
    }

    if (state.stakedBaseUnits <= 0n) {
      return
    }

    const context: WalletContext = { account: walletAccount, chainId: walletChainId }
    const stakedBaseUnits = state.stakedBaseUnits

    pendingRef.current = true
    dispatch({ type: 'TRANSACTION_START', payload: { action: 'unstake' } })

    try {
      const receipt = await simulateTransaction('unstake', stakedBaseUnits)

      if (
        walletRef.current.account !== context.account ||
        walletRef.current.chainId !== context.chainId
      ) {
        dispatch({ type: 'TRANSACTION_ERROR', payload: STALE_CONTEXT_MESSAGE })
        return
      }

      dispatch({ type: 'TRANSACTION_SUCCESS', payload: { receipt } })
    } catch {
      dispatch({ type: 'TRANSACTION_ERROR', payload: 'Unstake transaction failed.' })
    } finally {
      pendingRef.current = false
    }
  }, [state.transactionStatus, state.stakedBaseUnits, walletAccount, walletChainId])

  return {
    state,
    amountInput,
    setAmountInput,
    amountError,
    stake,
    unstake,
  }
}
