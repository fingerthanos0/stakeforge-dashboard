export function isMobileUserAgent(userAgent: string = navigator.userAgent): boolean {
  return /android|iphone|ipad|ipod/i.test(userAgent)
}

export function getMetaMaskDeepLink(url: string = window.location.href): string {
  const target = url.replace(/^https?:\/\//, '')
  return `https://metamask.app.link/dapp/${target}`
}

export function getProviderUnavailableMessage(isMobile: boolean): string {
  if (isMobile) {
    return "Open this page inside the MetaMask app's built-in browser to connect your wallet."
  }

  return 'MetaMask was not detected. Install or open MetaMask to continue.'
}
