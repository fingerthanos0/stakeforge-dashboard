import {
  Alert,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material'
import { useWalletContext } from '../features/wallet/WalletProvider'
import { getMetaMaskDeepLink } from '../features/wallet/mobileProvider'

export function WalletCard() {
  const { state, connect, maskedAddress, isMobile } = useWalletContext()
  const isConnected = state.status === 'connected' && maskedAddress
  const showDeepLink = isMobile && !state.providerAvailable

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="h6" component="h2">
            Wallet
          </Typography>

          {state.error && <Alert severity="warning">{state.error}</Alert>}

          {isConnected ? (
            <Typography
              className="wallet-address"
              variant="body1"
              sx={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
            >
              {maskedAddress}
            </Typography>
          ) : showDeepLink ? (
            <Button variant="contained" href={getMetaMaskDeepLink()}>
              Open in MetaMask
            </Button>
          ) : (
            <Button
              variant="contained"
              onClick={connect}
              disabled={!state.providerAvailable || state.status === 'connecting'}
              startIcon={
                state.status === 'connecting' ? (
                  <CircularProgress size={16} color="inherit" />
                ) : undefined
              }
            >
              {state.status === 'connecting' ? 'Connecting…' : 'Connect Wallet'}
            </Button>
          )}
        </Stack>
      </CardContent>
    </Card>
  )
}
