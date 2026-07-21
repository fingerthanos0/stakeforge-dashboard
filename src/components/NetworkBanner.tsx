import { Alert } from '@mui/material'
import { useWalletContext } from '../features/wallet/WalletProvider'

export function NetworkBanner() {
  const { state } = useWalletContext()

  if (state.status !== 'connected' || state.isSupportedNetwork) {
    return null
  }

  return (
    <Alert severity="warning" variant="filled">
      Unsupported network{state.networkName ? ` (${state.networkName})` : ''}. Switch
      MetaMask to Sepolia to use staking features.
    </Alert>
  )
}
