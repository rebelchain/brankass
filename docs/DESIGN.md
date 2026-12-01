# Brankass Design System (Architectural Post-Quantum Vault)

Brankass pairs a calm, warm Swiss-editorial visual language with bespoke architectural bank-vault illustrations—rejecting dark neon "cyber-slop" in favor of crisp daylight legibility, serif/sans editorial hierarchy, and high-trust financial clarity.

---

## 1. Color Tokens

| Token | Hex | Role |
| --- | --- | --- |
| Peach Ground | `#F8E6DD` | Page canvas framing the split landing hero and workspace header perimeter |
| Warm Paper | `#FAF9F5` | Primary surface for right editorial column, workspace cards, and forms |
| Deep Ink | `#151615` | Primary headings, balances, and high-contrast text |
| Soft Ink | `#696C64` | Body prose, technical subtitles, and secondary metadata |
| Muted Stone | `#C3C4C1` | Hairline rules, disabled cues, and tertiary labels |
| Coral Primary CTA | `#FA7F62` | Primary action buttons (`Open a vault`, `Create Vault`, `Deploy Vault Contract`) |
| Coral Highlight | `#FE8A70` | Featured accent cards (Veto protection status card, warm visual anchors) |
| Terracotta Alert | `#E5714D` | Destructive / emergency veto actions and warning states |
| Deep Forest | `#2C3426` | High-authority cryptographic card surface (ML-DSA-87 key card, dark vault summary) |
| Sage Surface | `#EFF2E9` | Subtle tinted surface for readiness states, code tags, and verified banners |

---

## 2. Typography

- **UI & Primary Headlines**: `Instrument Sans` (`--font-instrument-sans`) — clean geometric readability with tight display tracking (`-0.025em` to `-0.03em`).
- **Editorial Accent**: `Instrument Serif Italic` (`--font-instrument-serif`) — reserved exclusively for signature brand phrases (*"quantum custody"*, *"Brankass"*, and hero focal emphasis).
- **Cryptographic Data & Timers**: `JetBrains Mono` (`--font-jetbrains-mono`) with `tabular-nums` — used for addresses, `keccak256` pubkey hashes, tx hashes, gas readouts, and live countdown timers so digits never jitter.

---

## 3. Layout Architecture

### Landing Page (`/`) — Split Editorial Hero
- **Single-viewport composition** framed on `#F8E6DD` peach ground with an editorial 2-column split:
  - **Left (~46% width)**: Tall rounded architectural post-quantum bank vault chamber illustration (`public/images/brankass-vault-hero.jpg`) overlaid with stacked, calm floating Brankass vault preview cards (Coral Protected Vaults card, Warm Paper Dead Man's Switch countdown card, Deep Forest Quantum Shield `0x…0a01 · 0x…0a02` card) and an editorial bottom-left signature watermark.
  - **Right (~54% width)**: Warm Paper `#FAF9F5` column containing a minimal header, 3-line sans + serif italic headline, concise lede, single primary coral CTA (`Open a vault` → `/app`), and two quiet technical facts anchored at the base.

### Workspace (`/app`) — 3-Zone Top Bar & Asymmetric 2-Column Grid
- **Top Bar Contract (3 zones)**:
  1. Left: Brankass wordmark (returns to `/`) + clean mode segmented switch (`Sandbox` / `Live Diana 9800`).
  2. Center: Live network & contract address indicator (zero static pill clutter).
  3. Right: Primary QoreX wallet action (`Connect QoreX` or connected truncated `0x` address + balance).
- **Main Canvas**:
  - **Quantum Readiness Bar**: Always-visible strip showing PQC Key (`0x...0a02`), Proof of Possession (`v3.2.4`), EVM Authorisation Window status, **Hybrid Check-In (ML-DSA-87)** CTA, and 1-click **Deploy Vault Contract** action.
  - **Left Column**: Vault ledger & live countdown inspector (`TIMELOCK` / `DEADMAN` actions: Heartbeat, Claim, Owner Cancel).
  - **Right Column**: Tabbed operational panel (`New Vault` form with inline ML-DSA-87 veto key generator + `Emergency Veto` offline signing & relayer execution console).

---

## 4. Visual Hygiene & Motion

- **Zero static pill spam**: Metadata uses clean typographic hierarchy, hairline dividers, and color-coded text markers rather than wrapping every tag in rounded pills.
- **Single-elevation discipline**: Flat warm surfaces separated by 1px borders (`rgba(21, 22, 21, 0.08)`) and crisp shadows only on floating hero preview cards.
- **Respectful motion**: Subtle entrance transitions powered by `motion/react` that respect `prefers-reduced-motion`.
