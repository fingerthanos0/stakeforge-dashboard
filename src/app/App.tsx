import { Container, Stack, Typography } from '@mui/material'
import { WalletProvider } from '../features/wallet/WalletProvider'
import { StakingProvider } from '../features/staking/StakingProvider'
import { WalletCard } from '../components/WalletCard'
import { NetworkBanner } from '../components/NetworkBanner'
import { StakingCard } from '../components/StakingCard'
import { RewardCounter } from '../components/RewardCounter'
import { TransactionReceiptCard } from '../components/TransactionReceiptCard'

function App() {
  return (
    <WalletProvider>
      <StakingProvider>
        <Container maxWidth="sm" sx={{ py: 3 }}>
          <Stack spacing={2}>
            <Typography variant="h4" component="h1">
              StakePulse
            </Typography>
            <WalletCard />
            <NetworkBanner />
            <StakingCard />
            <RewardCounter />
            <TransactionReceiptCard />
          </Stack>
        </Container>
      </StakingProvider>
    </WalletProvider>
  )
}

export default App
