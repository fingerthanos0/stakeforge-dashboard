# StakePulse

A mobile-optimized crypto wallet integration and mock staking dashboard, built for the
React & Web3 take-home assessment. It connects to MetaMask, keeps wallet/network state
synchronized live, and simulates a stake/unstake lifecycle with a drift-free reward
counter — no real contract deployment.

## Live Demo

https://stakeforge-dashboard.vercel.app/

## Overview

The assessment's evaluation focus is exception handling, data-synchronization integrity,
and mobile web UX — not visual design. This implementation prioritizes those areas:
correct MetaMask event synchronization, robust async state handling around the mock
transaction lifecycle, unsupported-network guard rails, duplicate-transaction
prevention, timestamp-derived (not interval-accumulated) rewards, and mobile/WebView
layout resilience.

## Features

- MetaMask detection and connection via `window.ethereum`, with masked address display
- Live `accountsChanged` / `chainChanged` sync — no page reload
- Unsupported-network warning banner with locked staking controls, plus an optional
  "Switch to Sepolia" action (`wallet_switchEthereumChain`, falling back to
  `wallet_addEthereumChain` if the chain isn't added yet)
- Mock Stake / Unstake flow: ~2s simulated mining delay, spinner, simulated transaction
  receipt (hash, block number), duplicate-click prevention
- In-flight transactions are invalidated if the wallet's account or network changes
  before the mining delay resolves
- Drift-free reward counter, precise across backgrounded/throttled tabs
- Mobile-first responsive layout with virtual-keyboard-safe input handling
- 43 automated tests (unit + integration) covering the above

## Technology Stack

- **React 19 + TypeScript + Vite** — no SSR/routing/backend needed for this scope
- **Material UI** — satisfies the required component-library constraint
- **React Context + `useReducer`** — sufficient for two small, separate state domains
  (wallet, staking) without adding a state-management library
- **Vitest + React Testing Library + jsdom** — fast, native ESM test runner already
  aligned with Vite

## Getting Started

```bash
npm install
npm run dev       # start the dev server
npm run build     # type-check and produce a production build
npm run test      # run tests in watch mode
npm run test:run  # run tests once
npm run lint      # oxlint
```

MetaMask (browser extension, or its mobile in-app browser) is required to exercise the
wallet features. See [Mobile and WebView Optimization](#mobile-and-webview-optimization)
for what happens without an injected provider.

## Architecture

```text
src/
├── app/                    # App shell, MUI theme
├── components/             # Presentational cards + layout wrapper
├── features/
│   ├── wallet/             # Wallet domain: reducer, hook, context, mobile fallback
│   ├── staking/             # Staking domain: reducer, hook, context, mock tx, rewards
│   └── viewport/            # Mobile viewport height sync
├── constants/               # Network + token constants
├── types/                   # window.ethereum ambient typing
├── utils/                   # Pure amount parsing/formatting/validation
└── test/                    # Test setup + fake-provider helper
```

Wallet state and staking state are deliberately separate domains (separate reducers,
contexts, and hooks), each following the same shape: a `use*` hook owns a `useReducer`
plus effects, and a `*Provider` exposes it via context so components don't prop-drill.
`StakingProvider` reads the current wallet identity from `WalletProvider` (it must be
nested inside it) so a pending transaction can be checked against the wallet's state.

## MetaMask Integration

On mount, the wallet hook calls `eth_accounts` / `eth_chainId` to **restore** an
already-authorized session without popping MetaMask — `eth_requestAccounts` (the
popup-triggering call) is only ever invoked from the explicit Connect button. Connection
errors are mapped to specific messages: `4001` (user rejected), `-32002` (a request is
already pending).

## Wallet Event Subscriptions

- `accountsChanged` and `chainChanged` listeners are registered **once**, in an effect
  with an empty dependency array, using stable handler references
- Listeners are always removed on cleanup (`removeListener`)
- Account changes update state directly — **no `location.reload()`**, matching the
  assignment's "update instantly without a page refresh" requirement
- An empty `accountsChanged` array is treated as disconnected
- `chainChanged` updates the network name and support flag immediately; the flag is
  binary (Sepolia = supported, **every** other chain = unsupported) — there's no silent
  third state where a recognized chain like Ethereum Mainnet disables staking without
  showing the warning banner
- Pending stake/unstake transactions capture the wallet's account/chainId when they
  start and recheck it against the latest known values once the mining delay resolves
  (see below)

## Supported Network Guard Rails

Only Sepolia unlocks staking. Any other chain — recognized (Ethereum Mainnet, Polygon,
BNB Smart Chain) or not — shows the same warning banner and locks Stake/Unstake, with
wallet/network info still visible underneath. An optional "Switch to Sepolia" button
uses `wallet_switchEthereumChain`, falling back to `wallet_addEthereumChain` (then
retrying the switch) if the wallet returns error `4902` (chain not added yet).

## Mock Transaction Lifecycle

Stake/Unstake go through `idle → pending → confirmed | failed`:

- A ~2s simulated mining delay (`setTimeout`), then a locally generated receipt
  (`0x`-prefixed 64-hex-char hash, mock block number, timestamp) — explicitly labeled
  "Simulated transaction receipt" and never linked to Etherscan, since it isn't
  on-chain
- Duplicate clicks are blocked at **two** levels: a synchronous `useRef` guard (a
  second click fired before React re-renders can't be caught by checking
  `transactionStatus` alone, since state updates aren't visible until the next render)
  and disabled buttons while pending
- **Stale-context guard**: the account/chainId are captured when a transaction starts;
  once the delay resolves, they're rechecked against a ref that always tracks the
  latest wallet identity. If the account or network changed mid-flight, the result is
  discarded, a clear error is shown, and the stake is left untouched
- Staking on top of an existing position (or unstaking) first realizes any reward
  earned up to that instant, before principal or `stakedAt` changes

## Background Reward Precision

The reward is **not** accumulated by incrementing on each interval tick — background
tabs throttle timers, which would cause drift. Instead it's derived every render from
elapsed wall-clock time:

```text
pending reward = staked amount × elapsed seconds × reward rate
```

A 250ms interval and a `visibilitychange` listener only trigger a re-render/recompute;
the reward value itself is always freshly derived from `Date.now() - stakedAt`, clamped
to zero for negative elapsed time (clock skew). A delayed timer in a background tab
means a delayed *render*, never lost reward time — the next tick (or the
`visibilitychange` refresh on returning to the tab) catches up immediately.

## Mobile and WebView Optimization

- Fluid layout capped at 640px, `overflow-x: hidden`, and `overflowWrap`/`wordBreak` on
  addresses and transaction hashes so long values can't force horizontal scroll
- **Mobile browsers have no injected provider by design** — only MetaMask's own in-app
  browser (or another wallet's WebView) injects `window.ethereum`. A regular mobile
  Safari/Chrome tab is expected to show "MetaMask was not detected." Since this
  assignment's live URL is specifically tested "via mobile URL access," the app detects
  a mobile user agent in that state and swaps in an explicit instruction — "Open this
  page inside the MetaMask app's built-in browser to connect your wallet" — plus an
  `Open in MetaMask` deep-link (`metamask.app.link`) button as a convenience shortcut.
  WalletConnect would also solve this but is out of scope for a one-day build.

## Virtual Keyboard Handling

- `window.visualViewport`'s height is synced to a `--visual-viewport-height` CSS
  variable (falling back to `window.innerHeight` where `visualViewport` isn't
  available), and the app shell's `min-height` uses that variable over `100dvh` so the
  layout tracks the real usable height once a keyboard opens, rather than the
  pre-keyboard full height
- The amount input scrolls itself into view on focus, after a short delay (letting the
  now-synced viewport height settle first), so the keyboard can't cover it or hide the
  Stake/Unstake buttons
- `env(safe-area-inset-bottom)` padding on the app content for notched devices

## Testing

`npm run test:run` — 43 tests across 8 files:

- **Unit**: address masking, network support classification, amount
  parsing/formatting/validation, reward calculation (including null-stake and
  negative-elapsed-time edge cases), mock tx hash/block-number shape
- **Integration** (fake `window.ethereum` provider + Vitest fake timers): provider-
  unavailable state, silent session restore vs. explicit connect, live
  `accountsChanged`/`chainChanged` sync, stake entering pending immediately, a
  duplicate stake blocked before the first resolves, a receipt landing only after the
  mining delay, reward correctly realized after elapsed time on unstake, and both
  account-change and network-change mid-transaction discarding the pending result

## Assumptions and Trade-offs

- **Session-only staking state** — resets on refresh or account change; persistence
  isn't required by the assignment, and this keeps the synchronization/reward logic the
  focus instead of cross-account/cross-network storage
- **Full unstake only** — no partial unstaking, which simplifies transaction state and
  reward accounting while fully satisfying the requirement
- **Sepolia-only staking** — other networks are recognized and displayed but always
  unsupported, giving the network guard rail one unambiguous test condition
- **Simulated receipt** — hash and block number are generated locally, not linked to a
  block explorer, since there's no real contract deployment
- **Mobile browser without an injected provider** — a platform constraint, not a bug;
  mitigated with explicit fallback messaging rather than WalletConnect (out of scope)

## Future Improvements

- Account-scoped persistence (e.g. `localStorage`)
- Partial unstaking and transaction history
- Configurable reward rate; WalletConnect / multiple injected wallets
- Real Sepolia contract integration with Etherscan links
- Playwright end-to-end tests and a CI workflow
- Deeper accessibility testing; offline handling
