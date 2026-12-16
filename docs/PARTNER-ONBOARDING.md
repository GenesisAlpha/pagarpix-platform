# Partner onboarding — public technical briefing
16/12/2026 · proposed pilot; not a representation of authorization, active financial service or a signed partnership.
 
## Eulen / Pix2DePix discussion
AtlasCore is a technology infrastructure for payment orchestration, reconciliation and governed intelligence. PagarPix.org and DePix.Center are independent pilot clients. Starting use case: eligible, verified Brazilian charities receiving donations with disclosed destination and fees; if approved, PIX deposits settle to institution-controlled Liquid address, rather than a pooled platform wallet. Confirm directly whether such use is supported, entities/countries accepted and what contract is needed. Alternative: existing institution-controlled Pix account through a duly approved PSP; no unapproved intermediary.
 
Request onboarding instructions for KYB/ownership and contacts; acceptable use and beneficiary categories; whether partner permits identified third-party beneficiary flows and direct settlement; required payer/recipient identification; environment availability; credentials and scopes; quotes, limits and fees; webhook/retry/reconciliation/MED requirements; privacy, complaints, support and incident obligations. Confirm approval before starting financial traffic.
 
Official technical references: https://docs.eulen.app/ ; https://docs.eulen.app/authentication-781855m0 ; https://docs.eulen.app/-webhook-849106m0 ; https://docs.eulen.app/withdraw-25979382e0 . As of review, API authentication uses client credentials with short-lived JWT; payout Pix key ownership must match beneficiary identity; MED notifications and held states must be handled. Never put client secrets or personal identifiers in public repos. API access alone is not approval for a particular business model.
 
## Private KYB package (owner prepares through partner's secure channel)
Actual entity name/registration/country, corporate ownership and representatives, authorized contacts, institutional domains, product stage, intended categories and volumes (actual estimates), flow of funds and custody boundaries, provider responsibilities, verification, AML/sanctions, fees, refund/MED, privacy, data access, support, reconciliation, limits, incident/continuity and technical deployment evidence. Do not invent licenses, performance metrics or partner relationships.
 
Brazil: BCB Resolutions 519/520/521 and applicable updates should be evaluated by qualified counsel and providers for the actual operation: https://www.bcb.gov.br/detalhenoticia/20918/nota . Technology-only positioning is not a blanket exemption.
