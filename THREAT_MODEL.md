# Threat Model

This document defines the adversarial assumptions, post-quantum security guarantees, and explicit trust boundaries of **Brankass** on QoreChain (`qorechain-diana`, EVM Chain ID `9800`).

---

## 1. Assets Protected

1. **Native `QOR` principal** escrowed inside `BrankassVault.sol`.
2. **Release invariants**: funds must only leave a vault through one of three authorized terminal transitions — beneficiary `claim` after maturity, owner `ownerCancel` before maturity, or a valid ML-DSA-87 `quantumEmergencyVeto` rescue to a signed recovery address.
3. **Recovery note integrity**: optional recovery instructions hashed client-side with **SHAKE-256** (`noteHash`) so plaintext never touches public chain state.

---

## 2. Adversary Capabilities

We model four concrete adversaries:

| Adversary | Capabilities | Primary Attack Vector |
| --- | --- | --- |
| **A1 — Q-Day Classical Key Breaker** | Recovers the owner's classical `secp256k1` private key (e.g., via Shor's algorithm or classical key exfiltration), but does **not** possess the owner's ML-DSA-87 keys. | Attempts to submit EVM transactions (`ownerCancel`, `heartbeat`) as the owner to steal funds before maturity. |
| **A2 — Premature / Rogue Beneficiary** | Controls the designated beneficiary EOA. | Attempts to call `claim()` before `unlockTime` or before the owner misses a `heartbeatInterval`. |
| **A3 — Mempool / Cross-Chain Replay Attacker** | Observes a valid 4,627-byte ML-DSA-87 veto signature in the mempool or block history. | Attempts to front-run `quantumEmergencyVeto()` with a substituted `recoveryAddress`, or replay the signature against another vault, contract instance, or chain. |
| **A4 — Malicious Contract Caller (Reentrancy)** | Supplies a smart contract as `beneficiary`, `owner`, or `recoveryAddress` whose `receive()` hook re-enters `BrankassVault`. | Attempts to drain vault funds more than once during `_safeTransfer`. |

---

## 3. Mitigations & Protocol Guarantees

### Against A1 (Compromised Classical ECDSA Key)
- **Layer 1 — QoreChain Hybrid EVM Authorisation Window**: Even with a stolen `secp256k1` key, an attacker cannot execute arbitrary EVM transactions once the owner's bounded `MsgOpenEVMWindow` expires (or reaches its tx/value cap). Opening a new window requires a **hybrid signature (`secp256k1` + `ML-DSA-87`)** verified in QoreChain's Cosmos AnteHandler.
- **Layer 2 — On-Chain ML-DSA-87 Creation Gate (`0x...0a02`)**: `createVault()` queries QoreChain's `pqcKeyStatus` precompile and rejects accounts without a registered ML-DSA-87 (`algorithmId == 1`) key. Enabling `strictPoP` additionally requires `possessionProven == true` (v3.2.4+).
- **Layer 3 — Permissionless ML-DSA-87 Emergency Veto (`0x...0a01`)**: If the classical key is compromised while an EVM window is still open (or if the owner permanently loses access to their EOA), the owner signs an emergency rescue payload offline with their dedicated **ML-DSA-87** veto key (`@qorechain/pqc`). **Any account or relayer** can submit `quantumEmergencyVeto()`. Precompile `0x...0a01` verifies the 4,627-byte FIPS-204 signature directly on-chain and sweeps funds immediately to the signed `recoveryAddress`.

### Against A2 (Premature Beneficiary)
- Both `claim()` and `ownerCancel()` enforce strict timestamp boundaries against `_deadlineOf(v)` (`unlockTime` for `TIMELOCK`, `lastHeartbeat + heartbeatInterval` for `DEADMAN`).
- `heartbeat()` rejects check-ins once `block.timestamp >= currentDeadline`, preventing an attacker from reviving an already claimable inheritance vault.

### Against A3 (Front-Running & Signature Replay)
- `quantumEmergencyVeto()` verifies `keccak256(pubkey) == v.vetoPubkeyHash` before calling precompile `0x...0a01`.
- The signed message is strictly domain-separated inside `_buildVetoMessage`:
  ```solidity
  abi.encodePacked(
      "BRANKASS-VETO-V1|",
      block.chainid,
      address(this),
      vaultId,
      recoveryAddress,
      nonce
  )
  ```
- Because `recoveryAddress` is bound inside the signed message, a mempool observer cannot redirect rescued funds to their own address without invalidating the ML-DSA-87 signature.
- Because `block.chainid`, `address(this)`, `vaultId`, and `v.vetoNonce` (incremented on execution, alongside `status = VETOED`) are bound inside the message, cross-chain, cross-contract, cross-vault, and same-vault replays are all cryptographically impossible.

### Against A4 (Reentrancy & Precompile Safety)
- Every state-mutating function uses `nonReentrant` and follows **Checks-Effects-Interactions (CEI)**: `v.status` is transitioned and `v.amount` is zeroed **before** `_safeTransfer()`.
- Precompile calls use typed Solidity interfaces (`IQorePQC`) with zero `msg.value` so that if the contract were ever deployed to a chain where `0x...0a01` or `0x...0a02` is inactive (returning empty bytes), ABI decoding reverts safely instead of silently returning `false` or zero values.

---

## 4. Residual Risks (Out of Contract Control)

1. **Veto keyfile loss or theft**: If the user loses their downloaded ML-DSA-87 veto keyfile, emergency veto cannot be invoked (normal `claim`/`ownerCancel` still work). Conversely, if an attacker steals the unencrypted ML-DSA-87 veto keyfile, they can execute `quantumEmergencyVeto`. Users must store veto keyfiles offline (encrypted or air-gapped).
2. **Active EVM window race**: If an attacker steals the classical ECDSA key *while* a large, long-lived EVM window is open, there is a race between the attacker calling `ownerCancel` and the owner calling `quantumEmergencyVeto`. Best practice is keeping EVM windows short (e.g., `200` blocks and tight `maxValue` caps).
3. **Block timestamp granularity**: Vault deadlines rely on `block.timestamp`. This is acceptable for minutes-to-years custody horizons, though `60`-second demo vaults have minor variance tied to block production (~5s on Diana Testnet).
