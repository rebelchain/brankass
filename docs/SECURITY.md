# Security Engineering Checklist

This document summarizes the concrete smart contract and client-side cryptographic safeguards implemented in **Brankass**.

---

## 1. Smart Contract Safeguards (`contracts/BrankassVault.sol`)

| Check | Status | Implementation Detail |
| --- | --- | --- |
| **Reentrancy protection** | Enforced | Custom `nonReentrant` guard (`_locked = 1 / 2`) applied to `createVault`, `heartbeat`, `claim`, `ownerCancel`, and `quantumEmergencyVeto`. |
| **Checks-Effects-Interactions (CEI)** | Enforced | In `claim`, `ownerCancel`, and `quantumEmergencyVeto`, `v.status` is transitioned to its terminal enum state and `v.amount` is set to `0` *before* calling `_safeTransfer`. |
| **Typed precompile empty-return guard** | Enforced | Calls to `0x...0a01` and `0x...0a02` go through typed Solidity interface `IQorePQC`. If either precompile is inactive on a network and returns empty bytes, Solidity's ABI decoder automatically reverts rather than returning silent zero/false values. |
| **Zero `msg.value` to precompiles** | Enforced | Both `pqcKeyStatus` and `pqcVerify` are `view` (`STATICCALL`) functions and never receive value. |
| **Proof of Possession (PoP) support** | Enforced | Reads the full v3.2.4 4-tuple from `0x...0a02`, records `ownerPossessionProven` on-chain, and enforces `require(possessionProven)` whenever `strictPoP == true`. |
| **Pay-to-Pubkey-Hash storage hygiene** | Enforced | Stores only `bytes32 vetoPubkeyHash = keccak256(pubkey)` (32 bytes) instead of the 2,592-byte ML-DSA-87 public key. |
| **Verify-and-discard calldata hygiene** | Enforced | The 4,627-byte ML-DSA-87 signature and 2,592-byte public key in `quantumEmergencyVeto` are accepted strictly as `calldata`, verified via `0x...0a01`, and never written to storage. |
| **Explicit byte length validation** | Enforced | Reverts early if `pubkey.length != 2592` or `signature.length != 4627` before incurring precompile verification gas. |
| **Domain-separated anti-replay payload** | Enforced | `_buildVetoMessage` packs `"BRANKASS-VETO-V1|"`, `block.chainid`, `address(this)`, `vaultId`, `recoveryAddress`, and `v.vetoNonce` (incremented on execution). |
| **No admin or upgrade backdoors** | Enforced | No `onlyOwner` global admin, no proxy/upgrade hook, no pause switch, and no fee sweep function. |

---

## 2. Client Cryptography & Wallet Safeguards (`lib/qorechain/`)

| Check | Status | Implementation Detail |
| --- | --- | --- |
| **Real FIPS-204 ML-DSA-87** | Enforced | Uses `@qorechain/pqc` (`mldsa87.keygen`, `mldsa87.sign`, `mldsa87.verify`) in both Sandbox and Live Diana modes—never mocked hashes. |
| **Private key isolation** | Enforced | Generated ML-DSA-87 veto secret keys remain strictly in browser memory unless explicitly exported by the user via Download Keyfile. Never sent over RPC, REST, or stored in `localStorage` for Live vaults. |
| **SHAKE-256 note privacy** | Enforced | Optional vault recovery notes are hashed locally with `shake256` into a 32-byte `noteHash`; plaintext notes are never submitted on-chain. |
| **EIP-6963 QoreX isolation** | Enforced | Uses EIP-6963 provider discovery to target QoreX cleanly even when MetaMask or other wallets are installed in the same browser. |
| **Actionable QoreChain error decoding** | Enforced | Decodes `pqc` module error codes (`26` expired/missing window, `27` tx limit reached, `28` value limit exceeded) into clear remediation instructions. |
| **Secret hygiene in repo** | Enforced | `.env` is gitignored; `.env.example` holds placeholder values only; zero secrets are committed or exposed in `NEXT_PUBLIC_*` variables. |
