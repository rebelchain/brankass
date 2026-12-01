# Verification & On-Chain Proof Ledger (`qorechain-diana`)

This document records the verifiable on-chain state, deployed bytecode, and transaction evidence for **Brankass** on **QoreChain Diana Testnet** (`qorechain-diana`, EVM Chain ID `9800`). Every item marked **VERIFIED** below has been independently queried against `https://api-testnet.qore.host` and `https://evm-testnet.qore.host`.

---

## 1. Network & Environment Snapshot

| Parameter | Verified Value |
| --- | --- |
| Cosmos Chain ID | `qorechain-diana` |
| EVM Chain ID | `9800` (`0x2648`) |
| EVM JSON-RPC | `https://evm-testnet.qore.host` |
| Cosmos REST (LCD) | `https://api-testnet.qore.host` |
| Block Explorer | `https://explore.qore.network` (Testnet toggle) |
| Active Precompile `0x...0a01` | `pqcVerify(bytes,bytes,bytes) -> (bool)` — **VERIFIED** live (`25,000 + 8/byte` ≈ `84k` precompile gas; `302,768` total EVM tx gas on Vault #1 rescue) |
| Active Precompile `0x...0a02` | `pqcKeyStatus(address) -> (bool,uint8,bytes,bool)` — **VERIFIED** live (`[true, 1, true]` via deployed contract) |
| Compiler | `solc 0.8.39` (`pragma solidity ^0.8.24`, optimizer `200`, `evmVersion: "paris"`) |
| Compiled Creation Bytecode | `7,898 bytes` (`23` ABI entries in `contracts/BrankassVault.artifact.ts`) |
| Deployed Runtime Bytecode | `7,862 bytes` on `qorechain-diana` |

---

## 2. Deployment Record (VERIFIED — 2026-12-01 UTC)

| Item | Value / Hash | Explorer Link |
| --- | --- | --- |
| Deployer Coin-60 Address (`0x`) | `0xea13780493635a33734d93fc1bd8e5ec7177dfa5` | https://explore.qore.network/address/0xea13780493635a33734d93fc1bd8e5ec7177dfa5 |
| Deployer Bech32 Address (`qor1...`) | `qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm` | https://explore.qore.network/address/qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm |
| `BrankassVault` Contract Address | `0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2` | https://explore.qore.network/address/0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2 |
| Deployment EVM Tx Hash | `0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6` | https://explore.qore.network/tx/0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6 |
| Deployment Cosmos Tx Hash (`MsgEthereumTx`) | `FA8F4AE9E91A938476F71C0E62C0C2F4A22C2F6295BAD4964E0DE6AF8D142715` | https://explore.qore.network/tx/FA8F4AE9E91A938476F71C0E62C0C2F4A22C2F6295BAD4964E0DE6AF8D142715 |
| Deployment Block Height | `11087939` (`gasUsed: 1,773,217`) | — |

---

## 3. Core Testnet Execution Proofs

| Step | Action | Lane / Precompile Used | Transaction Hash | Status |
| --- | --- | --- | --- | --- |
| 0 | Register ML-DSA-87 Key (`MsgRegisterPQCKeyV2`) | Cosmos Native (`algorithm_id: dilithium5`, `possession_proven: true`) | `5111FC2042AC672717DD0A352FE115E7CBA2392744F9E3733D1C76BDE2DB7495` | **VERIFIED** (height `11034855`) |
| 1 | Open EVM Authorisation Window (`MsgOpenEVMWindow`) | Cosmos Native **Hybrid** (`PQCHybridSignature`, `pqc_hybrid_verify: verified`) | `87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36` | **VERIFIED** (height `11087795`) |
| 2 | Deploy `BrankassVault.sol` | EVM (`MsgEthereumTx` inside active EVM window) | `0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6` | **VERIFIED** (height `11087939`) |
| 3 | App Hybrid Check-In (`MsgSend` via Brankass UI on Vercel) | Cosmos Native **Hybrid** (`qorexSignAndBroadcast`, memo: `Brankass: ML-DSA-87 hybrid check-in`) | `55070CA9B15C174CA88B976D1FB9561950F96960045728877152FBA6FE7B45F0` | **VERIFIED** (height `11092234`) |
| 4 | Create Vault (`createVault` — Dead Man's Switch + Veto Hash, `0.05 QOR`) | EVM + Precompile `0x...0a02` (`pqcKeyStatus`, `ownerPossessionProven: true`) | `0xba48b4572d5f4c0ccc89e717b7b34c46a3edb30c39e72c81f48b42f53bf88fd2` | **VERIFIED** (height `11092922`, `VaultCreated` #1) |
| 5 | Owner Check-In (`heartbeat` on Vault #1) | EVM (`BrankassVault.heartbeat`, `gasUsed: 38,374`) | `0xc7d161ed9e38e49737c5f2d79df47eb3e9367a84f25ecf89b69f6bdbfec89e2e` | **VERIFIED** (height `11092937`, `HeartbeatRecorded`) |
| 6 | Quantum Emergency Veto (`quantumEmergencyVeto` on Vault #1) | EVM + Precompile `0x...0a01` (`pqcVerify`, 4,627-byte ML-DSA-87 sig, `gasUsed: 302,768`) | `0xf8b97f726f1085b1816ceb369efcdb860ab775fb7bb0ce64faa9ab04b794bf8e` | **VERIFIED** (height `11093002`, `QuantumEmergencyVetoExecuted`) |
| 7 | Create Vault #2 (`createVault` — `0.10 QOR`, 60s lock) | EVM + Precompile `0x...0a02` (`pqcKeyStatus`, `ownerPossessionProven: true`) | `0x57d5744a274d019cc518366f0d7ad5c04cb7021116384c226156674eb4db5b26` | **VERIFIED** (height `11094834`, `VaultCreated` #2) |
| 8 | Beneficiary Maturity Claim (`claim` on Vault #2) | EVM (`BrankassVault.claim`, `gasUsed: 44,960`, Cosmos tx `34FF61B865F0936B68A07294B9239ED1A871C4E64CA93124F90DC53E557DB64C`) | `0xcaf40cf541a536f2525f206ea5681034b6c05e15a7ee01179b18868be9f73e37` | **VERIFIED** (height `11094880`, `VaultClaimed` `0.10 QOR`) |

---

## 4. Independent Verification Commands

Any reviewer can independently verify the deployment, hybrid signature event, and precompile behavior against `https://evm-testnet.qore.host` and `https://api-testnet.qore.host`:

### A. Verify Hybrid Signature Event (`pqc_hybrid_verify`)

```bash
bash scripts/verify-hybrid-tx.sh 87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36
```

Expected output includes:
- `ext     ['/qorechain.pqc.v1.PQCHybridSignature']`
- `event   pqc_hybrid_verify {'address': 'qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm', 'algorithm_id': 'dilithium5', 'status': 'verified'}`

### B. Verify Deployed Contract Bytecode & `0x...0a02` / `0x...0a01` Precompiles

```bash
curl -s -X POST https://evm-testnet.qore.host \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"eth_getCode","params":["0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2","latest"]}'
```

```bash
npx tsx scripts/verify-precompiles.ts qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm
```

### C. Verify Owner PQC Key Registration & EVM Window on Cosmos REST

```bash
bash scripts/check-account.sh qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm
```

### D. Verify Local Compilation Reproducibility

```bash
npm install
npm run compile
npm run typecheck
npm run lint
npm run build
```
