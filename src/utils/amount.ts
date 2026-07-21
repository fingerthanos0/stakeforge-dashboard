import { TOKEN_AMOUNT_REGEX } from '../constants/staking'

export function parseTokenAmount(value: string, decimals: number): bigint {
  const [whole, fraction = ''] = value.split('.')
  const normalizedFraction = fraction.padEnd(decimals, '0')

  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt(normalizedFraction || '0')
}

export function formatTokenAmount(amountBaseUnits: bigint, decimals: number): string {
  const divisor = 10n ** BigInt(decimals)
  const whole = amountBaseUnits / divisor
  const fraction = amountBaseUnits % divisor

  if (fraction === 0n) {
    return whole.toString()
  }

  const fractionStr = fraction
    .toString()
    .padStart(decimals, '0')
    .replace(/0+$/, '')

  return `${whole}.${fractionStr}`
}

export function validateStakeAmount(
  value: string,
  availableBalanceBaseUnits: bigint,
  decimals: number,
): string | null {
  if (!value.trim()) {
    return 'Enter an amount to stake.'
  }

  if (!TOKEN_AMOUNT_REGEX.test(value)) {
    return 'Enter a valid amount (up to 6 decimal places).'
  }

  const amountBaseUnits = parseTokenAmount(value, decimals)

  if (amountBaseUnits <= 0n) {
    return 'Amount must be greater than zero.'
  }

  if (amountBaseUnits > availableBalanceBaseUnits) {
    return 'Amount exceeds available balance.'
  }

  return null
}
