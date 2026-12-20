# PagarPix.org

**Estado: Discovery — 13/12/2026**

Repositório canónico da iniciativa PagarPix.org, integrante do [Financial Ecosystem](https://github.com/GenesisAlpha/financial-ecosystem).

A criação deste repositório não ratifica um modelo de negócio ou uma arquitetura financeira. A proposta em avaliação é uma experiência simples de pagamentos e cobranças Pix para profissionais e pequenos negócios, sem duplicar XPAY ou PiXBrasil.

## Documentação
- [Dossier de Discovery](docs/DISCOVERY.md)
- [Decisões pendentes](docs/DECISION-GATES.md)
- [Instruções para agentes](AGENTS.md)
- [Dossier transversal PagarPix](https://github.com/GenesisAlpha/financial-ecosystem/blob/main/docs/portfolio/PAGARPIX.md)

## Estrutura futura (proposta)
Um monorepo com componentes implantáveis separadamente: apps/web, services/api (somente se necessário), packages/contracts, docs e infra. Não existem aplicações ou infraestrutura provisionadas neste checkpoint.

## Limites
Não criar DB, integrar providers, movimentar fundos, iniciar deploys ou assumir custódia antes da definição aprovada. Recuperar e avaliar eventuais versões anteriores e respectivos direitos de utilização. O repositório é público neste momento: não guardar informação operacional sensível, credenciais ou dados de clientes.

## AtlasCore Experience V1.0 — 2026-12-20
Visual presentation release authorized for the official public domain. See [apps/web](apps/web/README.md) for the landing, access screens, and interactive demonstration dashboard. No financial runtime, authentication, real balances or provider activation is authorized by this release. Canonical ecosystem documentation: https://github.com/AtlasGlobal-Tech/atlascore-docs .
