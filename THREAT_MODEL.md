# Threat model

This file states what Brankass protects, who can attack it, what stops each attack, and what risk remains. Parameters and measured limits are in [LIMITS.md](LIMITS.md); live testnet transactions and verification checks are in [PROOF.md](PROOF.md).

## System in one paragraph

An owner with a Coin-60 QoreX account and a registered ML-DSA-87 key opens an EVM Authorisation Window inside QoreX (`secp256k1` + `ML-DSA-87`), then deposits native `QOR` into `BrankassVault.sol` on `qorechain-diana` (`9800`). Before accepting funds, `createVault()` calls precompile `0x...0a02` (`pqcKeyStatus`) to confirm the owner has a registered ML-DSA-87 key (and `possessionProven == true` when `strictPoP` is set). The vault stores only a 32-byte `keccak256` hash of a separate offline ML-DSA-87 veto public key (`vetoPubkeyHash`) and an optional SHAKE-256 hash of a recovery note (`noteHash`). While active, the owner can extend a Dead Man's Switch with `heartbeat()` or cancel before maturity with `ownerCancel()`; after the deadline passes, the beneficiary can call `claim()`. If the owner's classical ECDSA key is compromised, the owner signs a domain-separated rescue message offline with their ML-DSA-87 veto key, and any account or relayer can call `quantumEmergencyVeto()`, which checks the 4,627-byte signature via precompile `0x...0a01` (`pqcVerify`) and sweeps the balance immediately to the signed recovery address.

## Assets

- **Locked `QOR` principal** held in `BrankassVault.sol`.
- **Release invariants**: funds leave an active vault only through `claim()` after deadline, `ownerCancel()` before deadline, or `quantumEmergencyVeto()` with a valid ML-DSA-87 signature.
- **Keys**: the owner's QoreX Coin-60 `secp256k1` + ML-DSA-87 account keys, and the offline ML-DSA-87 veto keyfile downloaded from `/app`.
- **Recovery note confidentiality**: plaintext recovery instructions hashed client-side with SHAKE-256 before `createVault()`.

## Attackers

- **A classical or future quantum key breaker** who recovers the owner's `secp256k1` private key (via exfiltration or Shor's algorithm) without possessing the owner's ML-DSA-87 keys.
- **A premature or rogue beneficiary** who controls the designated beneficiary address.
- **A mempool observer or relayer** who sees a valid 4,627-byte ML-DSA-87 veto signature in flight or in chain history.
- **A malicious contract caller** supplying a contract as `owner`, `beneficiary`, or `recoveryAddress` with a reentrant `receive()` hook.
- **A host or file thief** who gains access to an unencrypted veto keyfile on the user's machine.
- **A validator-set or consensus attacker** against QoreChain's Ed25519 consensus layer.

## Threats

### 1. Stolen classical `secp256k1` key drains an active vault

- **Asset:** Locked `QOR` principal.
- **Attacker:** Classical key thief or future quantum adversary who recovers the owner's `secp256k1` private key.
- **What stops it:** On QoreChain, EVM write transactions require an active `MsgOpenEVMWindow` opened by a hybrid (`secp256k1` + `ML-DSA-87`) Cosmos transaction; once a window expires or hits its tx/value cap, a stolen `secp256k1` key alone cannot open a new window. At vault creation, `_requireOwnerPqcKey()` queries `0x...0a02` (`pqcKeyStatus`) so unprotected accounts cannot create vaults. If the owner still needs to override a compromised wallet, any relayer can submit `quantumEmergencyVeto()` with a 4,627-byte ML-DSA-87 signature verified by `0x...0a01`.
- **Residual risk:** If the classical key is stolen while a large, long-lived EVM window is already open, the attacker can race `ownerCancel()` against the owner's `quantumEmergencyVeto()`. Keeping EVM windows short (for example 200 blocks and a tight `maxValue` cap) narrows that window.
- **Code:** `contracts/BrankassVault.sol` (`_requireOwnerPqcKey`, `createVault`, `quantumEmergencyVeto`), `contracts/interfaces/IQorePQC.sol`.

### 2. Premature claim or post-deadline heartbeat revival

- **Asset:** Release invariants and locked `QOR` principal.
- **Attacker:** Beneficiary calling `claim()` early, or a compromised owner key calling `heartbeat()` after a vault is already claimable.
- **What stops it:** `claim()` requires `block.timestamp >= _deadlineOf(v)`. `ownerCancel()` and `heartbeat()` require `block.timestamp < _deadlineOf(v)`, so an expired Dead Man's Switch cannot be revived once the beneficiary is eligible to claim.
- **Residual risk:** Deadlines depend on `block.timestamp` (~5 s block time on `qorechain-diana`), which introduces minor variance on short 60-second demo vaults.
- **Code:** `contracts/BrankassVault.sol` (`_deadlineOf`, `claim`, `heartbeat`, `ownerCancel`).

### 3. Front-running or replaying an ML-DSA-87 veto signature

- **Asset:** Locked `QOR` principal during emergency rescue.
- **Attacker:** Mempool observer or malicious relayer who copies a valid 4,627-byte veto signature.
- **What stops it:** `quantumEmergencyVeto()` checks `keccak256(pubkey) == v.vetoPubkeyHash` and verifies the signature over `_buildVetoMessage()`, which packs `"BRANKASS-VETO-V1|"`, `block.chainid`, `address(this)`, `vaultId`, `recoveryAddress`, and `v.vetoNonce`. Changing `recoveryAddress` invalidates the signature; incrementing `vetoNonce` and setting `status = VETOED` prevents same-vault, cross-vault, cross-contract, and cross-chain replay.
- **Residual risk:** A malicious relayer can delay or drop a veto transaction they were asked to submit, though any other funded Coin-60 account can submit the same signed payload instead.
- **Code:** `contracts/BrankassVault.sol` (`quantumEmergencyVeto`, `_buildVetoMessage`), `lib/qorechain/pqc.ts` (`buildVetoMessageHex`, `signVetoMessage`), `components/workspace/EmergencyVetoPanel.tsx`.

### 4. Reentrancy during native `QOR` payout

- **Asset:** Contract balance across all vaults.
- **Attacker:** Malicious contract set as `owner`, `beneficiary`, or `recoveryAddress`.
- **What stops it:** All state-changing functions use `nonReentrant` and strict Checks-Effects-Interactions ordering: `v.status` transitions to its terminal state and `v.amount` is zeroed before `_safeTransfer()` sends native `QOR`.
- **Residual risk:** If a recipient contract unconditionally reverts in `receive()`, `_safeTransfer()` reverts that specific payout; other vaults in the contract are unaffected. For an active vault whose beneficiary contract reverts, the owner can still recover via `ownerCancel()` (before deadline) or `quantumEmergencyVeto()` to a fresh EOA.
- **Code:** `contracts/BrankassVault.sol` (`nonReentrant`, `_safeTransfer`, `claim`, `ownerCancel`, `quantumEmergencyVeto`).

### 5. Inactive precompile silently returning empty bytes

- **Asset:** Post-quantum creation gate and veto verification.
- **Attacker:** Accidental deployment on a chain where `0x...0a01` or `0x...0a02` is not active (such as a standard EVM chain or `qorechain-vladi` before PQC precompile activation).
- **What stops it:** `BrankassVault` calls `PQC_VERIFY` and `PQC_STATUS` through the typed `IQorePQC` interface with zero `msg.value`. An inactive precompile returns empty bytes (`0x`), which causes Solidity's ABI decoder to revert rather than returning `false` or zero values.
- **Residual risk:** If deployed to an unsupported chain, `createVault()` and `quantumEmergencyVeto()` revert until the precompiles exist on that chain.
- **Code:** `contracts/interfaces/IQorePQC.sol`, `contracts/BrankassVault.sol` (`_requireOwnerPqcKey`, `quantumEmergencyVeto`).

### 6. Veto keyfile loss or theft on the user's device

- **Asset:** Offline ML-DSA-87 veto key and locked `QOR` principal.
- **Attacker:** Malware or person with access to the user's downloaded JSON keyfile, or accidental file loss.
- **What stops it:** Keys are generated locally in the browser via `@qorechain/pqc` and never transmitted to any server. In `live` mode, `EmergencyVetoPanel` leaves `recoveryAddress` empty by default so a user cannot accidentally sweep live funds to a sandbox address.
- **Residual risk:** Anyone who obtains the unencrypted veto keyfile can sign and execute `quantumEmergencyVeto()` to any recovery address. Conversely, losing the keyfile removes the emergency veto override (though normal `claim()` and `ownerCancel()` still work). Users must store veto keyfiles offline or encrypted.
- **Code:** `lib/qorechain/pqc.ts` (`generateVetoKeyFile`), `components/workspace/EmergencyVetoPanel.tsx`.

### 7. Public on-chain vault metadata

- **Asset:** User privacy.
- **Attacker:** Anyone reading `qorechain-diana` state or event logs.
- **What stops it:** Only the 32-byte SHAKE-256 `noteHash` and 32-byte `vetoPubkeyHash` are stored on-chain; plaintext recovery notes and the 2,592-byte ML-DSA-87 public key stay off-chain until a veto is executed.
- **Residual risk:** Owner address, beneficiary address, locked `QOR` amount, mode, and deadlines are public on-chain by design so anyone (including third-party relayers) can inspect and verify vaults. Once `quantumEmergencyVeto()` is called, the 2,592-byte veto public key and 4,627-byte signature appear in transaction calldata.
- **Code:** `contracts/BrankassVault.sol` (`Vault`, `VaultCreated`, `QuantumEmergencyVetoExecuted`), `lib/qorechain/pqc.ts` (`hashRecoveryNote`).

### 8. Classical Ed25519 consensus on QoreChain

- **Asset:** Chain finality and RPC/REST integrity.
- **Attacker:** Future quantum adversary breaking Ed25519 validator keys, or a `>= 2/3` malicious validator set.
- **What stops it:** Hybrid ML-DSA-87 transactions and EVM precompiles protect account spending and vault veto authorization, not validator block signatures. Brankass does not alter QoreChain consensus.
- **Residual risk:** A compromised validator set or forged consensus signatures could censor transactions, halt block production, or spoof RPC/REST responses read by the frontend.
- **Code:** `lib/qorechain/network.ts`, `lib/qorechain/config.ts`.

## Out of scope

- Bugs in QoreChain's EVM precompiles (`0x...0a01`, `0x...0a02`), Cosmos `x/pqc` module, or the QoreX browser extension.
- Mainnet value: Brankass is deployed and tested on `qorechain-diana` testnet only and has not undergone a third-party audit.
