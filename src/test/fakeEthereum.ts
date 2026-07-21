import { vi } from 'vitest'

type Listener = (...args: unknown[]) => void

export function createFakeEthereum(initial: { accounts: string[]; chainId: string }) {
  const listeners: Record<string, Listener[]> = {}
  let accounts = initial.accounts
  let chainId = initial.chainId

  const ethereum = {
    request: vi.fn(async ({ method }: { method: string }) => {
      switch (method) {
        case 'eth_accounts':
          return accounts
        case 'eth_chainId':
          return chainId
        case 'eth_requestAccounts':
          return accounts
        default:
          return null
      }
    }),
    on: vi.fn((event: string, handler: Listener) => {
      listeners[event] = listeners[event] ?? []
      listeners[event].push(handler)
    }),
    removeListener: vi.fn((event: string, handler: Listener) => {
      listeners[event] = (listeners[event] ?? []).filter((registered) => registered !== handler)
    }),
  }

  return {
    ethereum,
    setAccounts(newAccounts: string[]) {
      accounts = newAccounts
    },
    emitAccountsChanged(newAccounts: string[]) {
      accounts = newAccounts
      listeners.accountsChanged?.forEach((handler) => handler(newAccounts))
    },
    emitChainChanged(newChainId: string) {
      chainId = newChainId
      listeners.chainChanged?.forEach((handler) => handler(newChainId))
    },
  }
}
