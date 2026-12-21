# AtlasWallet — app prototype · V0.3 (2026-12-18)

**SYNTHETIC UX / PREVIEW ONLY.** Standalone React + Vite presentation in an isolated directory; previous app and backend unchanged. All data, balances and transactions are fictitious. No network requests, account authentication, real address handling, payment initiation, QR, wallet creation/signing, provider calls, or ledger writes. Session-local state resets on reload. No client secrets. No production domain promotion.

## Run
```sh
cd apps/prototype
npm ci
npm test
npm run dev
npm run build
```
Default brand: AtlasWallet. Static output: dist/index.html (all JS and CSS inline). It can run offline. The shared presentation source contains three purely synthetic brand variants; build the other variants with `npm run build:all`. Browser smoke tests for the three variants: `npm run test:browser` (Linux with bundled Chromium).

## Evidence (2026-12-18)
- Four integer-cent calculation tests passed; example R$5.00 gross, R$1.09 illustrative fee, R$3.91 net. Rates and limits are demonstration assumptions, never provider contracts.
- All three builds passed; browser smoke tests at 1440×1000 and 390×844, checked initial UI, interactive flows, mobile navigation, horizontal overflow, browser errors and screenshot review.
- Wallet: receive reference, send simulated intent, sample portfolio, references, planned markets; DePiX: direction change, estimated local conversion, fictional destination and activity; PagarPix: synthetic merchant KPIs, charge, illustrative checkout and link references, integration scaffold.
- React Bits original SpotlightCard, StarBorder and GradientText from `sergiomonteiro-atlas/react-bits` source, copyright David Haz (2026). License included at src/bits/LICENSE-REACT-BITS.md; use as part of this application, not as a standalone component pack. Background effects are original CSS, not Lightfall or LaserFlow. Reduced motion supported.
- Lucide icons, React and Vite use their respective licenses. See package lock.
- Before public production: approved tenant auth, BFF/AtlasCore contracts, separation of product databases, server-calculated quotes, real provider capability checks, reconciliation, regulated/contractual review where applicable, accessibility and security QA. No financial capability is implied.

## V0.4 — Public entry
Landing, login and registration previews, and explicit `#/demo` route. No credentials collected or submitted; no real payment functionality. Lightfall and LaserFlow source from React Bits (license included), reduced-motion fallback and responsive layouts. Build with the existing product selector. Atlas ID is proposed, not integrated.
