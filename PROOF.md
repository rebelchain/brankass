# Proof

Every claim in this file names a live QoreChain `qorechain-diana` (`9800`) transaction, contract address, or file in this repository. All 14 live checks can be re-run in ~12 seconds with `bash scripts/verify.sh` against `https://api-testnet.qore.host`, `https://evm-testnet.qore.host`, and `https://brankass.vercel.app`.

## Numbers

| Metric | Value | Source |
|---|---|---|
| Network | `qorechain-diana` (`v3.2.10`), EVM Chain ID `9800` (`0x2648`) | `bash scripts/verify.sh` (check 01) |
| Deployed `BrankassVault` runtime bytecode | `7,862` bytes (compiled creation bytecode `7,898` bytes, `23` ABI entries) | `eth_getCode` at `0x9ee6a0a4...b7b2`; `contracts/BrankassVault.artifact.ts` |
| Live on-chain transactions verified | `9` (3 Cosmos native/hybrid + 6 EVM) | Tables below |
| Live vaults executed end-to-end | `2` (Vault #1 `VETOED`, Vault #2 `CLAIMED`) | `getVault(1)`, `getVault(2)` on `qorechain-diana` |
| Zero-install live checks | `14/14` passing | `bash scripts/verify.sh` |
| Automated unit & edge-case tests | `11/11` passing | `npm test` (`tests/brankass.test.ts`) |

## Deployment

| Item | Value |
|---|---|
| Deployer EVM address (Coin 60) | [`0xea13780493635a33734d93fc1bd8e5ec7177dfa5`](https://explore.qore.network/address/0xea13780493635a33734d93fc1bd8e5ec7177dfa5) |
| Deployer Cosmos address | [`qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm`](https://explore.qore.network/address/qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm) |
| `BrankassVault` contract | [`0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2`](https://explore.qore.network/address/0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2) |
| Deployment EVM tx | [`0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6`](https://explore.qore.network/tx/0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6) |
| Deployment Cosmos tx (`MsgEthereumTx`) | [`FA8F4AE9E91A938476F71C0E62C0C2F4A22C2F6295BAD4964E0DE6AF8D142715`](https://explore.qore.network/tx/FA8F4AE9E91A938476F71C0E62C0C2F4A22C2F6295BAD4964E0DE6AF8D142715) |
| Deployment block & gas | Block `11087939`, `1,773,217` gas |
| Compiler | `solc 0.8.39` (`pragma solidity ^0.8.24`, optimizer `200`, `evmVersion: "paris"`) |
| Live frontend | `https://brankass.vercel.app` (`/app` workspace) |

## On-chain transactions

| Step | Claim | Lane / precompile | Tx | Height | Gas / result |
|---|---|---|---|---|---|
| 0 | Register ML-DSA-87 key (`MsgRegisterPQCKeyV2`, `dilithium5`, `possession_proven: true`) | Cosmos native | [`5111FC20...DB7495`](https://explore.qore.network/tx/5111FC2042AC672717DD0A352FE115E7CBA2392744F9E3733D1C76BDE2DB7495) | `11034855` | `code 0` |
| 1 | Open EVM Authorisation Window (`MsgOpenEVMWindow`, `PQCHybridSignature`) | Cosmos hybrid (`pqc_hybrid_verify: verified`) | [`87C43CA7...E0BCE36`](https://explore.qore.network/tx/87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36) | `11087795` | `code 0` |
| 2 | Deploy `BrankassVault.sol` (`7,862 B` runtime bytecode) | EVM (`MsgEthereumTx`) | [`0xebd630...f26dd6`](https://explore.qore.network/tx/0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6) | `11087939` | `1,773,217` gas |
| 3 | App Hybrid Check-In (`MsgSend`, memo `Brankass: ML-DSA-87 hybrid check-in`) | Cosmos hybrid (`qorexSignAndBroadcast`) | [`55070CA9...7B45F0`](https://explore.qore.network/tx/55070CA9B15C174CA88B976D1FB9561950F96960045728877152FBA6FE7B45F0) | `11092234` | `code 0` |
| 4 | Create Vault #1 (`DEADMAN`, `0.05 QOR`, `strictPoP: true`) | EVM + `0x...0a02` (`pqcKeyStatus`) | [`0xba48b4...f88fd2`](https://explore.qore.network/tx/0xba48b4572d5f4c0ccc89e717b7b34c46a3edb30c39e72c81f48b42f53bf88fd2) | `11092922` | `353,690` gas (`VaultCreated` #1) |
| 5 | Owner check-in (`heartbeat` on Vault #1) | EVM (`BrankassVault.heartbeat`) | [`0xc7d161...e9e2e`](https://explore.qore.network/tx/0xc7d161ed9e38e49737c5f2d79df47eb3e9367a84f25ecf89b69f6bdbfec89e2e) | `11092937` | `38,374` gas (`HeartbeatRecorded`) |
| 6 | Quantum Emergency Veto on Vault #1 (`4,627 B` ML-DSA-87 sig) | EVM + `0x...0a01` (`pqcVerify`) | [`0xf8b97f...94bf8e`](https://explore.qore.network/tx/0xf8b97f726f1085b1816ceb369efcdb860ab775fb7bb0ce64faa9ab04b794bf8e) | `11093002` | `302,768` gas (`VETOED`) |
| 7 | Create Vault #2 (`TIMELOCK`, `0.10 QOR`, `60 s` lock) | EVM + `0x...0a02` (`pqcKeyStatus`) | [`0x57d574...db5b26`](https://explore.qore.network/tx/0x57d5744a274d019cc518366f0d7ad5c04cb7021116384c226156674eb4db5b26) | `11094834` | `VaultCreated` #2 |
| 8 | Beneficiary maturity claim (`claim` on Vault #2) | EVM (`BrankassVault.claim`) | [`0xcaf40c...73e37`](https://explore.qore.network/tx/0xcaf40cf541a536f2525f206ea5681034b6c05e15a7ee01179b18868be9f73e37) | `11094880` | `44,960` gas (`CLAIMED`) |

<details>
<summary>Full transaction hashes</summary>

- Step 0 (`MsgRegisterPQCKeyV2`): `5111FC2042AC672717DD0A352FE115E7CBA2392744F9E3733D1C76BDE2DB7495`
- Step 1 (`MsgOpenEVMWindow`): `87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36`
- Step 2 (`BrankassVault` deploy EVM): `0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6`
- Step 2 (`BrankassVault` deploy Cosmos): `FA8F4AE9E91A938476F71C0E62C0C2F4A22C2F6295BAD4964E0DE6AF8D142715`
- Step 3 (`MsgSend` hybrid check-in): `55070CA9B15C174CA88B976D1FB9561950F96960045728877152FBA6FE7B45F0`
- Step 4 (Vault #1 `createVault`): `0xba48b4572d5f4c0ccc89e717b7b34c46a3edb30c39e72c81f48b42f53bf88fd2`
- Step 5 (Vault #1 `heartbeat`): `0xc7d161ed9e38e49737c5f2d79df47eb3e9367a84f25ecf89b69f6bdbfec89e2e`
- Step 6 (Vault #1 `quantumEmergencyVeto`): `0xf8b97f726f1085b1816ceb369efcdb860ab775fb7bb0ce64faa9ab04b794bf8e`
- Step 7 (Vault #2 `createVault`): `0x57d5744a274d019cc518366f0d7ad5c04cb7021116384c226156674eb4db5b26`
- Step 8 (Vault #2 `claim` EVM): `0xcaf40cf541a536f2525f206ea5681034b6c05e15a7ee01179b18868be9f73e37`
- Step 8 (Vault #2 `claim` Cosmos): `34FF61B865F0936B68A07294B9239ED1A871C4E64CA93124F90DC53E557DB64C`

</details>

## Not shown yet

- **Live `ownerCancel()` tx:** `ownerCancel()` is implemented in `contracts/BrankassVault.sol` and covered in sandbox flows, but was not separately broadcast on `qorechain-diana` because Vault #1 exercised `heartbeat()` + `quantumEmergencyVeto()` and Vault #2 exercised maturity `claim()`.
- **Separate funded relayer wallet on Diana:** `quantumEmergencyVeto()` accepts any `msg.sender` and `/app` supports public `1..vaultCount` lookup for third-party relayers, while the live Vault #1 rescue (`0xf8b97f...94bf8e`) was submitted from the deployer account.
- **Mainnet (`qorechain-vladi`) deployment:** QoreChain's `0x...0a01` and `0x...0a02` EVM precompiles are active on `qorechain-diana` testnet only and not yet enabled on mainnet.

## Check it yourself

### 1. Re-verify all 14 live claims (zero install, Python 3 stdlib only)

```bash
bash scripts/verify.sh
```

### 2. Targeted chain checks

```bash
# Verify hybrid signature event (pqc_hybrid_verify)
bash scripts/verify-hybrid-tx.sh 87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36

# Inspect owner PQC key registration and EVM window on Cosmos REST
bash scripts/check-account.sh qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm

# Read-only precompile check (0x...0a01 and 0x...0a02)
npm run test:live
```

### 3. Local compile, tests, hygiene, and build

```bash
npm install
npm run compile
npm test
npm run typecheck
npm run check:hygiene
npm run build
```
