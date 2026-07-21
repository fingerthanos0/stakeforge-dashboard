export const SUPPORTED_STAKING_CHAIN_ID = '0xaa36a7'

export const NETWORK_NAMES: Record<string, string> = {
  '0x1': 'Ethereum Mainnet',
  '0xaa36a7': 'Sepolia',
  '0x89': 'Polygon',
  '0x38': 'BNB Smart Chain',
}

export function getNetworkName(chainId: string): string {
  return NETWORK_NAMES[chainId] ?? `Chain ${chainId}`
}

// Only Sepolia unlocks staking. Every other chain — recognized or not —
// gets the same unsupported-network banner and locked controls.
export function isSupportedStakingChain(chainId: string | null): boolean {
  return chainId === SUPPORTED_STAKING_CHAIN_ID
}

// Parameters for wallet_addEthereumChain, used as a fallback when
// wallet_switchEthereumChain fails with error 4902 (chain not added yet).
export const SEPOLIA_CHAIN_PARAMS = {
  chainId: SUPPORTED_STAKING_CHAIN_ID,
  chainName: 'Sepolia',
  nativeCurrency: {
    name: 'Sepolia Ether',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrls: ['https://ethereum-sepolia-rpc.publicnode.com'],
  blockExplorerUrls: ['https://sepolia.etherscan.io'],
}
