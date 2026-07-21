import type { ReactNode } from 'react'
import { useMobileViewport } from '../features/viewport/useMobileViewport'

export function MobileLayout({ children }: { children: ReactNode }) {
  useMobileViewport()

  return (
    <div className="app-shell">
      <div className="app-content">{children}</div>
    </div>
  )
}
