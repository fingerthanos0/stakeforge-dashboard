import { Alert, Button } from '@mui/material'
import { useWalletContext } from '../features/wallet/WalletProvider'

export function NetworkBanner() {
  const { state, switchToSepolia } = useWalletContext()

  if (state.status !== 'connected' || state.isSupportedNetwork) {
    return null
  }

  return (
    <Alert
      severity="warning"
      variant="filled"
      action={
        <Button color="inherit" size="small" onClick={switchToSepolia}>
          Switch to Sepolia
        </Button>
      }
    >
      Unsupported network{state.networkName ? ` (${state.networkName})` : ''}. Switch
      MetaMask to Sepolia to use staking features.
    </Alert>
  )
}
