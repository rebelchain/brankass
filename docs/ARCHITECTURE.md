# Brankass Architecture

Brankass is a **zero-backend, pure on-chain dApp** engineered specifically around QoreChain's dual-lane Cosmos SDK + EVM Engine architecture (`qorechain-diana`, v3.2.9, EVM Chain ID `9800`).

---

## 1. System Topology

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        Browser Client (Next.js)                          │
│                                                                          │
│  ┌───────────────────────┐   ┌────────────────────────────────────────┐  │
│  │  Landing Page (/)     │   │  Brankass Workspace (/app)             │  │
│  │  Coastal Cliffs Hero  │   │  • Interactive Sandbox (localStorage)  │  │
│  │  Interactive Previews │   │  • Live Diana Testnet (9800)           │  │
│  └───────────────────────┘   └──────────┬─────────────────┬───────────┘  │
│                                         │                 │              │
│   ┌─────────────────────────────────────▼─────┐  ┌────────▼───────────┐  │
│   │  @qorechain/pqc (Browser Cryptography)    │  │ @qorechain/wallet  │  │
│   │  • FIPS-204 ML-DSA-87 keygen / sign /     │  │   -adapter + viem  │  │
│   │    verify (2,592B pk / 4,627B sig)        │  │ • EIP-6963 QoreX   │  │
│   │  • SHAKE-256 recovery note digests        │  │ • Hybrid Cosmos tx │  │
│   └───────────────────────────────────────────┘  └───────┬──────┬─────┘  │
└──────────────────────────────────────────────────────────┼──────┼────────┘
                                                           │      │
                Hybrid MsgOpenEVMWindow (Cosmos Lane) ─────┘      │
                                                                  │ EVM JSON-RPC
┌──────────────────────────────────────────────────────────┐      │ (Chain 9800)
│              QoreChain Diana Testnet Node                │◄─────┘
│                                                          │
│  ┌───────────────────────┐   ┌────────────────────────┐  │
│  │ Cosmos AnteHandler    │   │ QoreChain EVM Engine   │  │
│  │ • Verifies hybrid     │   │ • BrankassVault.sol    │  │
│  │   secp256k1+ML-DSA-87 │   │ • Staticcall 0x...0a02 │  │
│  │ • Opens EVM Window    │   │   (pqcKeyStatus v3.2.4)│  │
│  │ • Exposes REST / LCD  │   │ • Staticcall 0x...0a01 │  │
│  │   api-testnet.qore.host   │   (pqcVerify ML-DSA-87)│  │
│  └───────────────────────┘   └────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
```

No backend database, no indexer server, and no third-party relay API are required. All live state comes directly from QoreChain's EVM RPC (`https://evm-testnet.qore.host`) and Cosmos REST (`https://api-testnet.qore.host`).

---

## 2. Smart Contract Architecture (`contracts/BrankassVault.sol`)

### Precompile Interfaces (`contracts/interfaces/IQorePQC.sol`)
- **`0x0000000000000000000000000000000000000a01` (`PQC_VERIFY`)**:
  - `pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message) external view returns (bool valid)`
  - Verifies a 2,592-byte ML-DSA-87 public key and 4,627-byte signature (~85–90k gas).
- **`0x0000000000000000000000000000000000000a02` (`PQC_STATUS`)**:
  - `pqcKeyStatus(address account) external view returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven)`
  - Uses QoreChain v3.2.4's 4-tuple return signature (2,500 gas).

### Storage Footprint Optimization
QoreChain post-quantum artifacts are large (`2,592`-byte public keys and `4,627`-byte signatures). Writing them to EVM storage would be prohibitively expensive. Brankass follows QoreChain's two footprint patterns:
1. **Pay-to-Pubkey-Hash**: Only `bytes32 vetoPubkeyHash = keccak256(pubkey)` (1 storage slot = 32 bytes) is stored per vault.
2. **Verify-and-Discard**: During `quantumEmergencyVeto`, `pubkey` and `signature` arrive strictly in `calldata`, are checked against `vetoPubkeyHash` and `PQC_VERIFY.pqcVerify(...)`, and are never persisted to contract storage.

### State Machine
```
                   createVault() [0x...0a02 check]
                               │
                               ▼
                         ┌──────────┐
           heartbeat() ──┤  ACTIVE  │
           (DEADMAN)     └────┬─────┘
                              │
        ┌─────────────────────┼──────────────────────┐
        │                     │                      │
        ▼                     ▼                      ▼
   ownerCancel()           claim()         quantumEmergencyVeto()
 (owner < deadline)   (beneficiary >= dl)  (any caller + 0x...0a01)
        │                     │                      │
        ▼                     ▼                      ▼
   [CANCELLED]            [CLAIMED]               [VETOED]
```

---

## 3. Client & Wallet Integration (`lib/qorechain/`)

| Module | Responsibilities |
| --- | --- |
| `lib/qorechain/config.ts` | Diana Testnet (`9800`) endpoints, precompile addresses, v3.2.4 4-tuple `IQORE_PQC_V324_ABI`, QOR/countdown formatters, explorer URL helpers. |
| `lib/qorechain/pqc.ts` | Real FIPS-204 ML-DSA-87 keypair generation (`mldsa87.keygen`), deterministic signing (`mldsa87.sign`), client verification (`mldsa87.verify`), `keccak256` pubkey hashing, byte-exact `BRANKASS-VETO-V1|` message encoder matching Solidity `abi.encodePacked`, SHAKE-256 note hashing, and JSON keyfile export/import. |
| `lib/qorechain/network.ts` | EIP-6963 provider discovery (prioritizing QoreX alongside MetaMask), `addQoreEvmToWallet` for Chain ID `9800`, live `0x...0a02` + Cosmos REST PQC status inspection, `evmWindowStatus` polling, 1-click hybrid-signed `MsgOpenEVMWindow` via `openEvmWindowMsg` + `qorexSignAndBroadcast`, and QoreChain `pqc` error code decoding (`26`, `27`, `28`). |
| `lib/sandbox.ts` | Deterministic Interactive Sandbox backed by `localStorage` with 3 pre-seeded vaults and real `@qorechain/pqc` ML-DSA-87 verification so reviewers can test every flow without testnet gas. |

---

## 4. Build & Deployment Pipeline

- `npm run compile` (`scripts/compile.ts`): Invokes `solc` (`optimizer: 200`, `evmVersion: "paris"`) over `contracts/BrankassVault.sol` and emits `contracts/BrankassVault.artifact.ts`.
- `npm run deploy` (`scripts/deploy.ts`): Uses `@qorechain/evm` + `viem` (`qoreTestnet` Chain ID `9800`), checks the deployer's active EVM window over Cosmos REST, deploys `BrankassVault`, runs a live `0x...0a02` smoke test, and outputs the contract address and explorer link.
