# Known Limits & Scope Boundaries

Brankass is engineered to be transparent about what is live today, what depends on QoreChain's testnet release cycle, and what is intentionally out of scope for this hackathon build.

---

## 1. Network Availability (`qorechain-diana` vs `qorechain-vladi`)

- **Diana Testnet (`qorechain-diana`, v3.2.10, EVM Chain ID `9800`)**: Both required precompiles — `0x...0a01` (`pqcVerify`) and `0x...0a02` (`pqcKeyStatus` v3.2.4 4-tuple) — are **active and verified** live (`npm run test:live`).
- **QoreX EVM Window Security Boundary**: QoreX intentionally refuses dApp-originated `/qorechain.pqc.v1.MsgOpenEVMWindow` calls via `qorexSignAndBroadcast` (`QOREX_REFUSED_TYPE_URLS`). Users must open an EVM Authorisation Window (**Any contract**) directly inside the QoreX extension before deploying or writing to `BrankassVault`. Brankass triggers a dApp-originated hybrid-signed `/cosmos.bank.v1beta1.MsgSend` check-in (`Hybrid Check-In`) instead.
- **Vladi Mainnet (`qorechain-vladi`, EVM Chain ID `9801`)**: Per QoreChain documentation, EVM PQC precompiles (`0x...0a01` and `0x...0a02`) are currently active on **Diana Testnet only** and not yet enabled on mainnet. Deploying `BrankassVault` on a chain without `0x...0a02` active will safely revert on `createVault` (typed interface guard).

## 2. QoreX Account Type Requirement (Coin Type 60)

- QoreChain EVM transactions strictly require an **EVM account (`eth_secp256k1`, BIP-44 Coin Type 60)** in QoreX.
- Default Cosmos accounts (Coin Type `118`) cannot execute EVM transactions or use `BrankassVault`. Users must create/select a Coin-60 account in QoreX and register an ML-DSA-87 key on that account.

## 3. Hybrid EVM Authorisation Window Constraints

- Every EVM write transaction on QoreChain requires an active `MsgOpenEVMWindow` opened via a hybrid (`secp256k1` + `ML-DSA-87`) Cosmos transaction.
- Protocol maximums per window: `17,280` blocks (~24 hours), `1,000` transactions, and `maxValue` denominated in `uqor` (must cover both `msg.value` and worst-case `gasLimit * gasPrice`).
- Opening a window via Cosmos advances the account's nonce; `BrankassWorkspace` refreshes window status automatically after broadcast.

## 4. Asset & Custody Scope

- **Native `QOR` only**: `BrankassVault` escrows native `QOR` (`msg.value`). ERC-20 / ERC-721 support is intentionally omitted to keep contract surface area minimal and auditable.
- **No partial withdrawals or top-ups**: Each vault represents a single atomic principal amount with a clean terminal state (`CLAIMED`, `CANCELLED`, or `VETOED`).
- **Browser veto keyfile custody**: Veto keypairs generated via `@qorechain/pqc` in `/app` live purely in browser memory and are exported as JSON only when the user clicks **Download Keyfile**. Brankass has no backend and cannot recover a lost veto keyfile.
- **Interactive Sandbox vs Live Diana**: The Interactive Sandbox persists simulated vault state in browser `localStorage` and runs real FIPS-204 `mldsa87.verify` locally via `@qorechain/pqc`. It is intended for instant evaluation without a funded wallet and does **not** settle on-chain. Switch to **Live Diana (9800)** for real testnet settlement.

## 5. Audit Status

- `BrankassVault.sol` was written with strict CEI ordering, `nonReentrant` guards, typed precompile interfaces, and domain-separated signatures, but has **not** undergone a third-party commercial security audit. Use only with testnet `QOR` on `qorechain-diana`.
