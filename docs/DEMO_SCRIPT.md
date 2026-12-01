# Brankass — Demo Video Script (<= 3 Minutes) & Pitch Outline

Target duration: **2 minutes 45 seconds** (strictly under the 3-minute Build Before Q-Day limit).
Live URL: `https://brankass.vercel.app` | Explorer: `https://explore.qore.network` (Testnet toggle)

---

## 1. 3-Minute Demo Video Script

### [0:00 – 0:25] The Problem (Landing Page `/`)
- **Screen**: Open `https://brankass.vercel.app/` (Coastal Cliffs split-hero landing page).
- **Voiceover**:
  > "Long-term crypto custody has two fatal failure modes: if you lose access or become incapacitated, your funds are gone forever. And if Q-Day arrives and a quantum computer breaks your classical secp256k1 key, an attacker can hijack your inheritance or time-lock vault before it matures. Today I'm showing **Brankass** — a zero-backend, post-quantum Time-Lock and Dead Man's Switch vault built natively on QoreChain Diana Testnet."

### [0:25 – 0:55] What Is Actually Post-Quantum Here (`/app?mode=live`)
- **Screen**: Click into `/app?mode=live`, connect **QoreX** (Coin-60 account `0xea13...dfa5`). Point to the 4 columns in the **Quantum Readiness** bar.
- **Voiceover**:
  > "Brankass doesn't just bolt an EVM contract onto a new RPC. It uses three native QoreChain post-quantum primitives:
  > 1. **QoreX Hybrid Signatures** (`secp256k1` + `ML-DSA-87`) for Cosmos-lane transactions and user-managed EVM Authorisation Windows.
  > 2. **Precompile `0x...0a02` (`pqcKeyStatus` v3.2.4)** — you can see my live ML-DSA-87 key is registered with Proof-of-Possession proven right here on Diana Testnet.
  > 3. **Precompile `0x...0a01` (`pqcVerify`)** — which verifies a real 4,627-byte FIPS-204 ML-DSA-87 emergency veto signature directly inside Solidity."

### [0:55 – 1:20] Live Hybrid Transaction (`Hybrid Check-In`)
- **Screen**: Click **Hybrid Check-In (ML-DSA-87)** → approve in QoreX → click the Explorer link in the confirmation banner.
- **Voiceover**:
  > "First, let's trigger a real hybrid-signed Cosmos transaction directly from Brankass via QoreX. On the explorer, you can verify the `PQCHybridSignature` extension and `pqc_hybrid_verify: verified` event using Dilithium-5 / ML-DSA-87."

### [1:20 – 2:10] Live On-Chain Vault Creation (`0x...0a02`) + ML-DSA-87 Emergency Veto (`0x...0a01`)
- **Screen**:
  1. Switch to **Create Vault** tab: 0.05 QOR, 60s Dead Man's Switch, click **Generate ML-DSA-87 key** (browser-local via `@qorechain/pqc`), check **Strict v3.2.4 PoP**, click **Create vault on Diana** → approve in QoreX.
  2. Show vault appearing in **Active Vaults** (with live countdown and `Heartbeat` button).
  3. Switch to **Emergency Veto** tab: upload the `.json` veto keyfile, enter recovery address, click **Sign offline with ML-DSA-87**, then **Execute on-chain veto** → approve in QoreX.
- **Voiceover**:
  > "Next, I lock 0.05 QOR in a Dead Man's Switch vault with strict Proof-of-Possession enforced by precompile `0x...0a02`, and commit only the 32-byte keccak256 hash of a freshly generated ML-DSA-87 veto key.
  > Now imagine my classical ECDSA key is compromised. I sign a domain-separated rescue payload offline with my ML-DSA-87 veto key and broadcast `quantumEmergencyVeto`. Solidity verifies the 4,627-byte signature on-chain via precompile `0x...0a01`, discards the signature without bloating storage, and immediately sweeps funds to my recovery address."

### [2:10 – 2:45] Honest Limits & Roadmap
- **Screen**: Briefly show `PROOF.md` / GitHub repo (`github.com/rebelchain/brankass`) and the explorer tx hash.
- **Voiceover**:
  > "To be transparent about current limits: precompiles `0x...0a01` and `0x...0a02` are active on Diana Testnet (`9800`) today, not yet on Vladi Mainnet; and QoreX intentionally requires users to open EVM Authorisation Windows inside the extension itself rather than from a dApp.
  > Next on our roadmap: multi-heir splits, ERC-20 custody support, and mainnet rollout as soon as PQC precompiles activate on `qorechain-vladi`. Everything is open-source, MIT-licensed, and verifiable in `PROOF.md`. Thanks for watching!"

---

## 2. Pitch Deck Outline (6 Slides)

1. **Title**: Brankass — Post-Quantum Time-Lock, Inheritance & Emergency Veto Vaults on QoreChain.
2. **Problem**: Self-custody loss/incapacitation + Q-Day classical ECDSA compromise during long-horizon locks.
3. **Solution & Architecture**: Dual-lane QoreChain flow (QoreX Hybrid EVM Window → `BrankassVault.sol` → `0x...0a02` creation gate → `0x...0a01` pay-to-pubkey-hash ML-DSA-87 veto).
4. **Live Proof (`qorechain-diana`)**: Deployed contract `0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2`, verified hybrid tx hashes, 10/10 automated tests + live precompile smoke test.
5. **Security & Honest Limits**: Non-upgradeable, CEI + `nonReentrant`, anti-frontrun domain-separated veto payload, Diana-only precompile boundary, QoreX-managed EVM window boundary.
6. **Roadmap**: Multi-beneficiary allocations, ERC-20 support, gasless veto relayer network, Vladi Mainnet deployment.
