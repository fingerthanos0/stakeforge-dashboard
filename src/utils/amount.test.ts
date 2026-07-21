import { describe, expect, it } from 'vitest'
import { formatTokenAmount, parseTokenAmount, validateStakeAmount } from './amount'

describe('parseTokenAmount', () => {
  it('parses a whole number into base units', () => {
    expect(parseTokenAmount('100', 6)).toBe(100_000_000n)
  })

  it('parses a fractional amount into base units', () => {
    expect(parseTokenAmount('12.5', 6)).toBe(12_500_000n)
  })

  it('parses the smallest representable unit', () => {
    expect(parseTokenAmount('0.000001', 6)).toBe(1n)
  })

  it('parses an amount with no fractional part after the decimal point', () => {
    expect(parseTokenAmount('5.', 6)).toBe(5_000_000n)
  })
})

describe('formatTokenAmount', () => {
  it('formats a whole amount without a trailing decimal point', () => {
    expect(formatTokenAmount(100_000_000n, 6)).toBe('100')
  })

  it('formats a fractional amount, trimming trailing zeros', () => {
    expect(formatTokenAmount(12_500_000n, 6)).toBe('12.5')
  })

  it('formats zero as a plain "0"', () => {
    expect(formatTokenAmount(0n, 6)).toBe('0')
  })
})

describe('validateStakeAmount', () => {
  const balance = 100_000_000n // 100 SPT at 6 decimals

  it('rejects an empty amount', () => {
    expect(validateStakeAmount('', balance, 6)).toMatch(/enter an amount/i)
  })

  it('rejects a non-numeric or malformed amount', () => {
    expect(validateStakeAmount('abc', balance, 6)).toMatch(/valid amount/i)
    expect(validateStakeAmount('1e5', balance, 6)).toMatch(/valid amount/i)
    expect(validateStakeAmount('1.2345678', balance, 6)).toMatch(/valid amount/i)
  })

  it('rejects a zero amount', () => {
    expect(validateStakeAmount('0', balance, 6)).toMatch(/greater than zero/i)
  })

  it('rejects an amount exceeding the available balance', () => {
    expect(validateStakeAmount('100.000001', balance, 6)).toMatch(/exceeds available balance/i)
  })

  it('accepts a valid amount within balance', () => {
    expect(validateStakeAmount('50.5', balance, 6)).toBeNull()
  })

  it('accepts an amount exactly equal to the available balance', () => {
    expect(validateStakeAmount('100', balance, 6)).toBeNull()
  })
})
