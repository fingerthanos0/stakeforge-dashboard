import { describe, expect, it } from 'vitest'
import { maskAddress } from './walletUtils'

describe('maskAddress', () => {
  it('masks a standard 20-byte address to 0x1a2b...3c4d form', () => {
    expect(maskAddress('0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9c4d')).toBe('0x1a2b...9c4d')
  })

  it('returns short strings unchanged instead of over-truncating', () => {
    expect(maskAddress('0x1234')).toBe('0x1234')
  })

  it('returns strings at the exact 10-character boundary unchanged', () => {
    expect(maskAddress('0x12345678')).toBe('0x12345678')
  })
})
