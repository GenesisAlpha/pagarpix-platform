# PagarPix — Product experience V2

- New app-only PWA shell, phone bottom navigation, desktop sidebar; existing landing hero and Atlas ID BFF retained.
- Local synthetic records only; no merchant API credentials, live funds, provider calls, payable QR or public payment link.
- Existing Atlas ID session checked read-only via same-origin /me; demo remains public and never treats authorization as financial access.
- Concierge is a deterministic navigation guide. IA model, WhatsApp automation, and financial tools are not connected; manual WhatsApp handoff reuses the existing public Brasil/Portugal contacts.
- Use existing approved product icon. Pix described in text until original Banco Central brand assets are approved and available.
- PWA install prompt supported where browser allows it; app-only service worker caches generic offline notice, never Auth/API data.
- See the PR for exact test and deployment evidence. No live activation.

## Coordinated P0 web release candidate
- Public application picker across the three canonical domains; sessions are still verified per origin, not SSO.
- DePiX includes native demo collection, receive, transfer, fixed/temporary link and Loja / Negócio views; choice of integrated/external wallet is informational only, with no wallet creation, signing, external address collection or real funds.
- Shared profile descriptions (Particular, Comerciante, Business), no assigned tiers/fees/limits or merchant API activation.
- Local Node 24 test suite and static build verified with original unchanged assets. Browser acceptance and Vercel production evidence remain separate. See AtlasGlobal-Tech/atlascore-docs PR #9; operating controls unchanged.
