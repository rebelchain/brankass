# PROGRESS (checkpoint kerja)

Deadline: **2 Des 2026 23:59 UTC**. Status: VERIFIED / IMPLEMENTED-UNTESTED / MOCKED / ROADMAP.
Aturan: build pelan-pelan, satu step = satu commit kecil + push. Step baru "[x]" hanya jika ada bukti.

## Keputusan Azhar (1 Des 2026)
1. Lanjut dengan cut scope; core path Quantum Pass dulu.
2. Akun testnet sudah ada, sudah ada QOR dari faucet, key ML-DSA-87 sudah terdaftar (belum diverifikasi on-chain oleh agent).
3. Agent boleh membaca docs.qorechain.io & build.qorechain.io via browser.
4. Commit 29 Nov dibuat AI Studio dalam satu sesi; dijelaskan jujur di AI_USAGE.md.
5. Hapus sisa AI Studio (`@google/genai`, `firebase-tools`, `metadata.json`).
6. Deploy frontend: Vercel.
7. Repo publik: https://github.com/rebelchain/brankass


## Temuan docs resmi (dibaca 1 Des 2026 via browser; sumber: build.qorechain.io/rules, /kits, /faq, /start; docs.qorechain.io/sdk/*, /qorex/*, /developer-guide/*, /build-before-qday/*)
- Quantum Pass: pakai create-qorechain-dapp, connect QoreX, deploy testnet, SATU hybrid-signed tx. FAQ: bila app dibuat sebelum scaffold, taruh output create-qorechain-dapp di subfolder sendiri (mis. `apps/web`), pertahankan strukturnya, konek QoreX + kirim hybrid tx di sana, sebut folder dan command di README.
- Kit detection: kit = nama package di dependency file. `create-qorechain-dapp`, `pqcVerify`, `pqcKeyStatus` TIDAK auto-verified; dicek juri manual di repo.
- Command: `npx create-qorechain-dapp@latest <nama> -t <template> --network testnet --package-manager npm --yes`. Template: evm-solidity, fullstack-web, rollup-app, foundry, hardhat, viem-wagmi, cosmwasm. Workshop memakai `-t hardhat` (ada helper `pnpm window status|register|open|recovery-code`).
- Template hardhat butuh Node 22.13+ (terpenuhi: 22.23.5).
- Cek key PQC: `GET https://api-testnet.qore.host/qorechain/pqc/v1/account/{address}` -> `{found:true,...}`. Cek EVM window: `GET /qorechain/pqc/v1/evm_window/{address}`.
- Verifikasi hybrid tx: `GET /cosmos/tx/v1beta1/txs/<HASH>`, cari event `pqc_hybrid_verify` dengan status `verified`.
- QoreX native: `window.qorex.native.signAndBroadcast({chainId, messages:[{typeUrl,value}], memo, gasLimit})` -> `{txHash, code, height, shield}`. EVM via EIP-6963 rdns `network.qore.qorex`. Paket `@qorechain/qorex-types`, `@qorechain/qorex-wallet-mock` (e2e).
- EVM window: `openEvmWindowMsg({sender, blocks, maxTxs, maxValue})` dari `@qorechain/evm`; blocks 1..17280, maxTxs 1..1000.
- Precompile 0x0a01 (pqcVerify, gas 25000+8/byte) dan 0x0a02 (pqcKeyStatus 4-tuple, gas 2500): aktif di testnet Diana sejak 27 Okt 2026 (menurut docs), tidak aktif di mainnet. Status Brankass: didukung docs, belum diuji kita.
- Diana sekarang v3.2.10 (README Brankass menulis v3.2.9; perbaiki di Fase 2).
- SDK: @qorechain/sdk 0.14.0, @qorechain/evm 0.14.0, @qorechain/pqc 0.2.3, @qorechain/wallet-adapter 0.6.0. Brankass belum memakai @qorechain/sdk.
- Jadwal: build s.d. 2 Des 23:59 UTC; checks 3-5 Des; juri 6-15 Des; pengumuman 16 Des.

## Keputusan tambahan
- Signer tx utama: Azhar klik tombol di UI via QoreX; agent tidak memegang key. Agent memverifikasi hash via REST/explorer.
- create-qorechain-dapp: scaffold template `evm-solidity` ke `apps/scaffold` (struktur utuh), Brankass tetap di root; README menyebut folder dan command.

## Checklist step-by-step

### FASE 0 - Recon [x] (VERIFIED)
- [x] Node 22.23.5 + npm 10.9.9 via nvm (WSL awalnya Node 18, tanpa npm)
- [x] `npm install` (1054 paket), `typecheck`, `lint`, `compile` (23 ABI, 7898 byte, artifact identik), `next build` semua hijau
- [x] Scan secret tree + history (grep): bersih, hanya placeholder nol di `.env.example`
- Temuan: 13 commit semua 29 Nov 22:36-22:58 WIB; tidak ada test; PROOF.md semua `[PENDING_DEPLOY]`; scaffold create-qorechain-dapp tidak terbukti; klaim precompile "verified" tidak terbukti.

### FASE 1 - Verdict [x] LANJUT DENGAN CUT SCOPE (disetujui Azhar)

### FASE 1.5 - Cleanup AI Studio
- [x] 1.5.1 (VERIFIED: typecheck + next build hijau setelah cleanup) Hapus `@google/genai`, `firebase-tools`, `metadata.json`, var `.env.example` yang tidak dipakai. Gate: build tetap hijau. Commit+push.
- [x] 1.5.2 Tambah `tsconfig.tsbuildinfo` ke `.gitignore`, commit `package-lock.json`.
- [ ] 1.5.3 Rapikan `PROGRESS.md` ke root (docs/PROGRESS.md lama dihapus saat Fase 2).

### FASE 2 - Audit docs vs code
- [x] 2.1 Audit klaim di README, LIMITS, THREAT_MODEL, PROOF, docs/* terhadap kode & testnet (VERIFIED via grep + pemeriksaan langsung)
- [x] 2.2 Perbaiki seluruh ketidaksesuaian: `v3.2.9` -> `v3.2.10`, `Solidity 0.8.24` -> `solc 0.8.39`, `qore1...` -> `qor1...`, `/keys/` -> `/account/`, 1-click `MsgOpenEVMWindow` -> QoreX-managed window + dApp `Hybrid Check-In (MsgSend)`, tambah tabel status jujur (VERIFIED/IMPLEMENTED-UNTESTED/MOCKED)
- [x] 2.3 Keputusan file: pertahankan `PROOF.md` (ledger on-chain), `LIMITS.md` (spesifik Brankass), `THREAT_MODEL.md` (spesifik & ringkas); hapus duplikat `docs/PROGRESS.md` (root `PROGRESS.md` sebagai satu-satunya log)
- [x] 2.4 Buat `AI_USAGE.md` jujur (Google AI Studio fase 1 + Antigravity WSL fase 2 + kontribusi manusia Azhar)
- GATE 2: **LOLOS** (tidak ada klaim dokumentasi yang bertentangan dengan kode/testnet).

### FASE 3 - Alignment SDK & create-qorechain-dapp
- [x] 3.1 Baca docs resmi (VERIFIED: browser subagent, lihat Temuan docs)
- [x] 3.2 Scaffold resmi dengan `npx create-qorechain-dapp@latest scaffold --template evm-solidity --network testnet --package-manager npm --yes --no-install` di `apps/scaffold` (VERIFIED: npm install 20 paket, tsc bersih; root typecheck tetap bersih; `apps` dikecualikan dari tsconfig root). Deploy script Brankass memakai API yang sama dengan template (createEvmClient, deployContract, evmAccountFromPrivateKey).
- Catatan Fase 3.4: `lib/qorechain/network.ts` memakai `openEvmWindowMsg` + `qorexSignAndBroadcast` dari `@qorechain/wallet-adapter` (sesuai docs); belum diuji dengan QoreX asli. REST fallback PQC memakai field `pqc_public_key`/`found`; docs menyebut respons `{found, account}` -> perlu dicek ke respons nyata di Fase 4.1.
- [ ] 3.3 Migrasi dependency/struktur yang perlu (tanpa menimpa kode Brankass)
- [ ] 3.4 Verifikasi versi SDK/kit & API call sesuai docs
- GATE 3: build bersih di WSL

### FASE 4 - Core path Quantum Pass (P0)
- [x] 4.0 Cek read-only endpoint testnet (2026-12-01 ~12:22 UTC, VERIFIED): REST `node_info` -> network `qorechain-diana`; EVM `eth_chainId` -> `0x2648` (=9800); `eth_call` ke precompile `0x...0a02` (`pqcKeyStatus(address)`, selector `0x850dfe51`, arg dummy) -> mengembalikan ABI 4-tuple valid (registered=false untuk alamat dummy). Jadi 0x0a02 benar-benar aktif di Diana. 0x0a01 belum diuji.
- [x] 4.1 Verifikasi akun Azhar `qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm` (2026-12-01 ~12:25 UTC, VERIFIED via `scripts/check-account.sh` dan `scripts/verify-hybrid-tx.sh`):
  - PQC: `found:true`, key terdaftar. Tx registrasi `5111FC2042AC672717DD0A352FE115E7CBA2392744F9E3733D1C76BDE2DB7495` (height 11034855, 2026-11-30 15:11 UTC, `MsgRegisterPQCKeyV2`, `algorithm_id: dilithium5`, classical-only exempt seperti di docs).
  - Tipe akun: `/cosmos.evm.crypto.v1.ethsecp256k1.PubKey` (Coin-60, cocok untuk EVM). Saldo 9.865 QOR (9865000 uqor). Sequence 2.
  - Hybrid tx yang sudah ada: `725D4A7F0D30CB2D123E2BD93C997D6687AD39B2D2F26008FF41CAA27F6F0F17` (height 11034857, `MsgOpenEVMWindow`, ext `PQCHybridSignature`, event `pqc_hybrid_verify status=verified`). Memo kosong dan `max_txs=30` -> dibuka langsung dari QoreX, BUKAN dari alur Brankass (Brankass memakai memo `Brankass: ...` dan default 25 tx). Window sudah tidak live (expiry 11038457).
  - Keputusan: tx ini dicatat sebagai bukti akun siap, tapi syarat "hybrid tx dari alur nyata aplikasi" tetap harus dipenuhi oleh tx baru ber-memo Brankass (4.2).
  - Bug ditemukan & diperbaiki: fallback REST di `lib/qorechain/network.ts` sebelumnya membaca `pqc_public_key`, padahal respons nyata `{found, account:{public_key, algorithm_id, possession_proven}}`. Sudah diperbaiki dan lolos `typecheck` + `lint`.
  - Precompile `0x0a01` & `0x0a02` VERIFIED live via `npx tsx scripts/verify-precompiles.ts qor1agfhspynvddrxu6dj07phk89a3ch0ha93qn4cm`:
    - `evmAddress`: `0xea13780493635a33734d93fc1bd8e5ec7177dfa5`
    - `0x0a02 pqcKeyStatus`: `{registered: true, algorithmId: 1, possessionProven: true, source: 'precompile'}`
    - `0x0a01 pqcVerify(valid ML-DSA-87 sig atas buildVetoMessageHex)`: `true`; `pqcVerify(tampered)`: `false`
    - CORS: `access-control-allow-origin: *` aktif di `api-testnet.qore.host` dan `evm-testnet.qore.host` (jadi fetch browser langsung jalan tanpa `/lcd` proxy).
- [ ] 4.1 Cek status akun & key PQC via REST (read-only)
- [x] 4.2 Hybrid-signed tx & deploy `BrankassVault.sol` ke Diana Testnet (`9800`) — **GATE 4 LOLOS** (2026-12-01 ~12:48 UTC, VERIFIED):
  - Temuan QoreX nyata: `qorexSignAndBroadcast` menolak `/qorechain.pqc.v1.MsgOpenEVMWindow` dari dApp demi keamanan akun (`QOREX_REFUSED_TYPE_URLS`); user wajib buka EVM Window langsung di ekstensi QoreX (pilih **Any contract**). UI & `network.ts` diperbaiki: tombol dApp diganti ke **Hybrid Check-In (ML-DSA-87)** (`MsgSend` 1 uqor) + panduan eksplisit buka EVM Window di QoreX.
  - Hybrid `MsgOpenEVMWindow`: `87C43CA70F78D2311502001F3316EC91611165D874B4ABFD3C6A2A777E0BCE36` (height `11087795`, `code: 0`, `PQCHybridSignature`, `pqc_hybrid_verify: verified`).
  - Deploy `BrankassVault`: `0x9ee6a0a4db63d4cd7733d704b849b6c4bc8cb7b2` (EVM tx `0xebd63095611efc7c0e96f3223b3362401bf78ff34a82b0aa00997ecbd9f26dd6`, Cosmos tx `FA8F4AE9E91A938476F71C0E62C0C2F4A22C2F6295BAD4964E0DE6AF8D142715`, block `11087939`, `7,862` runtime bytes, `vaultCount=0`, `contract.getAccountPqcStatus(deployer)=[true, 1, true]`).
  - Alamat kontrak dipasang sebagai default di `lib/qorechain/config.ts` dan `.env.example`.
- [x] 4.3 Catat `qor1...`, tx hash, link explorer di `PROOF.md` (VERIFIED).
- GATE 4: **LOLOS**. Sisa opsional untuk demo makin kuat: jalankan 1x `Hybrid Check-In`, `createVault`, `heartbeat`, `quantumEmergencyVeto` di live testnet.

### FASE 5 - MVP + test
- [x] 5.1 Unit & edge-case tests (`tests/brankass.test.ts`, `npm test` via `tsx --test`): **10/10 PASS** (1.7s, VERIFIED) — ML-DSA-87 keygen/sign/verify, anti-frontrun recovery tamper, nonce replay, malformed keyfile, `MsgSend` protobuf encoding, wallet rejection / nonce / revert / RPC timeout error mapping, sandbox emergency veto state checks, config formatters, and compiled ABI/bytecode integrity.
- [x] 5.2 Live read-only testnet precompile test (`npm run test:live` -> `scripts/verify-precompiles.ts`): **PASS** (VERIFIED).
- GATE 5: **LOLOS** (`npm test` 10/10 + `typecheck` + `lint` hijau).

### FASE 6 - Deploy Vercel
- [x] 6.1 Deploy frontend ke Vercel: `https://brankass.vercel.app` (`/app` juga live, env `NEXT_PUBLIC_BRANKASS_CONTRACT_ADDRESS` terpasang).
- [x] 6.2 Smoke test URL live (2026-12-01 ~14:31 UTC, VERIFIED): HTTP 200 untuk `/` dan `/app`, plus transaksi **Hybrid Check-In (`MsgSend`)** berhasil dari URL live (`55070CA9B15C174CA88B976D1FB9561950F96960045728877152FBA6FE7B45F0`, height `11092234`, memo `Brankass: ML-DSA-87 hybrid check-in`, `PQCHybridSignature`, `pqc_hybrid_verify: verified`).
- GATE 6: **LOLOS**.

### FASE 7 - Polish & demo
- [x] Skrip video demo <= 3 menit + outline pitch deck dibuat di `docs/DEMO_SCRIPT.md`.
- [x] Banner 16:9 (`docs/cover.jpg`, 1376x768) & ilustrasi hero brankas (`public/images/brankass-vault-hero.jpg`) menggantikan foto mercusuar lama (commit `3886787`).
- [x] Live end-to-end vault flows VERIFIED on-chain (2026-12-01 ~14:47 UTC):
  - `createVault` (Vault #1, `0x...0a02`, `ownerPossessionProven: true`): `0xba48b4572d5f4c0ccc89e717b7b34c46a3edb30c39e72c81f48b42f53bf88fd2` (block `11092922`)
  - `heartbeat` (Vault #1): `0xc7d161ed9e38e49737c5f2d79df47eb3e9367a84f25ecf89b69f6bdbfec89e2e` (block `11092937`, `gasUsed: 38,374`)
  - `quantumEmergencyVeto` (Vault #1, `0x...0a01` ML-DSA-87 verify): `0xf8b97f726f1085b1816ceb369efcdb860ab775fb7bb0ce64faa9ab04b794bf8e` (block `11093002`, `gasUsed: 302,768`, `status: VETOED`, `vetoNonce: 1`)

### FASE 8 - Paket submission
- [x] Vault #2 `createVault` (`0x57d5744a...4db5b26`, block `11094834`) + `claim` (`0xcaf40cf5...9f73e37`, block `11094880`, `44,960` gas) VERIFIED di `PROOF.md` (commit `84e6253`).
- [x] Fix relayer veto vault discovery (`1..vaultCount` + Lookup Vault ID), empty live recovery safety default, dan mismatch icon + tambah unit test `11/11` (commit `d98417d`).
- [x] Hapus dead code (`hooks/use-mobile.ts`, `.eslintrc.json`), tambah `.nvmrc`, aktifkan strict ESLint di `next.config.ts` (commit `bc7f359`).
- [x] Tambah `scripts/verify.sh` (`14/14 checks passed` tanpa install), `scripts/check-hygiene.mjs`, dan `.github/workflows/verify.yml` CI (commit `f166b48`).
- [x] Polish final `README.md` (*Verify It Yourself*, *Codemap*, CI badge), `docs/DESIGN.md`, dan `AI_USAGE.md`; seluruh cek final lolos.

## Tugas Azhar (manual)
Registrasi build.qorechain.io (GitHub, X, QoreX), instal GitHub App QoreChain Build, buat project di build.qorechain.io/projects/new (Quantum Pass), rekam video <= 3 menit, cover image, repo tetap public sebelum deadline.

## Log
| Waktu UTC | Step | Bukti |
| --- | --- | --- |
| 12:05 | Fase 0 | lihat checklist di atas |
