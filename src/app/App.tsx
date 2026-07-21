import { Container, Stack, Typography } from '@mui/material'

function App() {
  return (
    <Container maxWidth="sm" sx={{ py: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1">
          StakePulse
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Mock staking dashboard — wallet and staking features coming up.
        </Typography>
      </Stack>
    </Container>
  )
}

export default App
