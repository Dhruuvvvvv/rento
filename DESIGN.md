# DESIGN.md — Rento 2.0 Design System ("Tactile Field & Studio Ledger")

## 1. Visual Identity & Art Direction
Rento 2.0 combines the tactile editorial authority of a high-end camera & outdoor gear outfitter (Peak Design, Leica, Snow Peak) with the precision and transparency of a modern fintech ledger (Wise, Stripe).

### Explored Directions
1. **Direction A — Tactile Field & Studio Ledger (Selected)**: Warm mineral stone surfaces (`#F6F5F1`), deep spruce-teal authority (`#0B4F4A`), obsidian ink (`#111615`), and anodized vermilion-copper (`#D95D39`) accents, paired with `Bricolage Grotesque`, `Public Sans`, and `JetBrains Mono`.
2. **Direction B — Nordic Broadsheet**: Warm cream paper with serif display typography and newspaper hairline columns. Rejected because dense rental telemetry and multi-step booking calculators need grotesque geometric clarity rather than literary serif ornamentation.
3. **Direction C — Dark Mode Cyber-Rental**: Near-black canvas with neon teal glows. Rejected because daylight readability and high-trust peer-to-peer consumer transactions require warm, well-lit physical surface cues.

## 2. Color Tokens
| Token | Hex | Role |
| :--- | :--- | :--- |
| `--color-background` | `#F6F5F1` | Primary warm mineral stone canvas |
| `--color-surface` | `#FFFFFF` | Elevated cards, sheets, and interactive modules |
| `--color-muted` | `#ECEAE3` | Secondary wells, input backgrounds, subtle dividers |
| `--color-muted-foreground` | `#57605E` | Secondary body copy, metadata (≥5.2:1 contrast on stone) |
| `--color-foreground` | `#111615` | Primary obsidian-spruce ink |
| `--color-primary` | `#0B4F4A` | Deep Spruce Teal — primary brand action & trust anchor |
| `--color-primary-hover` | `#083B37` | Deepened spruce for pointer hover |
| `--color-secondary` | `#146B64` | Mid-tone teal for active highlights |
| `--color-accent` | `#D95D39` | Vermilion Copper — high-salience badges & key highlights |
| `--color-border` | `#DFDDD5` | 1px structural hairlines |
| `--color-success` | `#0D7A5F` | Verified KYC, available status, deposit refunded |
| `--color-warning` | `#B86B11` | Pending approval, deposit held in escrow |
| `--color-destructive` | `#C93B2B` | Cancellations, disputes, rejections |

## 3. Typography Scale
- **Display (`--font-display`: `Bricolage Grotesque`)**:
  - Hero Display: `clamp(2.5rem, 5vw, 4.25rem)`, line-height `1.04`, tracking `-0.03em`, weight `700`
  - Section H1/H2: `clamp(1.75rem, 3vw, 2.5rem)`, line-height `1.12`, tracking `-0.025em`, weight `600`
  - Card Title H3: `1.125rem` (`18px`), line-height `1.3`, tracking `-0.015em`, weight `600`
- **UI & Body (`--font-sans`: `Public Sans`)**:
  - Body Large: `1.0625rem` (`17px`), line-height `1.6`
  - Body Standard: `0.9375rem` (`15px`), line-height `1.55`
  - UI Label / Control: `0.875rem` (`14px`), weight `500`
- **Technical & Financial (`--font-mono`: `JetBrains Mono`)**:
  - Used strictly for ₹ INR pricing tables, security deposits, booking reference codes (`RNT-XXXXXX`), distances, and date ranges with `font-variant-numeric: tabular-nums`.

## 4. Motion & Interaction Specifications (Emil Kowalski Principles)
- **Easing Curves**:
  - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (entering elements, dropdowns, hover responses)
  - `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` (on-screen morphing, active tab indicators)
  - `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` (sheets, modals, drawers)
- **Durations**:
  - Button `:active` press (`scale(0.97)`): `140ms var(--ease-out)`
  - Popovers & Tooltips (`scale(0.95) -> scale(1)`): `160ms var(--ease-out)` with `transform-origin` anchored to trigger
  - Modals & Sheets: `220ms var(--ease-drawer)`
  - Staggered list entry: `40ms` per item (capped at `240ms` max total delay, never blocking interaction)
- **Accessibility & Performance**:
  - Only `transform` and `opacity` animated on UI elements; never `transition: all`.
  - Hover lift/zoom gated behind `@media (hover: hover) and (pointer: fine)`.
  - `@media (prefers-reduced-motion: reduce)` collapses all spatial motion to `150ms` opacity fades.

