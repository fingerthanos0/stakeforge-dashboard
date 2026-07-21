import { Container, Stack, Typography } from '@mui/material'
import { WalletProvider } from '../features/wallet/WalletProvider'
import { WalletCard } from '../components/WalletCard'

function App() {
  return (
    <WalletProvider>
      <Container maxWidth="sm" sx={{ py: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h4" component="h1">
            StakePulse
          </Typography>
          <WalletCard />
        </Stack>
      </Container>
    </WalletProvider>
  )
}

export default App
