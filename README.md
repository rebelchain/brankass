# Brankass

[![Built on QoreChain](https://img.shields.io/badge/Built%20on-QoreChain-7C3AED.svg)](https://build.qorechain.io/p/brankass)
[![verify](https://github.com/rebelchain/brankass/actions/workflows/verify.yml/badge.svg)](https://github.com/rebelchain/brankass/actions/workflows/verify.yml)
[![network: diana testnet](https://img.shields.io/badge/network-diana%20testnet%20(9800)-FA7F62.svg)](https://explore.qore.network)
[![license: MIT](https://img.shields.io/badge/license-MIT-3B82F6.svg)](LICENSE)

**A non-custodial time-lock, inheritance, and ML-DSA-87 emergency veto vault on QoreChain.** Brankass locks native `QOR` inside an immutable Solidity contract on `qorechain-diana`, gates vault creation on an on-chain post-quantum key check (`0x...0a02`), and lets any account rescue an active vault with a 4,627-byte FIPS-204 signature verified directly in the EVM (`0x...0a01`).

[Live app](https://brankass.vercel.app) · [Workspace](https://brankass.vercel.app/app) · [Evidence](PROOF.md) · [Verify it yourself](#verify-it-yourself) · [Demo video](https://youtu.be/Ml9IDjx90Fw) · [Threat model](THREAT_MODEL.md) · Track: Quantum Pass

![Brankass](docs/cover.jpg)

**Contents:** [The Problem](#the-problem) · [How It Works](#how-it-works) · [Verify It Yourself](#verify-it-yourself) · [Trust Model](#trust-model) · [Built on QoreChain](#built-on-qorechain) · [Deployments & Evidence](#deployments--evidence) · [Quick Start](#quick-start) · [Codemap](#codemap) · [Checklist](#quantum-pass-checklist--feature-status) · [License](#credits--license)

---

## The Problem

Self-custody over long time horizons has an unresolved tension. If you hold funds in a plain wallet and lose access to your keys, the balance is gone for good. Standard smart-contract time-locks and dead man's switches solve the inactivity side of that problem, allowing a designated beneficiary to step in once a deadline passes without a check-in.

The catch is that classical EVM vaults still rely on `secp256k1` as their sole root of authority. If an owner's ECDSA key is leaked, or eventually recovered by a quantum attacker before a vault matures, that attacker can impersonate the owner, cancel the vault, or redirect the funds. On a standard EVM chain there is no post-quantum override that lets the legitimate owner intervene. Brankass uses QoreChain's native `0x...0a02` and `0x...0a01` precompiles so vault creation requires a registered ML-DSA-87 key and any active vault can be swept to a clean recovery address with an offline 4,627-byte FIPS-204 signature, even if the classical wallet is already compromised.

---

## How It Works

Brankass combines QoreChain's **hybrid-signed EVM Authorisation Window** with **native EVM post-quantum precompiles** into a single self-contained Solidity contract (`contracts/BrankassVault.sol`):

```mermaid
flowchart LR
    U[Owner / QoreX Coin-60] -->|1. Hybrid-signed MsgOpenEVMWindow| CW[Cosmos AnteHandler]
    CW -->|Authorizes bounded EVM window| EVM[QoreChain EVM Engine 9800]
    U -->|2. createVault + QOR deposit| BV[BrankassVault.sol]
    BV -->|3. Staticcall pqcKeyStatus| P2[Precompile 0x...0a02]
    P2 -->|registered + ML-DSA-87 + PoP| BV
    U -.->|4a. heartbeat / ownerCancel| BV
    B[Beneficiary] -.->|4b. claim after deadline| BV
    R[Any Relayer / Recovery Account] -->|4c. quantumEmergencyVeto + 4,627B ML-DSA-87 sig| BV
    BV -->|5. Staticcall pqcVerify| P1[Precompile 0x...0a01]
    P1 -->|Valid FIPS-204 signature| REC[Recovery Address]
```

1. **Quantum Readiness Gate (`0x...0a02`)**: Before `createVault` accepts a deposit, `BrankassVault` queries QoreChain's native `pqcKeyStatus` precompile. Vault creation reverts unless the owner has a registered **ML-DSA-87 (`algorithmId == 1`)** key on QoreChain (and, when `strictPoP` is enabled, `possessionProven == true`).
2. **Time-Lock or Dead Man's Switch**:
   - **Time-Lock (`VaultMode.TIMELOCK`)**: Locks native `QOR` until a fixed maturity timestamp (`60s` minimum for rapid testnet demos up to `10 years`).
   - **Dead Man's Switch (`VaultMode.DEADMAN`)**: Requires periodic `heartbeat(vaultId)` check-ins from the owner. If the owner stops checking in past the interval, the designated beneficiary can call `claim(vaultId)`.
3. **Pay-to-Pubkey-Hash Emergency Veto (`0x...0a01`)**: At vault creation, the owner commits only a 32-byte `keccak256(mlDsa87Pubkey)` hash on-chain (keeping storage footprint minimal). If their classical ECDSA key is ever exposed, they sign a domain-separated rescue message offline using their **ML-DSA-87** veto key (`@qorechain/pqc`). **Any account or relayer** can submit `quantumEmergencyVeto(vaultId, pubkey, signature, recoveryAddress)`—`BrankassVault` verifies `keccak256(pubkey) == vetoPubkeyHash`, validates the 4,627-byte signature on-chain via precompile `0x...0a01`, discards the signature without writing it to storage, and immediately sweeps funds to `recoveryAddress`.

---

## Verify It Yourself

No `npm install`, wallet, or private key required. One command queries `api-testnet.qore.host`, `evm-testnet.qore.host`, and `brankass.vercel.app` using only `python3` stdlib to re-verify all 14 live claims in ~12 seconds:

```bash
git clone https://github.com/rebelchain/brankass && cd brankass
bash scripts/verify.sh
```

```text
  [PASS] 01. Network endpoints (qorechain-diana / 9800) — cosmos=qorechain-diana, evmChainId=9800
  [PASS] 02. Deployer ML-DSA-87 key & PoP on REST — algorithm=dilithium5, possession_proven=true
  [PASS] 04. Hybrid MsgOpenEVMWindow tx (87C43CA7...E0BCE36) — height=11087795, pqc_hybrid_verify=verified
  [PASS] 05. App Hybrid Check-In MsgSend tx (55070CA9...7B45F0) — height=11092234, pqc_hybrid_verify=verified
  [PASS] 06. BrankassVault deployment & bytecode (0x9ee6...b7b2) — block=11087939, runtimeBytes=7862
  [PASS] 07. Live contract -> precompile 0x0a02 getAccountPqcStatus — registered=true, algorithmId=1, possessionProven=true
  [PASS] 11. Vault #1 ML-DSA-87 quantumEmergencyVeto via 0x0a01 (0xf8b97f...bf8e) — block=11093002, gasUsed=302,768, vaultStatus=VETOED(3)
  [PASS] 13. Vault #2 maturity claim (0xcaf40c...73e37) — block=11094880, gasUsed=44,960, vaultStatus=CLAIMED(1)
  ...
Summary: 14/14 checks passed in 12.4s
ALL CHECKS PASSED
```

---

## Trust Model

| Component | Who controls it | What it can / cannot do |
| --- | --- | --- |
| `BrankassVault.sol` | Immutable on-chain bytecode (no admin, no upgradeability, no pause key) | Holds native `QOR` strictly by contract rules; no developer backdoor exists. |
| Owner Coin-60 EOA (`eth_secp256k1`) | Vault creator via QoreX | Can create vaults, send heartbeats, and cancel before maturity — gated by QoreChain's hybrid-signed EVM Authorisation Window. |
| Offline ML-DSA-87 Veto Key | Owner (generated locally in browser via `@qorechain/pqc`) | Never leaves the browser unless downloaded by the user. Can override and rescue an active vault even if the classical ECDSA key is stolen. |
| Beneficiary Address | Chosen by owner at vault creation | Cannot touch funds before `unlockTime` or `lastHeartbeat + heartbeatInterval`. Can claim after deadline. |
| Backend / Database | **None** | Zero centralized servers, zero telemetry, zero API keys required. Reads go directly to QoreChain RPC/REST. |

See [THREAT_MODEL.md](THREAT_MODEL.md) for full adversarial analysis and [LIMITS.md](LIMITS.md) for known constraints.

---

## Built on QoreChain

Brankass uses QoreChain's protocol primitives directly rather than bolting generic EVM code onto a new RPC:

| QoreChain Primitive | Address / Package | Role in Brankass |
| --- | --- | --- |
| **PQC Verify Precompile** | `0x0000000000000000000000000000000000000a01` | Verifies 4,627-byte FIPS-204 ML-DSA-87 emergency veto signatures directly inside `BrankassVault.quantumEmergencyVeto()`. |
| **PQC Key Status Precompile (v3.2.4)** | `0x0000000000000000000000000000000000000a02` | Enforces registered ML-DSA-87 key and optional `possessionProven` check at `createVault()` time via the 4-tuple return signature. |
| **Hybrid EVM Authorisation Window** | `/qorechain.pqc.v1.MsgOpenEVMWindow` | Opened directly inside QoreX (`secp256k1` + `ML-DSA-87`, selecting **Any contract**) because QoreX intentionally refuses dApp-originated window changes (`QOREX_REFUSED_TYPE_URLS`). Brankass polls live status via REST and provides a dApp-originated **Hybrid Check-In** (`MsgSend`) via `qorexSignAndBroadcast`. |
| **Official QoreChain SDKs** | `@qorechain/evm` (`^0.14.0`), `@qorechain/pqc` (`^0.2.3`), `@qorechain/wallet-adapter` (`^0.6.0`) | Deployment & typed RPC (`@qorechain/evm`), browser FIPS-204 ML-DSA-87 keygen/signing/SHAKE-256 (`@qorechain/pqc`), EIP-6963 QoreX connection & hybrid broadcast (`@qorechain/wallet-adapter`). |
| **Official Scaffolder** | `create-qorechain-dapp` (`evm-solidity`) | Official scaffold kept intact in [`apps/scaffold`](apps/scaffold) (`npx create-qorechain-dapp@latest scaffold --template evm-solidity --network testnet --package-manager npm --yes --no-install`). |
| **Network Target** | `qorechain-diana` (EVM Chain ID `9800`) | Active Diana Testnet (`v3.2.10`) where both `0x...0a01` and `0x...0a02` precompiles are live and verified. |

---

## Deployments & Evidence

Live deployed app: **[https://brankass.vercel.app](https://brankass.vercel.app)** (`/app` workspace)

Live verified artifacts on **QoreChain Diana Testnet (`qorechain-diana`, Chain ID `9800`)**:

- **Deployer Testnet Address**: `qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm` (`0xea13780493635a33734d93fc1bd8e5ec7177dfa5`)
- **Deployed `BrankassVault` Contract**: [`0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2`](https://explore.qore.network/address/0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2) (Block `11087939`, `7,862` runtime bytes)
- **Deployment EVM Tx**: [`0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6`](https://explore.qore.network/tx/0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6)
- **Hybrid-Signed `MsgOpenEVMWindow` Tx** (`PQCHybridSignature`, `pqc_hybrid_verify: verified`): [`87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36`](https://explore.qore.network/tx/87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36)
- **App Hybrid Check-In (`MsgSend`, memo `Brankass: ML-DSA-87 hybrid check-in`)**: [`55070CA9B15C174CA88B976D1FB9561950F96960045728877152FBA6FE7B45F0`](https://explore.qore.network/tx/55070CA9B15C174CA88B976D1FB9561950F96960045728877152FBA6FE7B45F0)
- **Live `createVault` (`0x...0a02` gate, Vault #1)**: [`0xba48b4572d5f4c0ccc89e717b7b34c46a3edb30c39e72c81f48b42f53bf88fd2`](https://explore.qore.network/tx/0xba48b4572d5f4c0ccc89e717b7b34c46a3edb30c39e72c81f48b42f53bf88fd2) (`353,690` gas)
- **Live `heartbeat` (Vault #1)**: [`0xc7d161ed9e38e49737c5f2d79df47eb3e9367a84f25ecf89b69f6bdbfec89e2e`](https://explore.qore.network/tx/0xc7d161ed9e38e49737c5f2d79df47eb3e9367a84f25ecf89b69f6bdbfec89e2e) (`38,374` gas)
- **Live `quantumEmergencyVeto` (`0x...0a01` ML-DSA-87 verify, Vault #1)**: [`0xf8b97f726f1085b1816ceb369efcdb860ab775fb7bb0ce64faa9ab04b794bf8e`](https://explore.qore.network/tx/0xf8b97f726f1085b1816ceb369efcdb860ab775fb7bb0ce64faa9ab04b794bf8e) (`302,768` gas)
- **Live `createVault` + Beneficiary `claim` (Vault #2)**: [`0x57d5744a274d019cc518366f0d7ad5c04cb7021116384c226156674eb4db5b26`](https://explore.qore.network/tx/0x57d5744a274d019cc518366f0d7ad5c04cb7021116384c226156674eb4db5b26) → [`0xcaf40cf541a536f2525f206ea5681034b6c05e15a7ee01179b18868be9f73e37`](https://explore.qore.network/tx/0xcaf40cf541a536f2525f206ea5681034b6c05e15a7ee01179b18868be9f73e37) (`44,960` gas)

Full verification commands and transaction status ledger are recorded in **[PROOF.md](PROOF.md)**.

For reviewers evaluating the UI before connecting QoreX, Brankass also ships with an **Interactive Sandbox** mode inside `/app` (simulated chain state, **real** browser-side FIPS-204 ML-DSA-87 key generation, signing, and verification via `@qorechain/pqc`)—clearly separated from **Live Diana Testnet (`9800`)** mode.

---

## Quick Start

### Prerequisites

- Node.js `>= 22.13` (tested on Node `22.23.5` / npm `10.9.9`)
- [QoreX Wallet](https://docs.qorechain.io) browser extension with an **EVM (`eth_secp256k1`, Coin Type 60)** account funded with Diana Testnet `QOR` from the [faucet](https://dashboard.qorechain.io/faucet).
- A registered ML-DSA-87 PQC key on that Coin-60 account (`MsgRegisterPQCKeyV2`).

### 1. Install, Compile & Test

```bash
npm install
npm run compile
npm test
npm run test:live
```

- `npm run compile` compiles `contracts/BrankassVault.sol` (`pragma solidity ^0.8.24` via `solc 0.8.39`, EVM version `paris`) and outputs `contracts/BrankassVault.artifact.ts`.
- `npm test` runs the 11 automated unit & edge-case tests (`tests/brankass.test.ts`).
- `npm run test:live` runs read-only live checks against `0x...0a01` and `0x...0a02` on Diana Testnet.
- `npm run verify:claims` runs `scripts/verify.sh` to re-check all 14 live claims without dependencies.

### 2. Run the Web Application

```bash
npm run dev
```

Open `http://localhost:3000`:
- `/` — Editorial landing page introducing Brankass and QoreChain's quantum vault primitives.
- `/app` — Interactive Brankass Vault workspace supporting **Interactive Sandbox** and **Live Diana Testnet (`9800`)**, pre-configured to the live deployed contract (`0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2`).

To deploy your own fresh instance of `BrankassVault`, either open an EVM Authorisation Window (**Any contract**) inside QoreX and click **Deploy Vault Contract** in `/app?mode=live`, or configure `.env` from `.env.example` and run `npm run deploy`.

### 3. Official `create-qorechain-dapp` Reference Scaffold

The unmodified `evm-solidity` starter generated with:

```bash
npx create-qorechain-dapp@latest scaffold --template evm-solidity --network testnet --package-manager npm --yes --no-install
```

lives in [`apps/scaffold`](apps/scaffold) (`cd apps/scaffold && npm install && npm run typecheck`).

---

## Codemap

| Path | What lives here | Open first |
| --- | --- | --- |
| `contracts/BrankassVault.sol` | Immutable Time-Lock, Dead Man's Switch & ML-DSA-87 Emergency Veto contract (`7,862` runtime bytes) | `_requireOwnerPqcKey` (`0x...0a02`), `quantumEmergencyVeto` (`0x...0a01`) |
| `contracts/interfaces/IQorePQC.sol` | Typed Solidity interface for QoreChain precompiles `0x...0a01` & `0x...0a02` (v3.2.4 4-tuple) | `pqcVerify`, `pqcKeyStatus` |
| `lib/qorechain/pqc.ts` | Browser FIPS-204 ML-DSA-87 keygen, deterministic signing, verification & SHAKE-256 note hashing | `generateVetoKeyFile`, `buildVetoMessageHex` |
| `lib/qorechain/network.ts` | EIP-6963 QoreX discovery, `0x...0a02`/REST PQC inspection, EVM window polling & hybrid `MsgSend` check-in | `fetchAccountPqcStatus`, `sendHybridCheckInViaQorex` |
| `components/workspace/` | Dual-mode vault workspace (`/app`), public relayer veto lookup, and 1-click QoreX contract deployer | `BrankassWorkspace.tsx`, `EmergencyVetoPanel.tsx` |
| `scripts/verify.sh` | Zero-install 14-claim live verifier against Diana REST/EVM & `brankass.vercel.app` | `bash scripts/verify.sh` |
| `scripts/check-hygiene.mjs` | Secret, placeholder, stale-claim, and README link/anchor guard enforced in CI | `npm run check:hygiene` |
| `tests/brankass.test.ts` | Automated unit & edge-case test suite (`11/11` passing in ~1.3s) | `npm test` |
| `apps/scaffold/` | Official `create-qorechain-dapp` (`evm-solidity`) reference scaffold | `apps/scaffold/scripts/deploy.ts` |
| `PROOF.md` & `THREAT_MODEL.md` | Verifiable on-chain ledger, adversarial analysis, [LIMITS.md](LIMITS.md), and [AI_USAGE.md](AI_USAGE.md) | `PROOF.md` |
| `docs/` | [ARCHITECTURE.md](docs/ARCHITECTURE.md), [SECURITY.md](docs/SECURITY.md), [DESIGN.md](docs/DESIGN.md), [DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | `docs/ARCHITECTURE.md` |

---

## Quantum Pass Checklist & Feature Status

| Requirement / Feature | Status | Reference |
| --- | --- | --- |
| Official `create-qorechain-dapp` (`evm-solidity`) scaffold | **VERIFIED** | `apps/scaffold/`, `scripts/deploy.ts` |
| Connects QoreX Wallet (EIP-6963 + native hybrid broadcaster) | **VERIFIED** | `lib/qorechain/network.ts` |
| Deployed `BrankassVault` on QoreChain Diana Testnet (`9800`) | **VERIFIED** | `0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2` ([PROOF.md](PROOF.md)) |
| Hybrid-signed transactions (`MsgOpenEVMWindow` + App `MsgSend`) | **VERIFIED** | `87C43CA7...E0BCE36`, `55070CA9...7B45F0` ([PROOF.md](PROOF.md)) |
| Live precompiles `0x...0a01` (`pqcVerify`) & `0x...0a02` (`pqcKeyStatus`) | **VERIFIED** | `npm run test:live`, `bash scripts/verify.sh` |
| Automated unit & edge-case tests + GitHub Actions CI | **VERIFIED** (11/11) | `tests/brankass.test.ts`, `.github/workflows/verify.yml` |
| Live `createVault` (`0x...0a02`), `heartbeat`, `quantumEmergencyVeto` (`0x...0a01`), `claim` | **VERIFIED** | Vault #1 & Vault #2 end-to-end on Diana ([PROOF.md](PROOF.md)) |
| Owner pre-maturity `ownerCancel` | **IMPLEMENTED-UNTESTED** (on-chain) | Verified in Sandbox; identical `_safeTransfer` + CEI path as `claim` |
| Live Vercel Deployment | **VERIFIED** | [https://brankass.vercel.app](https://brankass.vercel.app) |
| Interactive Sandbox mode (`/app`) | **MOCKED** (real ML-DSA-87 crypto, simulated chain state) | `lib/sandbox.ts` |
| Public MIT-licensed repo with docs, `AI_USAGE.md`, & cover image | **VERIFIED** | `LICENSE`, `AI_USAGE.md`, `docs/cover.jpg` |

---

## Credits & License

- **QoreChain Kits & Scaffolder**: Built with [`create-qorechain-dapp`](https://build.qorechain.io/kits) (`evm-solidity` template in `apps/scaffold`), `@qorechain/evm`, `@qorechain/pqc`, and `@qorechain/wallet-adapter`.
- **Open-Source Libraries & Fonts**: Next.js, React, Tailwind CSS, `viem`, `solc`, `lucide-react`, `motion`, and self-hosted SIL OFL typefaces (`Instrument Sans`, `Instrument Serif`, `JetBrains Mono`).
- **Conceptual Inspiration**: Inspired by post-quantum inheritance and time-lock vault patterns explored across Ethereum PQC research (including EthVaultPQ), re-architected from scratch in original code around QoreChain's native Cosmos + EVM precompile architecture (`0x...0a01`, `0x...0a02`, and `MsgOpenEVMWindow`).
- **License**: Released under the [MIT License](LICENSE).
