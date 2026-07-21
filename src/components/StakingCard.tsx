import {
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useWalletContext } from '../features/wallet/WalletProvider'
import { useStakingContext } from '../features/staking/StakingProvider'
import { TOKEN_DECIMALS, TOKEN_SYMBOL } from '../constants/staking'
import { formatTokenAmount } from '../utils/amount'

export function StakingCard() {
  const { state: walletState } = useWalletContext()
  const { state, amountInput, setAmountInput, amountError, stake, unstake } =
    useStakingContext()

  const isLocked = walletState.status !== 'connected' || !walletState.isSupportedNetwork
  const isPending = state.transactionStatus === 'pending'

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="h6" component="h2">
            Staking
          </Typography>

          <Typography variant="body2" color="text.secondary">
            Available: {formatTokenAmount(state.availableBalanceBaseUnits, TOKEN_DECIMALS)}{' '}
            {TOKEN_SYMBOL}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Staked: {formatTokenAmount(state.stakedBaseUnits, TOKEN_DECIMALS)} {TOKEN_SYMBOL}
          </Typography>

          <TextField
            label="Amount"
            value={amountInput}
            onChange={(event) => setAmountInput(event.target.value)}
            error={Boolean(amountError)}
            helperText={amountError ?? ' '}
            disabled={isLocked || isPending}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            fullWidth
          />

          {state.error && (
            <Typography variant="body2" color="error">
              {state.error}
            </Typography>
          )}

          <Stack direction="row" spacing={1.5}>
            <Button
              variant="contained"
              fullWidth
              onClick={stake}
              disabled={isLocked || isPending || !amountInput || Boolean(amountError)}
              startIcon={
                isPending && state.activeAction === 'stake' ? (
                  <CircularProgress size={16} color="inherit" />
                ) : undefined
              }
            >
              Stake
            </Button>
            <Button
              variant="outlined"
              fullWidth
              onClick={unstake}
              disabled={isLocked || isPending || state.stakedBaseUnits <= 0n}
              startIcon={
                isPending && state.activeAction === 'unstake' ? (
                  <CircularProgress size={16} />
                ) : undefined
              }
            >
              Unstake
            </Button>
          </Stack>

          {isLocked && (
            <Typography variant="caption" color="text.secondary">
              Connect your wallet on Sepolia to use staking.
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  )
}
