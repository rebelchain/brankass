# Brankass

![Brankass](docs/cover.jpg)

[![License: MIT](https://img.shields.io/badge/License-MIT-151615.svg)](LICENSE)
[![Network: QoreChain Diana Testnet](https://img.shields.io/badge/QoreChain-Diana%20Testnet%20(9800)-FA7F62.svg)](https://explore.qore.network)
[![Track: Quantum Pass](https://img.shields.io/badge/Build%20Before%20Q--Day-Quantum%20Pass-2C3426.svg)](https://build.qorechain.io)

> **Quantum-safe time-lock, inheritance, and on-chain ML-DSA-87 emergency veto vaults built natively on QoreChain.**

Brankass is a zero-backend, pure on-chain vault dApp engineered for **Build Before Q-Day: The QoreChain Developer Fest** (*Quantum Pass* track). It locks native `QOR` in either a fixed **Time-Lock** or a **Dead Man's Switch** inheritance vault, verifies at creation time that the owner holds a registered post-quantum key on QoreChain (`0x...0a02`), and allows any account or relayer to execute a **Quantum Emergency Veto** backed by a real 4,627-byte FIPS-204 **ML-DSA-87** signature verified directly on-chain (`0x...0a01`) if the owner's classical ECDSA key is ever compromised.

---

## Table of Contents

- [The Problem](#the-problem)
- [How It Works](#how-it-works)
- [Trust Model](#trust-model)
- [Built on QoreChain](#built-on-qorechain)
- [Deployments & Evidence](#deployments--evidence)
- [Quick Start](#quick-start)
- [Repository Layout](#repository-layout)
- [Quantum Pass Checklist](#quantum-pass-checklist)
- [Credits & License](#credits--license)

---

## The Problem

Long-horizon crypto custody faces two simultaneous failure modes:

1. **Key loss or owner incapacitation.** Self-custodied funds in standard EOAs have no native recovery or inheritance path. If the owner disappears, assets are permanently lost.
2. **Q-Day classical key compromise.** Standard time-lock and inheritance contracts rely solely on classical `secp256k1` signatures. If a fault-tolerant quantum computer recovers an owner's ECDSA private key before a vault matures, the attacker can impersonate the owner, cancel the vault, or hijack funds—and the legitimate owner has no post-quantum override mechanism on standard EVM chains.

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
| **Hybrid EVM Authorisation Window** | `/qorechain.pqc.v1.MsgOpenEVMWindow` | Signed natively in QoreX (`secp256k1` + `ML-DSA-87`) via a 1-click button in the Quantum Readiness panel to open bounded EVM execution windows. |
| **Official QoreChain SDKs** | `@qorechain/evm`, `@qorechain/pqc`, `@qorechain/wallet-adapter` | Deployment & typed RPC (`@qorechain/evm`), browser FIPS-204 ML-DSA-87 keygen/signing/SHAKE-256 (`@qorechain/pqc`), EIP-6963 QoreX connection & hybrid broadcast (`@qorechain/wallet-adapter`). |
| **Network Target** | `qorechain-diana` (EVM Chain ID `9800`) | Active Diana Testnet (`v3.2.9`) where both `0x...0a01` and `0x...0a02` precompiles are live. |

---

## Deployments & Evidence

All on-chain deployment addresses, hybrid-signed `MsgOpenEVMWindow` hashes, and end-to-end vault transaction proofs on `qorechain-diana` (`9800`) are recorded in **[PROOF.md](PROOF.md)**.

For reviewers evaluating the UI before connecting QoreX, Brankass also ships with an **Interactive Sandbox** mode inside `/app` that runs **real browser-side FIPS-204 ML-DSA-87 key generation, signing, and verification** (`@qorechain/pqc`) against pre-seeded vaults—clearly separated from **Live Diana Testnet (`9800`)** mode.

---

## Quick Start

### Prerequisites

- Node.js `>= 20`
- [QoreX Wallet](https://docs.qorechain.io) browser extension with an **EVM (`eth_secp256k1`, Coin Type 60)** account created and funded with Diana Testnet `QOR` from the testnet faucet.
- A registered ML-DSA-87 PQC key on that Coin-60 account (register once in QoreX).

### 1. Install & Compile Contract

```bash
npm install
npm run compile
```

`npm run compile` compiles `contracts/BrankassVault.sol` (Solidity `0.8.24`, EVM version `paris`) and outputs the typed artifact at `contracts/BrankassVault.artifact.ts`.

### 2. Configure Environment & Deploy to Diana Testnet (`9800`)

Copy `.env.example` to `.env` and fill in your Coin-60 testnet private key:

```bash
cp .env.example .env
```

Before running `npm run deploy`, ensure your Coin-60 account has an active **EVM Authorisation Window** (open it via QoreX or from the Brankass `/app` Quantum Readiness panel with one click).

```bash
npm run deploy
```

Copy the printed contract address into `NEXT_PUBLIC_BRANKASS_CONTRACT_ADDRESS` in `.env` (or paste it directly into the `/app` Live Diana workspace).

### 3. Run the Web Application

```bash
npm run dev
```

Open `http://localhost:3000`:
- `/` — Editorial landing page introducing Brankass and QoreChain's quantum vault primitives.
- `/app` — Interactive Brankass Vault workspace supporting both **Interactive Sandbox** and **Live Diana Testnet (`9800`)**.

---

## Repository Layout

| Path | Purpose |
| --- | --- |
| `contracts/BrankassVault.sol` | Core Time-Lock, Dead Man's Switch & ML-DSA-87 Emergency Veto contract |
| `contracts/interfaces/IQorePQC.sol` | Typed Solidity interface for QoreChain precompiles `0x...0a01` & `0x...0a02` |
| `contracts/BrankassVault.artifact.ts` | Generated ABI + bytecode artifact (from `npm run compile`) |
| `scripts/compile.ts` | `solc` compiler script producing the typed contract artifact |
| `scripts/deploy.ts` | Diana Testnet (`9800`) deployment & precompile smoke-test script via `@qorechain/evm` |
| `lib/qorechain/` | Chain config, EIP-6963 QoreX adapter, hybrid EVM window broadcaster, and `@qorechain/pqc` crypto helpers |
| `lib/sandbox.ts` | Client-side Interactive Sandbox engine with real FIPS-204 ML-DSA-87 verification |
| `app/` & `components/` | Next.js App Router landing page (`/`) and dual-mode vault workspace (`/app`) |
| `PROOF.md` | On-chain deployment ledger & verifiable transaction evidence on `qorechain-diana` |
| `THREAT_MODEL.md` | Quantum & classical adversarial analysis and security boundaries |
| `LIMITS.md` | Known constraints, testnet scope, and custody assumptions |
| `docs/ARCHITECTURE.md` | End-to-end dual-lane Cosmos/EVM architecture and data flow |
| `docs/SECURITY.md` | Smart contract & browser cryptography security checklist |
| `docs/DESIGN.md` | Coastal Cliffs editorial design system specification |
| `docs/PROGRESS.md` | Build, deployment, and Build Before Q-Day submission checklist |

---

## Quantum Pass Checklist

| Requirement | Status | Reference |
| --- | --- | --- |
| Built from `create-qorechain-dapp` (`evm-solidity`) lineage | Done | `package.json`, `scripts/deploy.ts`, Credits below |
| Connects QoreX Wallet (EIP-6963 + native hybrid broadcaster) | Done | `lib/qorechain/network.ts` |
| Deployed on QoreChain Diana Testnet (`9800`) | Ready for local deploy | Run `npm run deploy` & record in `PROOF.md` |
| Completes hybrid-signed transaction (`MsgOpenEVMWindow`) | Implemented (1-click in UI) | `components/workspace/QuantumReadinessPanel.tsx` |
| Public MIT-licensed repo with documentation & cover image | Done | `LICENSE`, `docs/cover.jpg`, `README.md` |

---

## Credits & License

- **Project Scaffolding & Lineage**: Bootstrapped from the official **`create-qorechain-dapp`** (`evm-solidity` template using `@qorechain/evm` + `viem`) and extended with `@qorechain/pqc`, `@qorechain/wallet-adapter`, and custom Solidity vault logic.
- **Conceptual Inspiration**: Inspired by post-quantum inheritance and time-lock vault patterns explored across Ethereum PQC research (including EthVaultPQ), re-architected from scratch in original code around QoreChain's native Cosmos + EVM precompile architecture (`0x...0a01`, `0x...0a02`, and `MsgOpenEVMWindow`).
- **License**: Released under the [MIT License](LICENSE).
