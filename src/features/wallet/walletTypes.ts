export type WalletConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error'

export type WalletState = {
  providerAvailable: boolean
  status: WalletConnectionStatus
  account: string | null
  chainId: string | null
  networkName: string
  isSupportedNetwork: boolean
  error: string | null
}
