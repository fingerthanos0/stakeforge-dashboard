import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useWallet } from './useWallet'
import { createFakeEthereum } from '../../test/fakeEthereum'

afterEach(() => {
  delete (window as { ethereum?: unknown }).ethereum
})

describe('useWallet', () => {
  it('reports a provider-unavailable state when window.ethereum is missing', async () => {
    const { result } = renderHook(() => useWallet())

    await waitFor(() => {
      expect(result.current.state.providerAvailable).toBe(false)
    })

    expect(result.current.state.status).toBe('disconnected')
    expect(result.current.state.error).toMatch(/MetaMask/i)
  })

  it('restores an already-authorized session from eth_accounts on mount, without prompting', async () => {
    const fake = createFakeEthereum({ accounts: ['0xAAA0000000000000000000000000000000AAA0'], chainId: '0xaa36a7' })
    ;(window as { ethereum?: unknown }).ethereum = fake.ethereum

    const { result } = renderHook(() => useWallet())

    await waitFor(() => {
      expect(result.current.state.status).toBe('connected')
    })

    expect(result.current.state.account).toBe('0xAAA0000000000000000000000000000000AAA0')
    expect(result.current.state.isSupportedNetwork).toBe(true)
    // eth_requestAccounts (the popup-triggering call) must never fire during silent restore.
    expect(fake.ethereum.request).not.toHaveBeenCalledWith(
      expect.objectContaining({ method: 'eth_requestAccounts' }),
    )
  })

  it('connect() requests accounts and transitions to connected on success', async () => {
    const fake = createFakeEthereum({ accounts: [], chainId: '0xaa36a7' })
    ;(window as { ethereum?: unknown }).ethereum = fake.ethereum
    fake.setAccounts(['0xBBB0000000000000000000000000000000BBB0'])

    const { result } = renderHook(() => useWallet())

    await waitFor(() => {
      expect(result.current.state.providerAvailable).toBe(true)
    })

    await act(async () => {
      await result.current.connect()
    })

    expect(result.current.state.status).toBe('connected')
    expect(result.current.state.account).toBe('0xBBB0000000000000000000000000000000BBB0')
  })

  it('updates the address when accountsChanged fires, with no page reload required', async () => {
    const fake = createFakeEthereum({ accounts: ['0xAAA0000000000000000000000000000000AAA0'], chainId: '0xaa36a7' })
    ;(window as { ethereum?: unknown }).ethereum = fake.ethereum

    const { result } = renderHook(() => useWallet())

    await waitFor(() => {
      expect(result.current.state.account).toBe('0xAAA0000000000000000000000000000000AAA0')
    })

    act(() => {
      fake.emitAccountsChanged(['0xCCC0000000000000000000000000000000CCC0'])
    })

    expect(result.current.state.account).toBe('0xCCC0000000000000000000000000000000CCC0')
    expect(result.current.state.status).toBe('connected')
  })

  it('treats an empty accountsChanged payload as disconnected', async () => {
    const fake = createFakeEthereum({ accounts: ['0xAAA0000000000000000000000000000000AAA0'], chainId: '0xaa36a7' })
    ;(window as { ethereum?: unknown }).ethereum = fake.ethereum

    const { result } = renderHook(() => useWallet())

    await waitFor(() => {
      expect(result.current.state.status).toBe('connected')
    })

    act(() => {
      fake.emitAccountsChanged([])
    })

    expect(result.current.state.status).toBe('disconnected')
    expect(result.current.state.account).toBeNull()
  })

  it('updates network support immediately when chainChanged fires to an unsupported chain', async () => {
    const fake = createFakeEthereum({ accounts: ['0xAAA0000000000000000000000000000000AAA0'], chainId: '0xaa36a7' })
    ;(window as { ethereum?: unknown }).ethereum = fake.ethereum

    const { result } = renderHook(() => useWallet())

    await waitFor(() => {
      expect(result.current.state.isSupportedNetwork).toBe(true)
    })

    act(() => {
      fake.emitChainChanged('0x1')
    })

    expect(result.current.state.isSupportedNetwork).toBe(false)
    expect(result.current.state.networkName).toBe('Ethereum Mainnet')
    // Still connected — only the network-support flag changes, matching the
    // "no silent third state" rule: the banner reacts to isSupportedNetwork.
    expect(result.current.state.status).toBe('connected')
  })
})
