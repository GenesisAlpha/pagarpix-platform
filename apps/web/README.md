# PagarPix — AtlasCore Experience V1.0

Public presentation release approved on 2026-12-20. The approved scope is the visual product experience, not an operational financial service.

## Routes
- / — landing page
- /login/ — sign-in preview
- /registo/ — registration preview
- /recuperar/ — access recovery preview
- /app/ — interactive demonstrative dashboard

No authentication, real balances, wallet connections, provider calls, charges, QR codes or fund movement. Authentication fields disabled intentionally. No user data storage. DePiX's sample conversion uses integer cents and session-memory simulation. The public experience remains noindex until live service is approved.

## Build
`npm test && npm run build` — Node 24, dependency-free runtime, output `dist`. Existing earlier demo files remain in the repository and the legacy UI is available as `/legacy.html` where applicable.

## Visual system
Original generated hero artwork based on owner-approved own-design reference, optimized WebP; local Inter font (OFL); responsive HTML/CSS with custom metallic marks, glass panels, spotlight edge lighting inspired by React Bits Magic Bento and SpotlightCard, specular buttons, Canvas motion, visibility and reduced-motion handling. No third-party runtime scripts; native DOM chosen to preserve deployed static app architecture. Remotion/HyperFrames are not runtime dependencies. The hero artwork is a pre-rendered 3D image with live animation, not a real-time 3D mesh.

Official architecture: https://github.com/AtlasGlobal-Tech/atlascore-docs . Integration must use approved AtlasCore/Atlas ID contracts and tenant-scoped server-side auth. The deployed UI is not evidence of operational backend readiness.
