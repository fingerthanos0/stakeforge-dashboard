import { createContext, useContext, type ReactNode } from 'react'
import { useStaking } from './useStaking'

type StakingContextValue = ReturnType<typeof useStaking>

const StakingContext = createContext<StakingContextValue | null>(null)

export function StakingProvider({ children }: { children: ReactNode }) {
  const staking = useStaking()

  return <StakingContext.Provider value={staking}>{children}</StakingContext.Provider>
}

export function useStakingContext(): StakingContextValue {
  const context = useContext(StakingContext)

  if (!context) {
    throw new Error('useStakingContext must be used within a StakingProvider')
  }

  return context
}
