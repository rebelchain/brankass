# Limits

This file states the cryptographic parameters, measured contract limits, and operational boundaries of Brankass on `qorechain-diana` (EVM Chain ID `9800`). Every number names its source: a file in this repository, a pinned dependency, or a live testnet measurement recorded in [PROOF.md](PROOF.md). What can go wrong against these limits is in [THREAT_MODEL.md](THREAT_MODEL.md).

## Cryptographic parameters

| Use | Scheme | Size / level | Source |
|---|---|---|---|
| Emergency veto signature | ML-DSA-87 (FIPS 204 / Dilithium-5) | 2,592 B pubkey, 4,627 B sig, NIST category 5 | `contracts/BrankassVault.sol` (`ML_DSA_87_PUBKEY_LEN`, `ML_DSA_87_SIG_LEN`); `lib/qorechain/pqc.ts` (`@qorechain/pqc`) |
| On-chain veto key commitment | `keccak256(pubkey)` (pay-to-pubkey-hash) | 32 B stored per vault; 4,627 B sig verified and discarded | `contracts/BrankassVault.sol` (`Vault.vetoPubkeyHash`, `quantumEmergencyVeto`) |
| Veto payload domain separation | `abi.encodePacked("BRANKASS-VETO-V1\|", chainid, contract, vaultId, recoveryAddress, nonce)` | 145 B packed payload | `contracts/BrankassVault.sol` (`_buildVetoMessage`); `lib/qorechain/pqc.ts` (`buildVetoMessageHex`) |
| Recovery note digest | SHAKE-256 (32-byte output) | 32 B stored on-chain; plaintext stays off-chain | `lib/qorechain/pqc.ts` (`hashRecoveryNote`); `contracts/BrankassVault.sol` (`Vault.noteHash`) |
| L1 EVM window & hybrid check-in | Hybrid `secp256k1` + registered ML-DSA-87 key | ML-DSA-87 is NIST category 5 (FIPS 204) | `lib/qorechain/network.ts` (`sendHybridCheckInViaQorex`); registration & hybrid txs in `PROOF.md` |
| QoreChain consensus | Ed25519 validator keys | Classical only; Shor's algorithm breaks it | QoreChain network design (`qorechain-diana`) |

## Contract and measured gas limits

All gas figures below were measured on `qorechain-diana` (`v3.2.10`, EVM Chain ID `9800`) against contract `0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2` and can be re-checked with `bash scripts/verify.sh`.

| Limit | Value | Source |
|---|---|---|
| Contract runtime bytecode | 7,862 bytes (immutable; no admin, pause, or proxy) | `contracts/BrankassVault.sol`; `PROOF.md` (block `11087939`) |
| Solidity compiler & EVM target | `solc 0.8.39`, `pragma solidity ^0.8.24`, EVM version `paris` | `scripts/compile.mjs`; `contracts/BrankassVault.artifact.ts` |
| Lock / heartbeat duration bounds | `60 s` minimum, `3,650 days` (10 years) maximum | `contracts/BrankassVault.sol` (`MIN_DURATION`, `MAX_DURATION`) |
| Supported asset | Native `QOR` (`msg.value`) only; no ERC-20 or ERC-721 | `contracts/BrankassVault.sol` (`createVault`) |
| Partial withdrawals / top-ups | Not supported; each vault settles atomically to `CLAIMED`, `CANCELLED`, or `VETOED` | `contracts/BrankassVault.sol` (`VaultStatus`) |
| Measured `createVault` gas (`0x...0a02` gate) | `353,690` gas (Vault #1) | `PROOF.md` (`0xba48b4...88fd2`, block `11092922`) |
| Measured `heartbeat` gas | `38,374` gas (Vault #1) | `PROOF.md` (`0xc7d161...e9e2e`, block `11092937`) |
| Measured `quantumEmergencyVeto` gas (`0x...0a01` verify) | `302,768` gas (Vault #1, 4,627 B ML-DSA-87 sig) | `PROOF.md` (`0xf8b97f...94bf8e`, block `11093002`) |
| Measured `claim` gas | `44,960` gas (Vault #2) | `PROOF.md` (`0xcaf40c...73e37`, block `11094880`) |

## Network, wallet, and custody boundaries

### Network availability (`qorechain-diana` vs `qorechain-vladi`)

- **Diana Testnet (`qorechain-diana`, Chain ID `9800`)**: Both required EVM precompiles, `0x...0a01` (`pqcVerify`) and `0x...0a02` (`pqcKeyStatus`, v3.2.4 4-tuple), are active and verified live via `npm run test:live` and `bash scripts/verify.sh`.
- **Vladi Mainnet (`qorechain-vladi`, Chain ID `9801`)**: Per QoreChain documentation, EVM PQC precompiles (`0x...0a01` and `0x...0a02`) are active on Diana Testnet only and are not yet enabled on mainnet. Deploying `BrankassVault` on a chain where `0x...0a02` is inactive reverts safely on `createVault` because `IQorePQC` uses typed ABI decoding rather than raw low-level calls.

### QoreX account and EVM window limits

| Limit | Value | Source |
|---|---|---|
| Required QoreX account type | EVM (`eth_secp256k1`, BIP-44 Coin Type `60`); Coin Type `118` accounts cannot send EVM txs | QoreChain EVM / QoreX wallet rules; `lib/qorechain/network.ts` |
| dApp-originated `MsgOpenEVMWindow` | Refused by QoreX (`QOREX_REFUSED_TYPE_URLS`); user opens the EVM window directly inside the QoreX extension | Live QoreX test; `lib/qorechain/network.ts` (`sendHybridCheckInViaQorex`) |
| Protocol EVM window maximums | `17,280` blocks (~24 hours), `1,000` transactions, `maxValue` in `uqor` covering both `msg.value` and worst-case gas | QoreChain `x/pqc` module parameters |
| Block timestamp resolution | ~5 s block time on `qorechain-diana`; 60 s demo vaults have minor block-time variance | `contracts/BrankassVault.sol` (`block.timestamp`) |

### Custody, sandbox, and audit status

- **Browser veto keyfile custody**: Veto keypairs generated via `@qorechain/pqc` in `/app` live in browser memory and are written to disk only when the user clicks **Download Keyfile**. Brankass runs with zero backend and cannot recover a lost veto keyfile.
- **Interactive Sandbox vs. Live Diana**: Interactive Sandbox mode stores simulated vault state in browser `localStorage` and runs real FIPS-204 `mldsa87.verify` locally via `@qorechain/pqc`. It does not settle on-chain. Switch to **Live Diana (9800)** for real testnet settlement.
- **Audit status**: `BrankassVault.sol` has not undergone a third-party security audit. Use only with testnet `QOR` on `qorechain-diana`.
