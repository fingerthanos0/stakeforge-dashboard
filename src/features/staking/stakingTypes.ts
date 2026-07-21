export type TransactionStatus = 'idle' | 'pending' | 'confirmed' | 'failed'

export type TransactionAction = 'stake' | 'unstake'

export type MockTransactionReceipt = {
  transactionHash: string
  blockNumber: number
  timestamp: number
  action: TransactionAction
  amountBaseUnits: string
  status: 'success'
}

export type StakingState = {
  availableBalanceBaseUnits: bigint
  stakedBaseUnits: bigint
  accumulatedRewardBaseUnits: bigint
  stakedAt: number | null
  transactionStatus: TransactionStatus
  activeAction: TransactionAction | null
  receipt: MockTransactionReceipt | null
  error: string | null
}
