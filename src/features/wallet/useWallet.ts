import { useCallback, useEffect, useMemo, useReducer } from 'react'
import { initialWalletState, walletReducer } from './walletReducer'
import { maskAddress } from './walletUtils'
import { getProviderUnavailableMessage, isMobileUserAgent } from './mobileProvider'
import { SEPOLIA_CHAIN_PARAMS, SUPPORTED_STAKING_CHAIN_ID } from '../../constants/networks'

function getErrorCode(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'code' in error) {
    return (error as { code?: number }).code
  }

  return undefined
}

function getConnectErrorMessage(error: unknown): string {
  const code = getErrorCode(error)

  if (code === 4001) {
    return 'Connection request was rejected.'
  }

  if (code === -32002) {
    return 'A MetaMask connection request is already pending. Open MetaMask to continue.'
  }

  return 'Unable to connect to MetaMask.'
}

export function useWallet() {
  const [state, dispatch] = useReducer(walletReducer, initialWalletState)
  const isMobile = useMemo(() => isMobileUserAgent(), [])

  useEffect(() => {
    const ethereum = window.ethereum

    if (!ethereum) {
      dispatch({
        type: 'PROVIDER_UNAVAILABLE',
        payload: getProviderUnavailableMessage(isMobile),
      })
      return
    }

    let cancelled = false

    const initialize = async () => {
      try {
        const [accounts, chainId] = await Promise.all([
          ethereum.request<string[]>({ method: 'eth_accounts' }),
          ethereum.request<string>({ method: 'eth_chainId' }),
        ])

        if (cancelled) {
          return
        }

        dispatch({
          type: 'INITIALIZED',
          payload: { account: accounts[0] ?? null, chainId },
        })
      } catch {
        if (cancelled) {
          return
        }

        dispatch({
          type: 'INITIALIZATION_FAILED',
          payload: 'Unable to read wallet state',
        })
      }
    }

    void initialize()

    return () => {
      cancelled = true
    }
  }, [isMobile])

  useEffect(() => {
    const ethereum = window.ethereum

    if (!ethereum) {
      return
    }

    const handleAccountsChanged = (accounts: string[]) => {
      dispatch({ type: 'ACCOUNTS_CHANGED', payload: accounts })
    }

    const handleChainChanged = (chainId: string) => {
      dispatch({ type: 'CHAIN_CHANGED', payload: chainId })
    }

    ethereum.on('accountsChanged', handleAccountsChanged)
    ethereum.on('chainChanged', handleChainChanged)

    return () => {
      ethereum.removeListener('accountsChanged', handleAccountsChanged)
      ethereum.removeListener('chainChanged', handleChainChanged)
    }
  }, [])

  const connect = useCallback(async () => {
    const ethereum = window.ethereum

    if (!ethereum) {
      dispatch({
        type: 'PROVIDER_UNAVAILABLE',
        payload: getProviderUnavailableMessage(isMobile),
      })
      return
    }

    dispatch({ type: 'CONNECT_START' })

    try {
      const accounts = await ethereum.request<string[]>({
        method: 'eth_requestAccounts',
      })

      if (!accounts[0]) {
        dispatch({ type: 'CONNECT_ERROR', payload: 'No account was authorized.' })
        return
      }

      const chainId = await ethereum.request<string>({ method: 'eth_chainId' })

      dispatch({
        type: 'CONNECT_SUCCESS',
        payload: { account: accounts[0], chainId },
      })
    } catch (error) {
      dispatch({ type: 'CONNECT_ERROR', payload: getConnectErrorMessage(error) })
    }
  }, [isMobile])

  const switchToSepolia = useCallback(async () => {
    const ethereum = window.ethereum

    if (!ethereum) {
      return
    }

    try {
      await ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: SUPPORTED_STAKING_CHAIN_ID }],
      })
    } catch (error) {
      if (getErrorCode(error) === 4902) {
        try {
          await ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [SEPOLIA_CHAIN_PARAMS],
          })
          await ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: SUPPORTED_STAKING_CHAIN_ID }],
          })
        } catch {
          dispatch({
            type: 'NETWORK_SWITCH_ERROR',
            payload: 'Unable to add Sepolia to MetaMask.',
          })
        }
        return
      }

      dispatch({ type: 'NETWORK_SWITCH_ERROR', payload: 'Unable to switch to Sepolia.' })
    }
  }, [])

  return {
    state,
    connect,
    switchToSepolia,
    maskedAddress: state.account ? maskAddress(state.account) : null,
    isMobile,
  }
}
