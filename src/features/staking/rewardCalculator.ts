export function calculatePendingReward({
  stakedBaseUnits,
  stakedAt,
  now,
  ratePerSecondPpm,
}: {
  stakedBaseUnits: bigint
  stakedAt: number | null
  now: number
  ratePerSecondPpm: bigint
}): bigint {
  if (stakedAt === null || stakedBaseUnits <= 0n) {
    return 0n
  }

  const elapsedMilliseconds = BigInt(Math.max(0, now - stakedAt))

  return (stakedBaseUnits * elapsedMilliseconds * ratePerSecondPpm) / (1_000_000n * 1_000n)
}
