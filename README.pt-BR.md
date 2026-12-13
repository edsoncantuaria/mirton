# Alvra — imobiliária e locação

[English](README.md) · [Español](README.es.md)

Eu administro a minha imobiliária sem planilha: imóveis e pessoas com foto,
contratos com reajuste IGP-M/IPCA, cobrança de aluguel, repasse ao
proprietário, vistoria, manutenção, funil de locação e relatório de carteira.

![Início da Alvra](capturas/inicio-1440.png)
![Imóveis da Alvra](capturas/imoveis-1440.png)
![Alvra no celular](capturas/inicio-390.png)

## O que eu faço na Alvra

- **Imóveis** com fotos, características, condomínio, IPTU, proprietário e
  controle de vacância.
- **Proprietários e inquilinos** com foto, documento e chave Pix do repasse.
- **Contratos** com garantia, caução, dia de vencimento e reajuste pelo
  percentual IGP-M/IPCA informado, com histórico.
- **Cobrança de aluguel** gerada dos contratos vigentes, com multa e juros
  pro-rata, pagamento parcial e 1 a 12 vezes por Pix copia-e-cola, Stripe ou
  Mercado Pago.
- **Repasse ao proprietário** com taxa de administração e descontos, marcado
  como pago na chave Pix do dono.
- **Vistorias** de entrada, saída e periódicas com itens, estado e fotos;
  **chamados de manutenção** com foto, prioridade e custo.
- **Funil de locação**: interessados, visitas agendadas e propostas que viram
  contrato.
- **Relatório de carteira**: ocupação, vacância, receita esperada/recebida,
  inadimplência, repasses e taxa de administração.
- **Planos** com limite de imóveis/contratos (Essencial 25/30, Profissional
  120/150, Carteira 500/600), pagos por Pix, Stripe ou Mercado Pago.
- Interface em português, inglês e espanhol.

## Stack

Svelte 5 + Vite (web), Hono + TypeScript + `node:sqlite` (API), Vitest e
Playwright. Node 24 pinado na CI.

## Eu rodo

```bash
npm ci
npm run build
PIX_KEY=imobiliaria@exemplo.com.br npm start   # http://localhost:4173
```

A configuração é só por variáveis de ambiente (veja `.env.example`):
`PIX_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
`MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `SMTP_HOST`,
`SMTP_FROM`, `APP_URL`, `ALVRA_DB`. Sem provedor configurado, a cobrança
retorna erro claro — não existe modo demonstração. A recuperação de senha
envia e-mail real por SMTP.

## Eu confiro

```bash
npm run check     # tipos (servidor + Svelte), lint, formato
npm test          # unidade + integração da API
npm run test:e2e  # fluxo completo de locação no Chromium
npm run screenshots
```

## Deploy

Eu compilo, defino as variáveis acima e rodo `node dist/main.js` atrás do meu
proxy reverso, com volume persistente para `ALVRA_DB`. Aponto os webhooks da
Stripe e do Mercado Pago para `/api/webhooks/stripe` e
`/api/webhooks/mercadopago`; as assinaturas são verificadas.
