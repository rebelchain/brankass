# Security

This file covers the security controls implemented in Brankass, automated checks enforced in CI, and how to report a vulnerability. For adversarial analysis and residual risks, see [THREAT_MODEL.md](../THREAT_MODEL.md). For cryptographic parameters and operational bounds, see [LIMITS.md](../LIMITS.md).

## Smart contract controls (`contracts/BrankassVault.sol`)

| Control | Implementation |
|---|---|
| Reentrancy guard | Custom `nonReentrant` lock (`_locked = 1 / 2`) on `createVault`, `heartbeat`, `claim`, `ownerCancel`, and `quantumEmergencyVeto`. |
| Checks-Effects-Interactions | `claim`, `ownerCancel`, and `quantumEmergencyVeto` set `v.status` to its terminal state and zero `v.amount` before `_safeTransfer()`. |
| Typed precompile decoding | `0x...0a01` and `0x...0a02` are called through `IQorePQC` (`view` / `STATICCALL`, zero `msg.value`). If a precompile is inactive and returns empty bytes (`0x`), Solidity ABI decoding reverts instead of returning `false` or zero. |
| Proof of possession (`0x...0a02`) | Reads the v3.2.4 4-tuple from `pqcKeyStatus`, records `ownerPossessionProven`, and requires `possessionProven == true` whenever `strictPoP` is enabled. |
| Pay-to-pubkey-hash storage | Stores only `bytes32 vetoPubkeyHash = keccak256(pubkey)` (32 B) per vault instead of the 2,592 B ML-DSA-87 public key. |
| Verify-and-discard calldata | `quantumEmergencyVeto` accepts the 2,592 B public key and 4,627 B signature as `calldata`, checks exact byte lengths before invoking `0x...0a01`, and never writes them to storage. |
| Anti-replay domain separation | `_buildVetoMessage` packs `"BRANKASS-VETO-V1|"`, `block.chainid`, `address(this)`, `vaultId`, `recoveryAddress`, and `v.vetoNonce` (incremented on execution). |
| Immutable bytecode | No admin role, no upgrade proxy, no pause switch, and no fee sweep function. |

## Client and wallet controls (`lib/qorechain/`)

| Control | Implementation |
|---|---|
| Real FIPS-204 ML-DSA-87 | Uses `@qorechain/pqc` (`mldsa87.keygen`, `mldsa87.sign`, `mldsa87.verify`) in both Sandbox and Live Diana modes. |
| Veto key isolation | Generated veto secret keys stay in browser memory unless explicitly exported via **Download Keyfile**. Never sent over RPC/REST or written to `localStorage` for live vaults. |
| Live recovery default | `EmergencyVetoPanel` leaves `recoveryAddress` empty in `live` mode (with a **Use connected wallet** helper) so sandbox addresses cannot be submitted accidentally. |
| SHAKE-256 note hashing | Optional recovery notes are hashed locally with `shake256` into a 32-byte `noteHash`; plaintext notes never leave the browser. |
| EIP-6963 QoreX discovery | Targets QoreX cleanly alongside MetaMask or other wallets, and decodes QoreChain `pqc` error codes (`26` window missing/expired, `27` tx limit, `28` value cap). |

## Automated checks in CI

- [`.github/workflows/verify.yml`](../.github/workflows/verify.yml) runs on every push: byte-for-byte `BrankassVault.artifact.ts` check against `npm run compile`, `npm test` (11 unit/edge-case tests), `npm run typecheck`, `npm run check:hygiene`, and `npm run build` with strict ESLint.
- [`scripts/check-hygiene.mjs`](../scripts/check-hygiene.mjs) blocks tracked `.env` or key files, secret patterns, unresolved placeholders, stale claims, and broken `README.md` links/anchors.
- [`scripts/verify.sh`](../scripts/verify.sh) re-verifies 14 live claims against `qorechain-diana` REST/EVM endpoints and `brankass.vercel.app` using only Python stdlib.

## Reporting a vulnerability

Brankass runs on `qorechain-diana` testnet only and has not undergone a third-party audit.

- For issues in Brankass contracts or frontend code, open a private security advisory on `https://github.com/rebelchain/brankass/security/advisories/new` (or contact `@rebelchain` on GitHub) with reproduction steps and affected file paths.
- For bugs in QoreChain precompiles (`0x...0a01`, `0x...0a02`), Cosmos `x/pqc`, or the QoreX wallet extension, report directly to the QoreChain team.
