# Natal Solidário — piloto PagarPix / AC-005
16/12/2026 · UX sandbox · issue #1 · branch ac-005-natal-solidario-sandbox.

## Product boundary
PagarPix is an independent client of AtlasCore, in GenesisAlpha, not an internal module. AC-D08/09/10 remain unchanged. DePix.Center stays an independent specialized ramp client; wallet infrastructure is reusable and belongs in AtlasGlobal-Tech. No repo transfer is part of this scope.

## Authorized scope
Files: apps/web/index.html, style.css, domain.js, app.js, package.json, domain.test.js, vercel.json; .github/workflows/pagarpix-sandbox.yml; this document and docs/PARTNER-ONBOARDING.md. A static, synthetic browser journey for donation amounts and campaign setup. No provider integration, financial state, database, PII, real QR, collecting funds or credentials. No production domain changes. Existing discovery & decision gates preserved.
 
## Target release
Institution owner onboarding and verification; campaign (beneficiary identity, purpose, verified destination, quote/fees and support); payer guest checkout; AtlasCore tenant-scoped server adapter; approved partner collects Pix, sends funds to the verified institutional destination; authenticated status and reconciliation; receipts distinct from tax-deductible donation statements; refund/MED handling and support. No shared customer wallet, no server-held customer seed. BRAIN outage must not block the transaction engine. An external authorized wallet/destination can be used by an eligible beneficiary; AtlasWallet development is not a blocker for a separately approved direct-collection pilot.

## Release gates — all pending for actual funds
1. Contracting entity and beneficiary verified; confirm legal classification, KYB, payer identification, partner permission for fundraising and third-party beneficiaries.
2. Confirm actual financial route, rails, account ownership, settlement destination, fees, limits, AML/sanctions, reporting and privacy.
3. Approve contract: independent app/tenant/merchant/brand, server-only scoped credentials, separate data boundary, idempotency, verified webhooks, ledger and reconciliation.
4. Test synthetic checkout, sandbox provider, duplicate events, timeout/review/MED, reversals, isolation and audit. Do not assume provider supports sandbox.
5. Recorded human release authorization with rollback/kill switch; test small real amount only after permission and contractual gates. Public donation launch only after evidence.
 
## Preview locally
Run any static HTTP server from apps/web. Run node --test domain.test.js there. Preview must be clearly labeled demonstrative. No browser storage or external network requests.
