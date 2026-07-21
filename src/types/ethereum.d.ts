interface EthereumRequestArguments {
  method: string
  params?: unknown[] | object
}

interface EthereumProvider {
  request<T = unknown>(args: EthereumRequestArguments): Promise<T>

  on(event: string, handler: (...args: any[]) => void): void

  removeListener(event: string, handler: (...args: any[]) => void): void
}

declare global {
  interface Window {
    ethereum?: EthereumProvider
  }
}

export {}
