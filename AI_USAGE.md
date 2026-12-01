# AI Usage Disclosure (`AI_USAGE.md`)

This file documents the honest AI-assisted workflow used to build **Brankass** for **Build Before Q-Day: The QoreChain Developer Fest** (*Quantum Pass* track & *Best AI-Native Build* eligibility).

---

## 1. Tools & Workflow

| Phase | Date | AI Tool / Model | Role |
| --- | --- | --- | --- |
| **Phase 1 — Initial Prototype** | 29 Nov 2026 | Google AI Studio | Generated the initial repository structure, `BrankassVault.sol` draft, Next.js landing page (`/`) and workspace UI (`/app`), and initial documentation in a single session (13 commits, no live WSL/testnet execution or tests). |
| **Phase 2 — Verification, Alignment & Live Testnet Execution** | 1 Dec 2026 | Antigravity (Claude / Gemini agents) in WSL | Audited the codebase against official QoreChain docs (`build.qorechain.io`, `docs.qorechain.io`), installed Node 22 and verified `npm install`/`compile`/`typecheck`/`lint`/`build`, scaffolded the official `create-qorechain-dapp` reference in `apps/scaffold`, removed unused AI Studio dependencies (`@google/genai`, `firebase-tools`, `metadata.json`), wrote live precompile verification scripts (`scripts/verify-precompiles.ts`, `scripts/check-account.sh`, `scripts/verify-hybrid-tx.sh`), fixed real testnet bugs, added 1-click browser contract deployment, wrote the automated unit/edge-case test suite (`tests/brankass.test.ts`), and aligned all documentation with verified on-chain state. |

---

## 2. What AI Generated vs. What Needed Real-World Correction

AI-generated code from Phase 1 compiled cleanly, but real testing on WSL and QoreChain Diana Testnet (`9800`) uncovered concrete defects that required iterative debugging:

1. **QoreX `MsgOpenEVMWindow` Security Refusal**: Phase 1 AI assumed a dApp could trigger `/qorechain.pqc.v1.MsgOpenEVMWindow` via `qorexSignAndBroadcast`. Testing on the real QoreX browser extension proved QoreX intentionally refuses dApp-originated `MsgOpenEVMWindow` calls (`QOREX_REFUSED_TYPE_URLS`) so users manage spending windows directly in QoreX. We replaced that button with a valid hybrid-signed `/cosmos.bank.v1beta1.MsgSend` check-in (`sendHybridCheckInViaQorex`) and explicit in-extension EVM window instructions.
2. **Cosmos REST PQC Schema Mismatch**: Phase 1 AI expected `pqc_public_key` at the root or `account` object. Querying `https://api-testnet.qore.host/qorechain/pqc/v1/account/{address}` revealed `{ found, account: { public_key, algorithm_id, possession_proven } }`. Fixed in `lib/qorechain/network.ts`.
3. **Browser-Direct Contract Deployment**: Added 1-click `BrankassVault` deployment via QoreX in `/app` so testnet deployment never requires exporting a private key into `.env`.
4. **Relayer Emergency Veto Discovery & Live Safety Default**: Deep code audit revealed two subtle UX/logic bugs in Phase 1 AI code: (a) `/app` only loaded `getOwnerVaults(addr)` and `getBeneficiaryVaults(addr)`, which left the *Emergency Veto* dropdown empty if a user switched to a fresh third-party relayer wallet after key compromise; and (b) `EmergencyVetoPanel` prefilled a hardcoded sandbox recovery address even in `live` mode. Fixed by scanning `1..vaultCount` plus on-demand *Lookup Vault ID* for relayers, and defaulting `recoveryAddress` to empty (`""`) with a *Use connected wallet* helper in `live` mode.
5. **Automated Steering & Verification Controls**: Added `scripts/check-hygiene.mjs` (blocks tracked secrets, unresolved `[PENDING_` placeholders, stale claims, and broken `README.md` links/anchors), `scripts/verify.sh` (zero-install 14-claim live verifier against Diana REST/EVM & Vercel), and `.github/workflows/verify.yml` (enforcing byte-for-byte `BrankassVault.artifact.ts` reproducibility, strict ESLint during `next build`, and 11/11 unit tests on every push).

---

## 3. Human Contributions (Azhar)

- Conceived **Brankass** (post-quantum Time-Lock, Dead Man's Switch inheritance, and ML-DSA-87 emergency veto vault) and made all product & scope-cutting decisions.
- Set up and funded the fresh QoreX Coin-60 testnet account (`qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm`), registered the ML-DSA-87 key (`MsgRegisterPQCKeyV2`), and tested live QoreX flows in the browser — directly discovering the QoreX `MsgOpenEVMWindow` refusal behavior.
- Executed the hybrid-signed `MsgOpenEVMWindow` (`87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36`) and deployed `BrankassVault` (`0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2`) on QoreChain Diana Testnet (`9800`).
- Handled GitHub repository management, Vercel frontend deployment, `build.qorechain.io` registration, and demo video recording.
