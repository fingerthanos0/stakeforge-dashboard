import { describe, expect, it } from 'vitest'
import { getNetworkName, isSupportedStakingChain } from './networks'

describe('isSupportedStakingChain', () => {
  it('treats Sepolia as the only supported staking chain', () => {
    expect(isSupportedStakingChain('0xaa36a7')).toBe(true)
  })

  it('treats a recognized chain like Ethereum Mainnet as unsupported', () => {
    expect(isSupportedStakingChain('0x1')).toBe(false)
  })

  it('treats an unrecognized chain the same as any other unsupported chain', () => {
    expect(isSupportedStakingChain('0xdeadbeef')).toBe(false)
  })

  it('treats a null chainId as unsupported', () => {
    expect(isSupportedStakingChain(null)).toBe(false)
  })
})

describe('getNetworkName', () => {
  it('resolves known chain IDs to their friendly name', () => {
    expect(getNetworkName('0x1')).toBe('Ethereum Mainnet')
    expect(getNetworkName('0xaa36a7')).toBe('Sepolia')
  })

  it('falls back to a generic label for unknown chain IDs', () => {
    expect(getNetworkName('0xdeadbeef')).toBe('Chain 0xdeadbeef')
  })
})
