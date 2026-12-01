# Architecture

Brankass is a zero-backend, on-chain vault dApp built around QoreChain's Cosmos SDK + EVM Engine architecture (`qorechain-diana`, v3.2.10, EVM Chain ID `9800`). All live state is read directly from QoreChain's EVM JSON-RPC (`https://evm-testnet.qore.host`) and Cosmos REST (`https://api-testnet.qore.host`).

## System topology

```
+--------------------------------------------------------------------------+
|                        Browser Client (Next.js)                          |
|                                                                          |
|  +-----------------------+   +----------------------------------------+  |
|  |  Landing Page (/)     |   |  Brankass Workspace (/app)             |  |
|  |  Vault Hero &         |   |  - Interactive Sandbox (localStorage)  |  |
|  |  Overview             |   |  - Live Diana Testnet (9800)           |  |
|  +-----------------------+   +----------+-----------------+-----------+  |
|                                         |                 |              |
|   +-------------------------------------v-----+  +--------v-----------+  |
|   |  @qorechain/pqc (Browser Cryptography)    |  | @qorechain/wallet  |  |
|   |  - FIPS-204 ML-DSA-87 keygen / sign /     |  |   -adapter + viem  |  |
|   |    verify (2,592 B pk / 4,627 B sig)      |  | - EIP-6963 QoreX   |  |
|   |  - SHAKE-256 recovery note digests        |  | - Hybrid MsgSend   |  |
|   +-------------------------------------------+  +-------+------+-----+  |
+----------------------------------------------------------+------+--------+
                                                           |      |
     QoreX Extension: hybrid MsgOpenEVMWindow (user-only)  |      | EVM JSON-RPC
     Browser dApp:    hybrid MsgSend check-in (Cosmos) ----+      | (Chain 9800)
                                                                  v
+--------------------------------------------------------------------------+
|                      QoreChain Diana Testnet Node                        |
|                                                                          |
|  +---------------------------+   +------------------------------------+  |
|  | Cosmos AnteHandler & REST |   | QoreChain EVM Engine (9800)        |  |
|  | - Verifies hybrid         |   | - BrankassVault.sol (7,862 B)      |  |
|  |   secp256k1 + ML-DSA-87   |   | - STATICCALL 0x...0a02             |  |
|  | - Manages EVM windows     |   |   pqcKeyStatus (v3.2.4 4-tuple)    |  |
|  | - api-testnet.qore.host   |   | - STATICCALL 0x...0a01             |  |
|  |                           |   |   pqcVerify (4,627 B ML-DSA-87)    |  |
|  +---------------------------+   +------------------------------------+  |
+--------------------------------------------------------------------------+
```

QoreX intentionally refuses dApp-originated `/qorechain.pqc.v1.MsgOpenEVMWindow` calls (`QOREX_REFUSED_TYPE_URLS`). Users open EVM Authorisation Windows directly inside the QoreX extension, while `/app` polls live window status over Cosmos REST and provides a dApp-originated hybrid-signed `MsgSend` check-in via `qorexSignAndBroadcast`.

## Smart contract (`contracts/BrankassVault.sol`)

### Precompile interfaces (`contracts/interfaces/IQorePQC.sol`)

- `0x0000000000000000000000000000000000000a01` (`PQC_VERIFY`): `pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message) external view returns (bool valid)`. Verifies a 2,592-byte ML-DSA-87 public key and 4,627-byte signature on-chain.
- `0x0000000000000000000000000000000000000a02` (`PQC_STATUS`): `pqcKeyStatus(address account) external view returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven)`. Enforces that vault creators hold a registered ML-DSA-87 (`algorithmId == 1`) key, plus `possessionProven == true` when `strictPoP` is enabled.

### Storage footprint

ML-DSA-87 keys (`2,592 B`) and signatures (`4,627 B`) are too large to store on-chain. Brankass follows two footprint rules:

1. **Pay-to-pubkey-hash:** `createVault()` stores only `bytes32 vetoPubkeyHash = keccak256(pubkey)` (32 bytes, one storage slot).
2. **Verify-and-discard:** `quantumEmergencyVeto()` reads `pubkey` and `signature` from `calldata`, checks `keccak256(pubkey) == v.vetoPubkeyHash`, verifies via `PQC_VERIFY.pqcVerify(...)`, and discards both without writing them to storage.

### Vault state machine

```
                   createVault() [0x...0a02 check]
                               |
                               v
                         +----------+
           heartbeat() --|  ACTIVE  |
           (DEADMAN)     +----+-----+
                              |
        +---------------------+----------------------+
        |                     |                      |
        v                     v                      v
   ownerCancel()           claim()         quantumEmergencyVeto()
 (owner < deadline)   (beneficiary >= dl)  (any caller + 0x...0a01)
        |                     |                      |
        v                     v                      v
   [CANCELLED]            [CLAIMED]               [VETOED]
```

## Client modules (`lib/qorechain/` and `components/workspace/`)

| Module | Responsibilities |
|---|---|
| `lib/qorechain/config.ts` | Diana Testnet (`9800`) RPC/REST endpoints, precompile addresses, `IQORE_PQC_V324_ABI`, default deployed contract (`0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2`), and explorer URL helpers. |
| `lib/qorechain/pqc.ts` | Browser FIPS-204 ML-DSA-87 keygen, deterministic signing, verification, `keccak256` pubkey commitment, `BRANKASS-VETO-V1|` message packing, SHAKE-256 note hashing, and JSON keyfile import/export. |
| `lib/qorechain/network.ts` | EIP-6963 QoreX discovery, chain `9800` wallet setup, `0x...0a02` + Cosmos REST PQC status lookup, EVM window polling, hybrid `MsgSend` check-in (`qorexSignAndBroadcast`), and `pqc` error code decoding (`26`, `27`, `28`). |
| `lib/sandbox.ts` | Deterministic Interactive Sandbox persisted in `localStorage` with 3 seeded vaults and real `@qorechain/pqc` ML-DSA-87 verification for evaluation without testnet gas. |
| `components/workspace/` | Dual-mode workspace (`BrankassWorkspace.tsx`), vault creation & heartbeat controls, public relayer vault lookup (`1..vaultCount`) and empty live recovery default (`EmergencyVetoPanel.tsx`), and browser-direct QoreX contract deployment. |

## Build, test, and deployment pipeline

- `npm run compile` (`scripts/compile.ts`): compiles `contracts/BrankassVault.sol` with `solc 0.8.39` (`optimizer: 200`, `evmVersion: "paris"`) and outputs `contracts/BrankassVault.artifact.ts`.
- `npm test` (`tests/brankass.test.ts`): runs 11 automated unit and edge-case tests.
- `npm run test:live` (`scripts/verify-precompiles.ts`): runs read-only live checks against `0x...0a01` and `0x...0a02` on `qorechain-diana`.
- `bash scripts/verify.sh`: zero-install Python stdlib verifier checking all 14 live claims against Diana REST/EVM and `brankass.vercel.app`.
- `npm run deploy` (`scripts/deploy.ts`): CLI deployer via `@qorechain/evm` + `viem` (optional; users can also deploy directly from `/app?mode=live` using QoreX without exporting a private key).
