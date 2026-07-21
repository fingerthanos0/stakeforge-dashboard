import { Container, Stack, Typography } from '@mui/material'
import { WalletProvider } from '../features/wallet/WalletProvider'
import { WalletCard } from '../components/WalletCard'
import { NetworkBanner } from '../components/NetworkBanner'

function App() {
  return (
    <WalletProvider>
      <Container maxWidth="sm" sx={{ py: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h4" component="h1">
            StakePulse
          </Typography>
          <WalletCard />
          <NetworkBanner />
        </Stack>
      </Container>
    </WalletProvider>
  )
}

export default App
