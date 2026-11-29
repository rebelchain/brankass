# Verification & On-Chain Proof Ledger (`qorechain-diana`)

This document records the verifiable on-chain state, deployed bytecode, and end-to-end transaction evidence for **Brankass** on **QoreChain Diana Testnet** (`qorechain-diana`, EVM Chain ID `9800`).

> **How to populate this ledger after local deployment:**
> Run `npm run compile && npm run deploy` with your funded Coin-60 (`eth_secp256k1`) QoreX testnet account, execute the 5 core flows in `/app` (`Live Diana` mode), and replace the `[PENDING_DEPLOY]` placeholders below with your live hashes before submitting to `https://build.qorechain.io`.

---

## 1. Network & Environment Snapshot

| Parameter | Verified Value |
| --- | --- |
| Cosmos Chain ID | `qorechain-diana` |
| EVM Chain ID | `9800` (`0x2648`) |
| EVM JSON-RPC | `https://evm-testnet.qore.host` |
| Cosmos REST (LCD) | `https://api-testnet.qore.host` |
| Block Explorer | `https://explore.qore.network` (Testnet toggle) |
| Active Precompile `0x...0a01` | `pqcVerify(bytes,bytes,bytes) -> (bool)` (ML-DSA-87, ~85–90k gas) |
| Active Precompile `0x...0a02` | `pqcKeyStatus(address) -> (bool,uint8,bytes,bool)` (v3.2.4 4-tuple, 2,500 gas) |
| Compiler | `solc 0.8.39` (`pragma solidity ^0.8.24`, optimizer `200`, `evmVersion: "paris"`) |
| Compiled Bytecode Size | `7,898 bytes` (`23` ABI entries in `contracts/BrankassVault.artifact.ts`) |

---

## 2. Deployment Record

| Item | Value / Hash | Explorer Link |
| --- | --- | --- |
| Deployer Coin-60 Address (`0x`) | `[PENDING_DEPLOY]` | `https://explore.qore.network/address/[PENDING_DEPLOY]` |
| Deployer Bech32 Address (`qore1...`) | `[PENDING_DEPLOY]` | — |
| `BrankassVault` Contract Address | `[PENDING_DEPLOY]` | `https://explore.qore.network/address/[PENDING_DEPLOY]` |
| Deployment Transaction Hash | `[PENDING_DEPLOY]` | `https://explore.qore.network/tx/[PENDING_DEPLOY]` |
| Deployment Block Height | `[PENDING_DEPLOY]` | — |

---

## 3. Core Testnet Execution Proofs

Every major capability of Brankass maps to an independently verifiable transaction on `qorechain-diana`:

| Step | Action | Lane / Precompile Used | Transaction Hash | Status |
| --- | --- | --- | --- | --- |
| 1 | Open EVM Authorisation Window (`MsgOpenEVMWindow`) | Cosmos Native Hybrid (`secp256k1` + `ML-DSA-87`) | `[PENDING_DEPLOY]` | Pending |
| 2 | Create Vault (`createVault` — Dead Man's Switch + Veto Hash) | EVM + Precompile `0x...0a02` (`pqcKeyStatus`) | `[PENDING_DEPLOY]` | Pending |
| 3 | Owner Check-In (`heartbeat`) | EVM (`BrankassVault.heartbeat`) | `[PENDING_DEPLOY]` | Pending |
| 4 | Quantum Emergency Veto (`quantumEmergencyVeto`) | EVM + Precompile `0x...0a01` (`pqcVerify`, 4,627-byte ML-DSA-87 sig) | `[PENDING_DEPLOY]` | Pending |
| 5 | Beneficiary Maturity Claim (`claim`) | EVM (`BrankassVault.claim`) | `[PENDING_DEPLOY]` | Pending |

---

## 4. Independent Verification Commands

Any reviewer can independently verify the deployment and precompile behavior against `https://evm-testnet.qore.host` and `https://api-testnet.qore.host`:

### A. Verify Contract Bytecode & Vault Count

```bash
# Replace CONTRACT with the deployed BrankassVault address
curl -s -X POST https://evm-testnet.qore.host \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"eth_getCode","params":["0xCONTRACT","latest"]}'
```

### B. Verify Owner PQC Key Registration on Cosmos REST

```bash
# Replace qore1... with the owner's Coin-60 bech32 address
curl -s https://api-testnet.qore.host/qorechain/pqc/v1/keys/qore1...
```

### C. Verify Active Hybrid EVM Authorisation Window

```bash
curl -s https://api-testnet.qore.host/qorechain/pqc/v1/evm_window/qore1...
```

### D. Verify Local Compilation Reproducibility

```bash
npm install
npm run compile
npm run typecheck
```

Expected compiler output:
- `ABI items: 23`
- `Bytecode bytes: 7898`
- Exit code `0` with zero TypeScript errors.
