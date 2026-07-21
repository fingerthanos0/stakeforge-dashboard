import { Card, CardContent, Stack, Typography } from '@mui/material'
import { useStakingContext } from '../features/staking/StakingProvider'
import { TOKEN_DECIMALS, TOKEN_SYMBOL } from '../constants/staking'
import { formatTokenAmount } from '../utils/amount'

export function TransactionReceiptCard() {
  const { state } = useStakingContext()
  const receipt = state.receipt

  if (!receipt) {
    return null
  }

  const amount = formatTokenAmount(BigInt(receipt.amountBaseUnits), TOKEN_DECIMALS)

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1}>
          <Typography variant="h6" component="h2">
            Simulated transaction receipt
          </Typography>

          <Typography variant="body2">
            Action: {receipt.action === 'stake' ? 'Stake' : 'Unstake'}
          </Typography>
          <Typography variant="body2">Status: {receipt.status}</Typography>
          <Typography variant="body2">
            Amount: {amount} {TOKEN_SYMBOL}
          </Typography>
          {/* Plain text, not a link — this hash is locally generated, not a real on-chain tx. */}
          <Typography
            className="transaction-hash"
            variant="body2"
            sx={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
          >
            Transaction hash: {receipt.transactionHash}
          </Typography>
          <Typography variant="body2">Block number: {receipt.blockNumber}</Typography>
          <Typography variant="body2">
            Timestamp: {new Date(receipt.timestamp).toLocaleString()}
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  )
}
