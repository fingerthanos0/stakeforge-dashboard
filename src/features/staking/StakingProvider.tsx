import { createContext, useContext, type ReactNode } from 'react'
import { useStaking } from './useStaking'
import { useWalletContext } from '../wallet/WalletProvider'

type StakingContextValue = ReturnType<typeof useStaking>

const StakingContext = createContext<StakingContextValue | null>(null)

export function StakingProvider({ children }: { children: ReactNode }) {
  const { state: walletState } = useWalletContext()
  const staking = useStaking(walletState.account, walletState.chainId)

  return <StakingContext.Provider value={staking}>{children}</StakingContext.Provider>
}

export function useStakingContext(): StakingContextValue {
  const context = useContext(StakingContext)

  if (!context) {
    throw new Error('useStakingContext must be used within a StakingProvider')
  }

  return context
}
