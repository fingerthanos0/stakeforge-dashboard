import { getNetworkName, isSupportedStakingChain } from '../../constants/networks'
import type { WalletState } from './walletTypes'

export const initialWalletState: WalletState = {
  providerAvailable: false,
  status: 'idle',
  account: null,
  chainId: null,
  networkName: '',
  isSupportedNetwork: false,
  error: null,
}

export type WalletAction =
  | { type: 'PROVIDER_UNAVAILABLE'; payload: string }
  | { type: 'INITIALIZED'; payload: { account: string | null; chainId: string } }
  | { type: 'INITIALIZATION_FAILED'; payload: string }
  | { type: 'CONNECT_START' }
  | { type: 'CONNECT_SUCCESS'; payload: { account: string; chainId: string } }
  | { type: 'CONNECT_ERROR'; payload: string }
  | { type: 'ACCOUNTS_CHANGED'; payload: string[] }
  | { type: 'CHAIN_CHANGED'; payload: string }
  | { type: 'NETWORK_SWITCH_ERROR'; payload: string }

export function walletReducer(state: WalletState, action: WalletAction): WalletState {
  switch (action.type) {
    case 'PROVIDER_UNAVAILABLE':
      return {
        ...initialWalletState,
        providerAvailable: false,
        status: 'disconnected',
        error: action.payload,
      }

    case 'INITIALIZED': {
      const { account, chainId } = action.payload
      return {
        ...state,
        providerAvailable: true,
        status: account ? 'connected' : 'disconnected',
        account,
        chainId,
        networkName: getNetworkName(chainId),
        isSupportedNetwork: isSupportedStakingChain(chainId),
        error: null,
      }
    }

    case 'INITIALIZATION_FAILED':
      return {
        ...state,
        providerAvailable: true,
        status: 'error',
        error: action.payload,
      }

    case 'CONNECT_START':
      return {
        ...state,
        status: 'connecting',
        error: null,
      }

    case 'CONNECT_SUCCESS': {
      const { account, chainId } = action.payload
      return {
        ...state,
        providerAvailable: true,
        status: 'connected',
        account,
        chainId,
        networkName: getNetworkName(chainId),
        isSupportedNetwork: isSupportedStakingChain(chainId),
        error: null,
      }
    }

    case 'CONNECT_ERROR':
      return {
        ...state,
        status: 'error',
        error: action.payload,
      }

    case 'ACCOUNTS_CHANGED': {
      const [account] = action.payload

      if (!account) {
        return {
          ...state,
          status: 'disconnected',
          account: null,
          error: null,
        }
      }

      return {
        ...state,
        status: 'connected',
        account,
        error: null,
      }
    }

    case 'CHAIN_CHANGED': {
      const chainId = action.payload

      return {
        ...state,
        chainId,
        networkName: getNetworkName(chainId),
        isSupportedNetwork: isSupportedStakingChain(chainId),
        error: null,
      }
    }

    // The wallet is still connected on an unsupported chain — only the
    // error message is set, not `status`, so the banner and address stay put.
    case 'NETWORK_SWITCH_ERROR':
      return {
        ...state,
        error: action.payload,
      }

    default:
      return state
  }
}
