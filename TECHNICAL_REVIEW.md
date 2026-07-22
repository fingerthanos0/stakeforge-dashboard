# Technical Review Questionnaire — Answers

These answers describe the StakePulse codebase exactly as submitted. Where a question
assumes a technique this project doesn't use (a form library, `localStorage`), I've said
so directly rather than describing something that isn't in the code.

---

# Part 1 — SI Technical Review Questionnaire

## 1. Component Architecture

```text
                              window.ethereum (MetaMask)
                                       │
                          eth_accounts / eth_chainId
                          accountsChanged / chainChanged
                                       │
                                       ▼
                     src/features/wallet/useWallet.ts
                     (useReducer + 2 effects + connect/switchToSepolia)
                                       │
                                dispatch(action)
                                       ▼
                  src/features/wallet/walletReducer.ts → WalletState
                                       │
                     src/features/wallet/WalletProvider.tsx (Context)
                                       │
                 ┌─────────────────────┼─────────────────────────────┐
                 ▼                     ▼                             ▼
       WalletCard.tsx          NetworkBanner.tsx        StakingProvider.tsx
    (address / connect)      (unsupported-network        (reads account/chainId,
                                banner + switch btn)        passes them as args)
                                                                      │
                                                                      ▼
                                            src/features/staking/useStaking.ts
                                            (useReducer + amountInput state +
                                             pendingRef/walletRef guards)
                                                                      │
                                                               dispatch(action)
                                                                      ▼
                                  src/features/staking/stakingReducer.ts → StakingState
                                       (calls rewardCalculator.ts + mockTransaction.ts)
                                                                      │
                                       src/features/staking/StakingProvider.tsx (Context)
                                                                      │
                          ┌───────────────────────┬───────────────────────────────┐
                          ▼                       ▼                               ▼
                 StakingCard.tsx          RewardCounter.tsx           TransactionReceiptCard.tsx
             (amount input, Stake/     (own local `now` tick,           (renders state.receipt)
              Unstake, disabled by      re-derives reward from
              wallet lock)              timestamps every render)

  All of the above is composed inside src/app/App.tsx, wrapped by
  src/components/MobileLayout.tsx (calls src/features/viewport/useMobileViewport.ts).
```

### Why this architecture

Two independent **feature slices** (`wallet`, `staking`), each following the identical
shape — `*Types.ts` → `*Reducer.ts` → `use*.ts` (reducer + effects) → `*Provider.tsx`
(Context) → consumed by presentational components in `src/components/`. This isn't
incidental symmetry: it's the same pattern applied twice on purpose, so a reviewer who
understands one domain already understands the other. It also mapped directly onto the
commit history — every domain's reducer/hook/provider/component landed as its own
commit, which wouldn't have been possible with a single tangled state blob.

### Alternative 1 — a single combined `AppState` reducer/context

Rejected because wallet and staking have genuinely different re-render frequencies.
`RewardCounter.tsx` re-renders every 250ms off its own local `now` state; if that ticked
inside one shared reducer, every consumer of the combined context (`WalletCard`,
`NetworkBanner`, `StakingCard`, `TransactionReceiptCard`) would re-render 4×/second even
though only the reward number actually changes. Keeping the domains — and their
render-frequency profiles — separate avoids that.

### Alternative 2 — prop-drilling from `App.tsx`, no Context at all

The tree isn't deep, but there are 5 sibling cards that all need wallet and/or staking
state (`App.tsx`). Passing everything as props would make `App.tsx` aware of every
card's prop shape and couple layout to data. Context keeps `App.tsx` as pure
composition — it renders `<WalletCard />`, it doesn't know what `WalletCard` reads.

### Alternative 3 — Redux / Zustand

Considered and rejected in the planning stage (see
`stakepulse-one-day-development-plan.md`, "Why This Stack"). Two small state domains
with roughly ten action types each don't justify a dependency whose main value —
selector-based subscriptions, middleware, devtools — isn't needed at this scale.
`useReducer` + Context gives the same "single dispatch point per domain" discipline for
free.

### Files per component

| Component | File(s) |
|---|---|
| App shell / composition | `src/app/App.tsx`, `src/app/theme.ts` |
| Wallet domain | `src/features/wallet/walletTypes.ts`, `walletReducer.ts`, `useWallet.ts`, `WalletProvider.tsx`, `walletUtils.ts`, `mobileProvider.ts` |
| Staking domain | `src/features/staking/stakingTypes.ts`, `stakingReducer.ts`, `useStaking.ts`, `StakingProvider.tsx`, `mockTransaction.ts`, `rewardCalculator.ts` |
| Viewport | `src/features/viewport/useMobileViewport.ts` |
| Presentational cards | `src/components/WalletCard.tsx`, `NetworkBanner.tsx`, `StakingCard.tsx`, `RewardCounter.tsx`, `TransactionReceiptCard.tsx`, `MobileLayout.tsx` |
| Constants | `src/constants/networks.ts`, `staking.ts` |
| Pure utils | `src/utils/amount.ts` |
| Ambient typing | `src/types/ethereum.d.ts` |

---

## 2. Global State Management

**Global (cross-component) state lives in exactly two places:**

- `src/features/wallet/walletReducer.ts` — `WalletState` (provider availability,
  connection status, account, chainId, network name/support, error), exposed via
  `WalletProvider.tsx`.
- `src/features/staking/stakingReducer.ts` — `StakingState` (available/staked balance,
  accumulated reward, `stakedAt`, transaction status, receipt, error), exposed via
  `StakingProvider.tsx`.

**Why each belongs there:** both are read by multiple, non-nested components
(`WalletState` by `WalletCard`, `NetworkBanner`, and indirectly `StakingProvider`;
`StakingState` by `StakingCard`, `RewardCounter`, `TransactionReceiptCard`) — that's
the actual bar for "should this be global": more than one subtree needs it, and they
aren't in a parent/child relationship where a prop would do.

**What I deliberately kept *out* of global state, and why:**

- **`amountInput`** (the stake amount text) — a local `useState` inside
  `useStaking.ts`, not a field on `StakingState`. It's ephemeral draft input, not
  staking domain data; only `StakingCard` reads/writes it. Putting it in the reducer
  would mix "durable balances" with "what the user is currently typing."
- **`isMobile`** — `useMemo(() => isMobileUserAgent(), [])` inside `useWallet.ts`
  (line 31), not a `WalletState` field. It's a device capability that can't change
  during a session, so it needs no dispatch/reducer machinery — a memoized value
  computed once is enough.
- **`now`** in `RewardCounter.tsx` — local `useState`, ticked every 250ms. This is the
  answer to Q6 (Performance) below: keeping it local means only `RewardCounter`
  re-renders on each tick.
- **`pendingRef` / `walletRef`** in `useStaking.ts` — `useRef`, not state at all,
  because they must be read/written synchronously without triggering a render (see
  Web3 Q6 and Q10 for exactly why).

**How components communicate:** exclusively through the two Contexts, via
`useWalletContext()` / `useStakingContext()` (both throw if called outside their
provider — `WalletProvider.tsx` line ~19, `StakingProvider.tsx` line ~20). The only
place one domain reads another is `StakingProvider.tsx`, which calls
`useWalletContext()` internally and passes `walletState.account` /
`walletState.chainId` as plain arguments into `useStaking(...)` — staking receives two
primitives, never the whole wallet object, so the dependency is one-directional and
narrow by construction, not by convention.

---

## 3. Form Management

**This project does not use React Hook Form, Formik, or any form library** — I want to
answer this honestly rather than describe something that isn't in the code. There is
exactly one form input in the whole app: the stake amount `TextField` in
`src/components/StakingCard.tsx`, backed by a single controlled `useState` (`amountInput`
/ `setAmountInput`, declared in `src/features/staking/useStaking.ts`), with validation
done by a plain function, `validateStakeAmount` (`src/utils/amount.ts`), called inline on
every render — not a schema, not a resolver.

**Why not a form library for this project:** the value a library like React Hook Form
adds — uncontrolled inputs to avoid re-rendering the whole form on every keystroke,
`watch`/`register` wiring for many fields, schema-based validation via resolvers — only
pays for itself once a form has multiple interdependent fields or expensive validation.
Here there is one field, and `validateStakeAmount` is a synchronous string-regex check
plus a `BigInt` comparison — cheap enough that re-running it on every keystroke via a
plain `useState` costs nothing measurable. Introducing RHF would mean explaining its
`register`/`Controller` API to a reviewer for a single `<TextField>`, which is the
opposite of the "smallest complete implementation" the assessment asks for.

**If the dashboard grew multi-field forms** (e.g. a settings panel), I'd reach for React
Hook Form over Formik specifically because RHF defaults to uncontrolled inputs (fewer
re-renders per keystroke as field count grows) and has a smaller bundle; Formik's
fully-controlled model re-renders the entire form on every change regardless of field
count, which is the exact problem RHF was built to avoid. But that threshold hasn't been
reached in this codebase.

---

## 4. Mobile Keyboard Handling

**Files:** `src/features/viewport/useMobileViewport.ts` (the `updateHeight` function and
`visualViewport` listeners), `src/components/MobileLayout.tsx` (calls the hook, applies
the CSS classes), `src/index.css` (`.app-shell`, `.app-content`), and
`src/components/StakingCard.tsx` (`handleAmountFocus`, `KEYBOARD_SCROLL_DELAY_MS`).

**The problem:** when a mobile virtual keyboard opens, it shrinks the *visual* viewport,
but `100vh` (and, unreliably across WebView versions, `100dvh`) can keep reporting the
pre-keyboard *layout* viewport height. A layout sized off that stale height can extend
underneath the keyboard, hiding the very input being typed into, or the action buttons
below it — exactly the failure mode the assignment calls out.

**Alternative 1 — trust `100dvh` alone.** Rejected: `dvh` support and update timing
differ across mobile WebViews (notably inside wallet apps' in-app browsers, which is
where this app is actually expected to run per
`src/features/wallet/mobileProvider.ts`), and I have no way to verify that behavior
across every device from this environment, so I didn't want the whole layout betting on
it alone.

**Alternative 2 — a `position: fixed` footer for Stake/Unstake.** Considered and
rejected in the planning stage specifically because a fixed footer needs its own
keyboard-avoidance logic on iOS Safari (fixed elements can visually detach from the real
bottom of the viewport while the keyboard is animating in/out) — more risk than benefit
for a one-day build. Keeping the actions in normal document flow and scrolling to them
instead avoids that failure mode entirely.

**What I actually built:** `useMobileViewport.ts` reads `window.visualViewport?.height`
(falling back to `window.innerHeight` where `visualViewport` doesn't exist, e.g. older
Android WebViews) on `resize`/`scroll` of the visual viewport, and writes it to a CSS
custom property, `--visual-viewport-height`, on `document.documentElement`. `.app-shell`
in `index.css` uses `min-height: var(--visual-viewport-height, 100dvh)` — the CSS var
wins when JS has set it, `100dvh` is the fallback before the effect runs or on a browser
without `visualViewport`. Separately, `handleAmountFocus` in `StakingCard.tsx` schedules
`scrollIntoView({behavior: 'smooth', block: 'center'})` after a 250ms delay
(`KEYBOARD_SCROLL_DELAY_MS`) — the delay exists because the viewport-height variable and
the OS keyboard's open animation both need a moment to settle; scrolling immediately can
target stale geometry and undershoot.

**Verification:** I don't have a physical device in this environment, so I drove a
headless-Chromium session (Playwright, ad hoc — not part of the committed test suite)
at an iPhone 13 viewport and confirmed no horizontal overflow (`scrollWidth ===
clientWidth`) and that `--visual-viewport-height` was actually being set. That's a real
gap worth naming plainly: it confirms the CSS variable pipeline works, but a headless
browser can't reproduce an actual on-screen keyboard opening, so the focus-scroll
behavior itself is unverified on a real device.

---

## 5. LocalStorage

**This project does not use `localStorage` anywhere** — staking and wallet state are
session-only by design. This is documented as an explicit trade-off in `README.md`
("Session-only staking state") and was decided during planning
(`stakepulse-one-day-development-plan.md`, "Trade-offs to Document").

**Why that timing (i.e., why not persist at all):** the assignment doesn't require
persistence, and persisting staking state across reloads/account switches raises
questions that would compete for time against what's actually being evaluated (event
sync, async integrity, mobile UX): which account "owns" a persisted balance, what
happens to persisted state when the connected account changes, whether a stale balance
should be shown before the wallet has finished restoring its session. None of that is
free, and none of it is asked for.

**Why not on every keystroke (if it existed):** if persistence were added, I would
write it in a `useEffect` inside `useStaking.ts` that watches `state` (the reducer
output) and writes only after a transaction reaches `'confirmed'` in
`stakingReducer.ts`'s `TRANSACTION_SUCCESS` case — keyed by the connected account
address. Not on every keystroke of `amountInput`, because that's draft, not durable,
state: persisting a half-typed amount and restoring it on reload would fight with the
existing "clear the input after a successful stake" behavior already in `useStaking.ts`
(`setAmountInput('')` after `TRANSACTION_SUCCESS`), and there's no product reason to
resurrect an abandoned draft.

**Data consistency, if implemented:** write-after-reducer-transition (not on every
render) means the persisted value is always a value the reducer actually produced and
considers final — never a value from mid-flight validation or a rejected/failed
transaction, since those don't reach `'confirmed'`.

---

## 6. Performance Optimization

**The real optimization in this codebase is keeping the reward-counter tick out of the
shared reducer.** `RewardCounter.tsx` needs to re-render every 250ms so the displayed
reward keeps moving. The question is *where* that tick lives.

**Before (the alternative I avoided — not committed, shown for comparison):**

```ts
// hypothetical: ticking inside the shared staking reducer
case 'TICK':
  return { ...state, now: action.payload }
// ...and a setInterval somewhere dispatching TICK every 250ms into the shared reducer
```

Every consumer of `useStakingContext()` — `StakingCard`, `TransactionReceiptCard`, and
`RewardCounter` itself — re-renders on every dispatch from a shared reducer, so a `TICK`
action would re-render all three, 4 times a second, even though only the reward number
displayed in `RewardCounter` actually changes on a tick.

**After (what's actually in the code — `src/components/RewardCounter.tsx`):**

```ts
const [now, setNow] = useState(() => Date.now())

useEffect(() => {
  const intervalId = window.setInterval(() => setNow(Date.now()), TICK_INTERVAL_MS)
  return () => window.clearInterval(intervalId)
}, [])
```

`now` is local `useState` inside `RewardCounter`, not a field on the shared
`StakingState`. The interval only causes *this* component to re-render;
`calculatePendingReward({ ...state.stakedBaseUnits, state.stakedAt, now, ... })` is
computed inline in the same render using the shared `state` (read once via context) and
the local `now`.

**Why it's better:** React re-renders a component (and its subtree) when its own state
changes, or when context it consumes changes. By keeping `now` local, a 250ms tick only
re-renders `RewardCounter`'s own small subtree (an MUI `Card` with two lines of text) —
`StakingCard`'s balance display, its Stake/Unstake buttons, and
`TransactionReceiptCard`'s receipt rendering are all untouched by the tick, and only
re-render when an actual stake/unstake transaction changes `StakingState`.

**Impact:** expected, not measured — I didn't run a React DevTools profiler pass or
collect before/after render counts, so I want to be precise that this is a reasoned
design decision from React's re-render model, not a benchmark result. The reasoning
holds regardless: without this, the app would do roughly 4×/second unnecessary
re-renders of two extra Card components for the entire time a user has the page open,
whether or not they're staked.

---

## 7. Testing Strategy

Yes — 43 tests across 8 files (`npm run test:run`), all passing.

**Which parts, and why:**

- **Pure functions** (`maskAddress`, `isSupportedStakingChain`/`getNetworkName`,
  `parseTokenAmount`/`formatTokenAmount`/`validateStakeAmount`,
  `calculatePendingReward`, `createMockTxHash`/`createMockBlockNumber`) — these are the
  cheapest tests to write and the highest-value: a silent bug in
  `calculatePendingReward`, say, is a silent *financial* bug, and I actually found one
  this way. While sanity-checking the reward math by hand (`node -e "..."`, not a
  committed test) I fed it `stakedAt: 0` and got `0` reward back when 60,000 base units
  were expected — the code had `if (!stakedAt || ...)`, and `0` is falsy in JS, so a
  legitimate (if unrealistic) timestamp of exactly epoch-0 was being treated as "no
  active stake." `Date.now()` never actually returns `0`, so this couldn't fire in
  production, but `stakedAt === null` is the precise check and costs nothing, so I
  fixed it (`src/features/staking/rewardCalculator.ts`). That's the kind of thing a
  quick manual sanity pass catches and a lazier "looks right" review wouldn't.
- **Integration tests** at the *hook* level (`useWallet.test.ts`, `useStaking.test.ts`),
  using a hand-rolled fake `window.ethereum` (`src/test/fakeEthereum.ts`) and Vitest's
  fake timers — covering provider-unavailable state, silent session restore vs.
  explicit `connect()`, live `accountsChanged`/`chainChanged` sync, a stake entering
  `pending` immediately, a duplicate `stake()` call fired before the first resolves
  being blocked, a receipt landing only after the mining delay, reward correctly
  realized after elapsed time on `unstake()`, and both account-change and
  network-change mid-transaction discarding the pending result.

**Why hook-level, not full component `render()`:** I chose to test `useWallet`/
`useStaking` directly with `renderHook` rather than rendering `WalletCard`/`StakingCard`
through MUI and querying the DOM. This isolates the actual state-machine logic (reducer
+ effects + guards) from MUI's markup, so the tests don't break when a `<Card>` becomes
a `<Paper>` or a label changes — and the properties actually being evaluated (drift-free
math, the stale-context guard, duplicate-click blocking) are hook-level concerns, not
rendering concerns.

**A real, known gap:** this means the committed suite never asserts that a disabled
`state.transactionStatus` actually reaches the `disabled` prop on the real MUI
`<Button>`, or that `NetworkBanner`'s text is visible in the DOM. I did check that
manually during development with an ad hoc headless-Chromium (Playwright) pass —
confirming button `disabled` attributes and the visible fallback copy via a screenshot
— but that was a manual, one-off verification, not a repeatable automated test. If I
had to prioritize adding coverage next, this is exactly the gap I'd close first (see
Q10).

**If none of this had been written, priority order would be:** (1) reward-calculator
drift-safety — silent financial-logic bugs are the worst kind and cheapest to catch
here, (2) the stale-context guard — a correctness/data-integrity property, not just a
UX nicety, (3) the duplicate-click guard, (4) wallet event sync, (5) the pure
validators, roughly in decreasing "cost of being silently wrong."

---

## 8. Scalability

**10× more features, multiple developers, long-term maintenance — what I'd redesign
first:**

**The `WalletProvider` → `StakingProvider` nesting order is an implicit contract, not
an enforced one.** `StakingProvider.tsx` calls `useWalletContext()` internally, which
means it *must* be rendered inside `WalletProvider` (as it is in `App.tsx`) — but
nothing in the type system enforces that; a new developer adding a third provider, or
reordering these two, would only discover the mistake at runtime, via the
`useWalletContext must be used within a WalletProvider` throw in
`WalletProvider.tsx`. At the current scale (two providers, one file wiring them) this
is a minor risk. At 10× the features it stops being minor, because the number of
possible orderings and cross-domain reads grows fast. First fix: either a single
`AppProviders.tsx` that owns the composition order in one obvious place (so the
contract is visible even if not type-enforced), or — if cross-domain reads grow beyond
one — a small typed "app context" that each domain provider both reads from and writes
into, so dependencies are explicit in a type signature instead of implied by import
order.

**The `*Reducer.ts` + `use*.ts` + `*Provider.tsx` pattern is currently hand-copied per
domain** (compare `WalletProvider.tsx` and `StakingProvider.tsx` — same 20-line shape,
written twice). Fine at two domains; at 10× I'd either factor out a small generic
`createDomainStore(reducer, initialState)` helper that returns a `[Provider,
useContextHook]` pair, or — if the domain count and cross-cutting concerns (selectors,
persistence, devtools) grow enough to justify it — revisit the Redux/Zustand decision
from Q1, since a real store scales better than hand-rolled Context once you have more
than a couple of domains.

**No CI exists yet** (listed in `README.md`'s Future Improvements). For multiple
developers this is the first infrastructure gap I'd close, ahead of any code redesign —
right now `npm run build` / `lint` / `test:run` passing is enforced by discipline alone,
not by anything blocking a merge.

**Testing infrastructure:** `src/test/fakeEthereum.ts` is a small hand-rolled mock built
for exactly the two hooks that exist today. At 10× scale, with more surfaces touching
`window.ethereum`, I'd want a more complete EIP-1193 mock (or an existing library) shared
across many more test files, rather than extending the hand-rolled one ad hoc.

---

## 9. Technical Challenge

**The hardest problem was the stale-wallet-context guard** in
`src/features/staking/useStaking.ts` (`stake()`/`unstake()`, and the `walletRef` effect
just above them).

**Why it was hard:** a stake/unstake captures the wallet's `account`/`chainId` as plain
function parameters (`useStaking(walletAccount, walletChainId)`), but the mock mining
delay is ~2 seconds — long enough for the user to switch accounts or networks in
MetaMask before it resolves. The naive fix — "just read `walletAccount` again after the
`await`" — doesn't work, because `walletAccount` is a captured closure value from when
`stake()` was called, not a live binding; reading it again inside the same async
function returns the exact same (now possibly stale) value, not whatever MetaMask
reports right now.

**Alternative 1 — cancel in-flight promises (`AbortController`-style) when wallet props
change.** Rejected: `simulateTransaction` (`mockTransaction.ts`) is a plain
`setTimeout`-wrapped promise with no native cancellation, and threading an
`AbortSignal` through a fake mining delay felt like solving a problem I didn't have —
I don't need to *stop* the timer, I need to know, once it resolves, whether the result
is still valid. Cancellation also loses the specific "wallet context changed" message
in favor of a generic "cancelled," which is less informative to the user.

**Alternative 2 — store the wallet context inside `StakingState` itself** (e.g. a
`startedWithAccount` field set on `TRANSACTION_START`, compared against a *second*
read of wallet state at `TRANSACTION_SUCCESS` time). Rejected: this would require the
staking reducer to reach outside its own domain to read wallet shape, which breaks the
domain separation from Q1/Q2 — the two reducers would become mutually aware of each
other's internals instead of staking depending on wallet only through two primitive
arguments.

**What I actually built:** a `useRef` (`walletRef`) updated by a `useEffect` every time
the `walletAccount`/`walletChainId` props change (so it always holds the *current*
value, independent of which render's closure is currently awaiting), plus a plain
object (`context`) captured at the *top* of `stake()`/`unstake()` from the closure
params (correct "at start," since `useCallback`'s dependency array rebuilds the closure
whenever these props change). After `await simulateTransaction(...)` resolves, the code
compares `walletRef.current` (guaranteed live) against `context` (frozen at start); a
mismatch discards the result via `TRANSACTION_ERROR` with an explicit message instead of
applying `TRANSACTION_SUCCESS`. The non-obvious part — and the reason this took
iteration to get right — is that "what the wallet was" and "what the wallet is now" need
two genuinely different storage mechanisms (a captured closure value vs. a ref that's
deliberately kept live), not one.

**Why this is the right solution at this scope:** no cancellation machinery to write or
test, the comparison stays entirely inside the staking domain (reading two primitives
passed in as arguments, never reaching into wallet's reducer or actions), and it
matches exactly the capture-then-recheck guard the assignment describes.

---

## 10. Future Improvements

**One more week, in priority order:**

1. **Close the DOM/component test gap named in Q7** — add `render()`-level tests
   through the real `WalletCard`/`StakingCard`/`NetworkBanner` components (RTL +
   `userEvent`) so the `disabled` prop wiring and visible copy are actually asserted,
   not just the underlying hook state. A couple of Playwright smoke tests (the kind I
   ran ad hoc during development, described in Q4 and Q7) would close the "does this
   actually render on a real layout" gap too.
2. **Remove the unused `ethers` dependency.** It's in `package.json` (installed per the
   original plan's stack recommendation) but never imported anywhere in `src/` — every
   provider call goes through native `window.ethereum.request()` directly, and
   `src/utils/amount.ts` implements its own `BigInt`-based parsing rather than using
   `ethers.parseUnits`/`formatUnits`. Vite/Rollup won't bundle an unimported dependency,
   so it costs nothing in the shipped JS, but it's dead weight in `package.json` and
   `node_modules`, and a future contributor could reasonably assume it's used somewhere
   and go looking for it.
3. **CI** (GitHub Actions running build + lint + test on every push), per Q8.
4. **Partial unstaking and account-scoped persistence**, per the trade-offs documented
   in `README.md`.

---

# Part 2 — Web3 Technical Review Questionnaire

## 1. Wallet Architecture

**Complete data flow, MetaMask → components:**

```text
window.ethereum (MetaMask, the actual source of truth)
   │  eth_accounts / eth_chainId (read-only restore, on mount)
   │  eth_requestAccounts (only from an explicit Connect click)
   │  accountsChanged / chainChanged (live push events)
   ▼
src/features/wallet/useWallet.ts
   │  dispatch(action)  ← the ONLY file that ever dispatches into walletReducer
   ▼
src/features/wallet/walletReducer.ts → produces the next WalletState
   ▼
src/features/wallet/WalletProvider.tsx → exposes { state, connect, switchToSepolia,
                                                    maskedAddress, isMobile } via Context
   │
   ├─→ WalletCard.tsx           (reads state, calls connect)
   ├─→ NetworkBanner.tsx        (reads state, calls switchToSepolia)
   └─→ StakingProvider.tsx      (reads state.account / state.chainId only,
                                  passes them as two plain arguments into useStaking)
```

**Where the source of truth exists:** `window.ethereum` itself — the browser
extension/injected provider — is the actual source of truth for which account and chain
are active. `WalletState` (`walletTypes.ts`) is a client-side mirror of it, kept in sync
by (a) an initial read and (b) live event subscriptions. The app never writes back into
MetaMask's own state directly; it only ever *requests* things (`eth_requestAccounts`,
`wallet_switchEthereumChain`) that the user approves inside MetaMask, and then reacts to
whatever MetaMask reports afterward via the same event/read path.

**How wallet state propagates:** through Context only, one level — `WalletProvider`
exposes the whole wallet API surface; every consumer reads it via `useWalletContext()`.
The one exception is deliberate: `StakingProvider.tsx` doesn't hand the whole wallet
object down into `useStaking` — it extracts exactly `account` and `chainId` and passes
them as two plain function arguments. `useStaking` has no import of, or dependency on,
`WalletProvider`/`useWalletContext` at all.

**Why designed this way:** single-writer principle. Every call to
`window.ethereum.request/on/removeListener` happens in exactly one file
(`useWallet.ts`). No other file in the codebase touches `window.ethereum` directly. This
avoids the classic bug this assignment is explicitly testing for — two independent
pieces of code each tracking "the current account" and drifting out of sync. It also
means that if the provider layer changed (WalletConnect, EIP-6963 multi-provider
discovery), exactly one file would need to change.

---

## 2. MetaMask Event Subscription

**Every listener registered:** `accountsChanged` and `chainChanged`, both in the
*second* `useEffect` in `useWallet.ts` (empty dependency array `[]`), separate from the
*first* `useEffect` (dependency `[isMobile]`) that does the one-time `eth_accounts`/
`eth_chainId` restore.

```ts
useEffect(() => {
  const ethereum = window.ethereum
  if (!ethereum) return

  const handleAccountsChanged = (accounts: string[]) => {
    dispatch({ type: 'ACCOUNTS_CHANGED', payload: accounts })
  }
  const handleChainChanged = (chainId: string) => {
    dispatch({ type: 'CHAIN_CHANGED', payload: chainId })
  }

  ethereum.on('accountsChanged', handleAccountsChanged)
  ethereum.on('chainChanged', handleChainChanged)

  return () => {
    ethereum.removeListener('accountsChanged', handleAccountsChanged)
    ethereum.removeListener('chainChanged', handleChainChanged)
  }
}, [])
```

**Why each is required:** `accountsChanged` is the only way to learn the user switched
or disconnected an account inside MetaMask without polling; `chainChanged` is the only
way to learn the network changed. Both are required by the assignment's "update
instantly without a page refresh" requirement — without them, the only way to detect
either change would be re-requesting on some trigger (a poll, or a page reload), which
is explicitly what the assignment says not to do.

**Why two separate effects, not one:** the restore effect's dependency array
(`[isMobile]`) reflects "this can conceptually re-run if device type changes"; the
listener effect's empty array reflects "these must be registered exactly once for the
component's lifetime." Combining them would mean the real MetaMask listeners get torn
down and re-added on a dependency change that has nothing to do with them.

**Why unsubscribe at that point:** the cleanup function returned from the effect runs on
unmount (or immediately after the first mount under React 18/19 StrictMode's dev-only
double-invoke check), and matches each `.on()` with `.removeListener()` using the exact
same function reference (`handleAccountsChanged`, `handleChainChanged` — named `const`
closures declared *inside* the effect, not inline arrows passed straight to `.on()`).
This matters because MetaMask's EventEmitter-style API needs the identical reference to
unregister a specific listener; a fresh inline arrow passed to `removeListener` wouldn't
`===` the one originally registered, and nothing would actually be removed.

**What happens if listeners aren't removed:** a memory leak, because `window.ethereum`
outlives the React component tree — it's a singleton MetaMask sets up once per page
load. An un-removed listener holds a closure over the *old* component's `dispatch`.
If the component remounted (StrictMode's double-invoke, or route changes if this app
grew routing), listeners would accumulate — each future real-world `accountsChanged`/
`chainChanged` event would then fire multiple stale dispatches, and the stale-context
guard in `useStaking.ts` (Q10) or the reward math could run multiple times per single
real event.

---

## 3. Account Change Handling

**Account changes:** MetaMask fires `accountsChanged` → `handleAccountsChanged` in
`useWallet.ts` dispatches `ACCOUNTS_CHANGED` with the new array →
`walletReducer.ts`'s `ACCOUNTS_CHANGED` case: an empty array sets
`status: 'disconnected'`, `account: null`; a non-empty array sets `status: 'connected'`,
`account: accounts[0]`. No reload — `WalletCard.tsx` re-renders with the new masked
address purely because it reads `state.account` from context. If a stake/unstake was
mid-flight, its outcome is handled independently by the stale-context guard in
`useStaking.ts` (see Q6/Q10) — that mechanism doesn't live in `walletReducer.ts` at all.

**Disconnect:** MetaMask fires `accountsChanged` with `[]` both when the user
disconnects the site from all accounts *and* when the wallet is locked — there's no
separate, reliably-fired "disconnect" event across wallet versions for this case, so
both surface identically through the same `ACCOUNTS_CHANGED` path with an empty array. I
want to be explicit that this is a genuine limitation of the MetaMask event API, not an
oversight in this code.

**Reconnect:** the user clicks Connect again → `connect()` in `useWallet.ts` calls
`eth_requestAccounts` → on success, dispatches `CONNECT_SUCCESS` with the (possibly new)
account and current chainId → same reducer path as the very first connection.

---

## 4. Network Handling

**Where validation occurs:** `isSupportedStakingChain()` in `src/constants/networks.ts`
— a one-line pure function, `chainId === SUPPORTED_STAKING_CHAIN_ID` (Sepolia,
`'0xaa36a7'`). It's called from exactly one place — `walletReducer.ts`, every time
`chainId` is set (`INITIALIZED`, `CONNECT_SUCCESS`, `CHAIN_CHANGED`) — and the result is
stored as `WalletState.isSupportedNetwork`. No component re-implements this check;
they only ever read the precomputed boolean.

**How staking is disabled:** `StakingCard.tsx` computes
`isLocked = walletState.status !== 'connected' || !walletState.isSupportedNetwork` and
passes `disabled={isLocked || ...}` to the amount field and both buttons.

**How the user is informed:** `NetworkBanner.tsx` renders whenever
`state.status === 'connected' && !state.isSupportedNetwork`, naming the actual network
via `state.networkName` (`getNetworkName()`), with a "Switch to Sepolia" action.

**Alternative approaches considered:**

- **A three-state model** (Sepolia supported / a recognized-but-unsupported chain like
  Ethereum Mainnet shown more softly / a totally unknown chain shown as an error) — I
  actually drafted this during planning and caught it myself on review: it creates a
  silent third state the assignment doesn't ask for, where a recognized chain could
  disable staking *without* showing the required "prominent warning banner." I
  corrected the plan and the implementation so every non-Sepolia chain — recognized or
  not — is treated identically.
- **Inlining the chain check in every component that needs it**, instead of
  precomputing one boolean in the reducer. Rejected: that would create N places that
  could drift out of sync if `SUPPORTED_STAKING_CHAIN_ID` ever changed, versus one
  source of truth computed once.

---

## 5. Reward Counter

**Why `setInterval()` alone is insufficient:** if the reward *value* were incremented by
a fixed amount inside the interval callback (`reward += rate` every tick), the counter
would depend on every tick actually firing.

**What happens when the tab becomes inactive:** browsers throttle or fully suspend
`setInterval`/`setTimeout` in background tabs (commonly down to ~1 tick/second or
slower; mobile OSes suspend JS execution even more aggressively) specifically to save
battery. A tick-accumulating counter would simply miss those suspended ticks and
permanently lose that reward — the user would return to a lower number than they
actually earned, because the increments that should have happened never ran.

**How this implementation prevents drift:** `calculatePendingReward()`
(`src/features/staking/rewardCalculator.ts`) is a pure function of `stakedAt` (a
captured timestamp) and `now` — `stakedBaseUnits * elapsedMilliseconds *
ratePerSecondPpm / 1_000_000_000n` — not a function of how many ticks fired.
`RewardCounter.tsx`'s `setInterval` (every 250ms) and its `visibilitychange` listener
exist *only* to call `setNow(Date.now())` and trigger a re-render; neither ever mutates
the reward directly. If the tab is backgrounded for ten minutes and the interval is
fully suspended, the moment it becomes visible again the `visibilitychange` handler
fires once, `now` updates to the real current time, and `calculatePendingReward`
recomputes using the full real elapsed duration in that single recomputation — no
reward is lost, because none was ever tied to how many ticks happened to run.

**Why it remains accurate:** the only source of truth is `stakedAt` plus whatever `now`
is at render time — never an accumulator, so there's nothing that can drift, compound
rounding error, or lose a tick.

**Alternative considered:** a Web Worker to keep a timer running reliably even under
main-thread throttling. Rejected as solving the wrong problem — a Worker helps you get a
tick to *fire* reliably, but I don't need reliable ticks, I need the *value* to be
correct whenever it's read, which timestamp-derivation already guarantees without a
Worker.

---

## 6. Transaction Lifecycle

**Walkthrough of a double-click on Stake:**

- **First click:** `stake()` in `useStaking.ts` — the guard
  `if (pendingRef.current || state.transactionStatus === 'pending') return` passes
  (both false) → `validateStakeAmount` passes → `pendingRef.current = true` is set
  **synchronously**, before any `await` → `dispatch({ type: 'TRANSACTION_START', ... })`
  sets `transactionStatus: 'pending'` → the code then hits
  `await simulateTransaction(...)`.
- **Loading:** `StakingCard.tsx` reads `isPending = state.transactionStatus ===
  'pending'` and disables the amount field and both buttons; the Stake button shows a
  `CircularProgress` via `startIcon` when `state.activeAction === 'stake'`.
- **Duplicate click:** if the second click fires before React has re-rendered with the
  new `transactionStatus` — i.e. before the DOM `disabled` attribute would actually
  reflect it — the second call to `stake()` runs the *same* closure (no render
  happened in between). `pendingRef.current` is already `true` (set synchronously by
  the first call, before its own `await`), so the guard returns immediately. This is
  exactly why the ref exists instead of relying on `state.transactionStatus` alone:
  `state` inside that closure is the *previous* render's snapshot, so checking it in
  the second call would still read the stale pre-dispatch value and would fail to
  block anything — a plain `useRef` is the only signal available that's
  synchronously true regardless of render timing.
- **Transaction completion:** ~2000ms later (`MINING_DELAY_MS` in
  `mockTransaction.ts`), the promise resolves with a receipt. `useStaking.ts` rechecks
  the wallet-context guard (Q10) — if it still matches, `dispatch({ type:
  'TRANSACTION_SUCCESS', ... })` runs; `stakingReducer.ts` realizes any pending reward,
  moves principal from available to staked balance, sets `stakedAt`, and stores the
  receipt.
- **UI update:** `StakingCard.tsx` re-enables the buttons and shows the new balances;
  `TransactionReceiptCard.tsx` renders the receipt; `RewardCounter.tsx` starts showing a
  nonzero, growing reward.

**How duplicate transactions are prevented, in one sentence:** two independent layers —
a synchronous `useRef` guard that catches a second call in the same tick (before any
render), and a disabled DOM button that catches a second click after a render has
occurred — because either one alone has a gap the other closes.

---

## 7. Mobile Keyboard Handling

The mechanism is answered in full in Part 1, Q4 (`useMobileViewport.ts`'s
`--visual-viewport-height` CSS variable, the `100dvh` fallback, and the 250ms-delayed
`scrollIntoView` on focus) — I won't restate the API/CSS details here. This answer adds
the Android/iOS/WebView-specific angle that question didn't ask for directly.

**Android vs. iOS:** Android Chrome's viewport-resize behavior on keyboard open is
configurable per-page via the `interactive-widget` viewport meta value and has changed
across Chrome versions; iOS Safari has historically had the more unreliable
`100dvh`-vs-keyboard interaction of the two. Rather than branch behavior per platform
(which I have no way to verify without physical devices in this environment), the
`visualViewport`-driven CSS variable approach is deliberately platform-agnostic — it
reads whatever the browser actually reports for the *visual* viewport, rather than
assuming a specific browser's `dvh` implementation is correct.

**WebView specifically — the part that's actually Web3-relevant here:** this app's
core wallet-connection story assumes it may be opened inside a *wallet app's own
in-app browser* (`src/features/wallet/mobileProvider.ts`'s `isMobileUserAgent()`
gates the "Open in MetaMask" fallback), since a regular mobile Safari/Chrome tab has no
injected `window.ethereum` at all. That in-app WebView is a different rendering engine
context than the host OS's default mobile browser, and older WebView versions may not
implement `window.visualViewport` at all — which is exactly why `updateHeight()` in
`useMobileViewport.ts` falls back to `window.innerHeight` when `visualViewport` is
`undefined`, rather than assuming it's always present.

---

## 8. Testing Strategy

Answered in full in Part 1, Q7 (43 tests, 8 files, the pure-function/hook-level split,
the real bug I caught by hand in `calculatePendingReward`, and the known DOM-level test
gap). Nothing Web3-specific to add beyond what's there: the fake-provider approach
(`src/test/fakeEthereum.ts`) and fake timers are exactly what let the wallet-sync and
transaction-lifecycle integration tests run deterministically without a real MetaMask
instance.

---

## 9. Scalability

**100,000 users, multiple supported networks, multiple wallet providers — what I'd
redesign first:**

**Multiple supported networks:** today, "supported" is a single hardcoded equality
check (`isSupportedStakingChain`, `src/constants/networks.ts`) against one chain ID, and
— more importantly — `StakingState` itself has zero chain-awareness: there's exactly one
staking balance, shared across whatever chain happens to be connected. Supporting
multiple networks isn't just widening `isSupportedStakingChain` to a `Set`/array lookup
(small); it means `StakingState` needs to become chain-keyed (e.g.
`Record<chainId, StakingState>`), and every reducer action needs a `chainId` in its
payload. That's a genuine reducer redesign, not a tweak.

**Multiple wallet providers:** the entire wallet layer assumes a single global
`window.ethereum` (`src/types/ethereum.d.ts`'s `declare global { interface Window {
ethereum?: EthereumProvider } }`). That assumption breaks the moment a user has more
than one injected wallet (MetaMask + Coinbase Wallet + Rabby can all attempt to inject
into `window.ethereum` and clobber each other — the real-world EIP-6963
multi-provider scenario). I'd redesign wallet discovery around EIP-6963
(`window.addEventListener('eip6963:announceProvider', ...)`) so the user can pick among
multiple announced providers, rather than reading `window.ethereum` directly — a
different discovery mechanism, not a refactor of `useWallet.ts`'s existing logic.

**100,000 users:** there's no backend here — the mock/simulated design means user count
doesn't stress a server that doesn't exist. The actual bottleneck at that scale is
mobile cold-load performance (Core Web Vitals matter more, not less, for a mobile-first
dApp with real users), so I'd code-split the wallet/staking features (`React.lazy`) so
initial paint doesn't wait on MUI plus the whole wallet stack before the page is
interactive.

---

## 10. Technical Challenge

Answered in full in Part 1, Q9 — the stale-wallet-context guard in `useStaking.ts`
(the `walletRef` vs. captured-`context` split, and why an `AbortController` or a
reducer-level wallet read were both rejected in favor of it).

---

## 11. Future Improvements

Answered in full in Part 1, Q10. The one Web3-specific addition I'd rank alongside that
list: **EIP-6963 multi-provider discovery** (Q9 above) — right now the app silently
assumes `window.ethereum` is MetaMask and the only injected provider, which is
increasingly not true for users running multiple wallet extensions simultaneously.
