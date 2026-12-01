# AI usage

Brankass was built with Google AI Studio for the initial prototype and Antigravity (coding agent in WSL) as the main pair programmer for verification, debugging, and live testnet integration. The team chose the idea, the scope, and the vault design, approved and signed every on-chain transaction in QoreX, and reviewed every change. This file says which parts the agent wrote, how the work was steered, and how its output was checked.

The product itself calls no AI model. The Solidity vault contract, browser ML-DSA-87 keygen and signing, workspace UI, and verification scripts are deterministic code.

## What the agent wrote

| Area | Agent's part | Team's part |
|---|---|---|
| Smart contract (`contracts/`) | Initial `BrankassVault.sol` draft, `IQorePQC.sol` 4-tuple precompile interface (`0x...0a01`, `0x...0a02`), compiler script (`scripts/compile.mjs`) | Vault rules (Time-Lock, Dead Man's Switch, pay-to-pubkey-hash emergency veto), immutability decision, live deployment approval |
| QoreChain integration & PQC (`lib/qorechain/`) | Browser FIPS-204 ML-DSA-87 keygen/signing/SHAKE-256 (`@qorechain/pqc`), EIP-6963 QoreX adapter, REST/EVM PQC status queries, hybrid `MsgSend` check-in | QoreX wallet testing on Diana Testnet, discovery of `QOREX_REFUSED_TYPE_URLS`, approval of every live signed transaction |
| Web app & workspace (`app/`, `components/`) | Editorial landing page (`/`), dual-mode workspace (`/app`), relayer veto lookup, browser-direct QoreX contract deployer, self-hosted `next/font/local` setup | Visual direction, layout review across desktop views, sandbox vs. live UX decisions, Vercel deployment |
| Verification, tests & CI (`scripts/`, `tests/`, `.github/`) | 11 unit/edge-case tests (`tests/brankass.test.ts`), live precompile check (`scripts/verify-precompiles.ts`), 14-claim verifier (`scripts/verify.sh`), hygiene guard (`scripts/check-hygiene.mjs`), GitHub Actions CI | Review of test coverage, running and verifying live testnet transactions and explorer receipts |
| Docs | Drafts of `README.md`, `PROOF.md`, `THREAT_MODEL.md`, `LIMITS.md`, `docs/DEMO_SCRIPT.md`, and this file | Facts, wording rules, live screenshots, demo video recording, and final review |

## How the work was steered

- **Plan with done-conditions.** Work followed a written plan where each task named its output and an observable check (a test run, a build check, or an on-chain query). A task counted as done only after that evidence was shown.
- **CI and hygiene gate on every push.** [`.github/workflows/verify.yml`](.github/workflows/verify.yml) runs byte-for-byte `BrankassVault.artifact.ts` reproducibility, `npm test`, `npm run typecheck`, `npm run check:hygiene`, and `npm run build` with strict ESLint enabled on every push.
- **Browser-signed testnet transactions.** No private keys were exported into `.env`. Every live Diana Testnet transaction (PQC key registration, hybrid `MsgOpenEVMWindow`, contract deployment, hybrid `MsgSend` check-in, vault creation, heartbeat, ML-DSA-87 emergency veto, and maturity claim) was approved and signed directly by the team in QoreX.
- **Wording and link guard.** [`scripts/check-hygiene.mjs`](scripts/check-hygiene.mjs) blocks unresolved placeholders, stale pre-audit claims, tracked secret files, and broken `README.md` relative links or heading anchors on every push.
- **Agent config stays local.** Agent instruction files (`CLAUDE.md`, `AGENTS.md`, `metadata.json`) are kept out of the repository and blocked by [`scripts/check-hygiene.mjs`](scripts/check-hygiene.mjs).

## How the output was checked

- **Against the chain.** [`scripts/verify.sh`](scripts/verify.sh) re-queries `api-testnet.qore.host`, `evm-testnet.qore.host`, and `brankass.vercel.app` using only Python stdlib to verify all 14 live claims in ~12 seconds, and `npm run test:live` checks precompiles `0x...0a01` and `0x...0a02` directly on `qorechain-diana`.
- **By running the real path.** Every live step was executed on Diana Testnet (`9800`) and verified from chain receipts before being recorded in [PROOF.md](PROOF.md): `MsgRegisterPQCKeyV2`, hybrid `MsgOpenEVMWindow`, `BrankassVault` deployment (`0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2`), hybrid `MsgSend` check-in, Vault #1 `createVault`/`heartbeat`/`quantumEmergencyVeto`, and Vault #2 `createVault`/`claim`.
- **By automated tests.** [`tests/brankass.test.ts`](tests/brankass.test.ts) runs 11 unit and edge-case tests covering ML-DSA-87 veto keygen/signing, protobuf `MsgSend` encoding, error handling, and contract artifact checks.
- **By review.** The team tested QoreX flows in the browser, audited the rendered UI in both Interactive Sandbox and Live Diana Testnet modes, and reviewed each change before pushing.

## Mistakes caught on the way

The agent's first versions were wrong in places. These were caught by live testnet runs, code audits, and CI, then fixed in their own commits:

- The Diana REST fallback expected `pqc_public_key` at the root or account level instead of `{ found, account: { public_key, algorithm_id, possession_proven } }`; fixed in `lib/qorechain/network.ts` (`b9cf01a`).
- The initial UI assumed a dApp could broadcast `/qorechain.pqc.v1.MsgOpenEVMWindow` via `qorexSignAndBroadcast`, which QoreX intentionally refuses (`QOREX_REFUSED_TYPE_URLS`); replaced with a hybrid-signed `MsgSend` check-in and explicit in-extension EVM window instructions (`e6c391e`).
- The emergency veto panel only fetched vaults where the connected wallet was owner or beneficiary (leaving the list empty for third-party relayers) and prefilled a sandbox recovery address in live mode; fixed with public `1..vaultCount` lookup and an empty live default (`d98417d`).
- Unused AI Studio leftovers (`hooks/use-mobile.ts`, legacy `.eslintrc.json`) and disabled ESLint during `next build` were removed and strict build-time linting restored (`bc7f359`).
- `next/font/google` failed inside GitHub Actions CI when fetching Google Fonts; fixed by self-hosting the `.woff2` files in `app/fonts/` via `next/font/local` for deterministic offline and CI builds (`583d18d`).
