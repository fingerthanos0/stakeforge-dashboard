import type { MockTransactionReceipt, TransactionAction } from './stakingTypes'

const MINING_DELAY_MS = 2000

export function createMockTxHash(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const hash = Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')

  return `0x${hash}`
}

export function createMockBlockNumber(): number {
  return Math.floor(19_000_000 + Math.random() * 1_000_000)
}

export async function simulateTransaction(
  action: TransactionAction,
  amountBaseUnits: bigint,
): Promise<MockTransactionReceipt> {
  await new Promise((resolve) => {
    window.setTimeout(resolve, MINING_DELAY_MS)
  })

  return {
    transactionHash: createMockTxHash(),
    blockNumber: createMockBlockNumber(),
    timestamp: Date.now(),
    action,
    amountBaseUnits: amountBaseUnits.toString(),
    status: 'success',
  }
}
