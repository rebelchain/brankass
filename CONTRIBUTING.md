# Contributing

## Setup

Node.js `22.13` or newer (see `.nvmrc`) and `npm`. For live testnet interactions, use the QoreX browser extension with a Coin-60 EVM account funded on `qorechain-diana` (`9800`).

```bash
npm install
npm run compile
npm test
npm run typecheck
npm run check:hygiene
npm run build
```

To re-verify all 14 live claims against `qorechain-diana` and `brankass.vercel.app` without installing Node dependencies:

```bash
bash scripts/verify.sh
```

## Contract changes

Every edit to `contracts/BrankassVault.sol` or `contracts/interfaces/IQorePQC.sol` must regenerate `contracts/BrankassVault.artifact.ts` via `npm run compile`. [`.github/workflows/verify.yml`](.github/workflows/verify.yml) checks byte-for-byte artifact reproducibility on every push and fails if the artifact is out of sync.

## Pull requests

- Branch from `main` and keep each pull request focused on one change.
- Use a [Conventional Commit](https://www.conventionalcommits.org/) title (`feat:`, `fix:`, `docs:`, `ci:`, `test:`).
- Update tests and docs in the same pull request when behavior or on-chain evidence changes.
- `node scripts/check-hygiene.mjs` must pass: it blocks tracked secret files (`.env`, private keys, agent config files), unresolved placeholders, stale claims, and broken `README.md` links or heading anchors.
- Never export or commit private keys; live testnet transactions are signed directly in QoreX.

## Style

- TypeScript: strict compiler options (`tsconfig.json`) and Next.js ESLint (`npm run lint`, enforced during `npm run build`).
- Solidity: `pragma solidity ^0.8.24` compiled with `solc 0.8.39` (`optimizer: 200`, `evmVersion: "paris"`).
- Docs: sentence-case headings; only record on-chain claims after verifying them on `qorechain-diana`.
