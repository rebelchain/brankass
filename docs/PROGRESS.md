# Build & Submission Progress (`Build Before Q-Day`)

Tracking checklist for **Brankass** targeting the **Quantum Pass** track of **Build Before Q-Day: The QoreChain Developer Fest** (`https://build.qorechain.io`, deadline: **2 December 2026, 23:59 UTC**).

---

## 1. Engineering & Repository Milestones

- [x] **Project lineage & licensing**: Bootstrapped from `create-qorechain-dapp` (`evm-solidity`) conventions, MIT `LICENSE` added, credits documented in `README.md`.
- [x] **Smart contract (`contracts/BrankassVault.sol`)**:
  - [x] Time-Lock (`TIMELOCK`) and Dead Man's Switch (`DEADMAN`) vault modes.
  - [x] Native `0x...0a02` (`pqcKeyStatus` v3.2.4 4-tuple) gate with optional `strictPoP`.
  - [x] On-chain `0x...0a01` (`pqcVerify`) ML-DSA-87 `quantumEmergencyVeto` with pay-to-pubkey-hash and verify-and-discard calldata hygiene.
  - [x] Compiled via `npm run compile` (`solc 0.8.39`, `23` ABI entries, `7,898` bytecode bytes).
- [x] **Deployment script (`scripts/deploy.ts`)**: Uses `@qorechain/evm` + `viem` targeting `qorechain-diana` (`9800`) with REST EVM window pre-check and `0x...0a02` smoke test.
- [x] **Frontend & Client PQC**:
  - [x] Editorial Coastal Cliffs split-hero landing page (`/`) with generated lighthouse artwork.
  - [x] Dual-mode interactive vault workspace (`/app`) supporting **Interactive Sandbox** (real browser `@qorechain/pqc` ML-DSA-87 verification) and **Live Diana Testnet (`9800`)**.
  - [x] EIP-6963 QoreX connection + 1-click hybrid-signed `MsgOpenEVMWindow` via `@qorechain/wallet-adapter`.
- [x] **Documentation & Cover Asset**:
  - [x] `README.md`, `PROOF.md`, `THREAT_MODEL.md`, `LIMITS.md`
  - [x] `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/SECURITY.md`, `docs/PROGRESS.md`
  - [x] Featured cover image (`docs/cover.jpg`)

---

## 2. Final On-Chain Deployment & Submission Steps (Local User Actions)

- [ ] **Step 1 — Prepare Coin-60 QoreX Account**: In QoreX browser extension, switch to `qorechain-diana` testnet, create/select an EVM (`eth_secp256k1`, Coin Type 60) account, fund it from the testnet faucet, and register an ML-DSA-87 PQC key.
- [ ] **Step 2 — Open Hybrid EVM Authorisation Window**: Connect QoreX in `/app` (`Live Diana 9800` mode) and click **Open Hybrid Window** (completes the required hybrid-signed `MsgOpenEVMWindow` transaction). Record the Cosmos tx hash in `PROOF.md`.
- [ ] **Step 3 — Deploy `BrankassVault` to Diana Testnet**: Copy `.env.example` to `.env`, set `PRIVATE_KEY`, and run `npm run deploy`. Copy the deployed contract address into `NEXT_PUBLIC_BRANKASS_CONTRACT_ADDRESS` and `PROOF.md`.
- [ ] **Step 4 — Execute & Record Live Flows**: Create a 60-second Dead Man's Switch vault with a generated ML-DSA-87 veto key, send a `heartbeat`, run a `quantumEmergencyVeto` rescue, and claim a matured vault. Record all tx hashes in `PROOF.md`.
- [ ] **Step 5 — Record Demo Video (<= 3 minutes)**: Capture Landing (`/`) → QoreX Connect → Hybrid Window → Create Vault (`0x...0a02`) → Emergency Veto (`0x...0a01`) → Explorer proof.
- [ ] **Step 6 — Push Public GitHub Repo & Submit**: Push to a public GitHub repository, verify `docs/cover.jpg` and `README.md` render cleanly, and submit on `https://build.qorechain.io` before **2 December 2026, 23:59 UTC**.
