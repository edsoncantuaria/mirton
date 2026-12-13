# Alvra — real estate agency and leasing

[Português](README.pt-BR.md) · [Español](README.es.md)

I run my real estate agency without spreadsheets: properties and people with
photos, leases with IGP-M/IPCA adjustment, rent collection, owner payout,
inspections, maintenance, leasing funnel and portfolio report.

The home opens with exceptions only and one portfolio call to action; navigation has six primary sections plus More, global search in the header, account in a menu and actionable toasts.

![Alvra home](capturas/inicio-1440.png)
![Alvra properties](capturas/imoveis-1440.png)
![Alvra mobile](capturas/inicio-390.png)

## What I do in Alvra

- **Properties** with photos, features, condo fee, property tax, owner and
  vacancy tracking.
- **Owners and tenants** with photos, documents and payout Pix key.
- **Leases** with guarantee, deposit, due day and adjustment by informed
  IGP-M/IPCA percentage, with history.
- **Rent collection** generated from active leases, with late fee and
  pro-rata interest, partial payment and 1–12 installments by Pix
  copy-and-paste, Stripe or Mercado Pago.
- **Owner payout** with management fee and deductions, marked paid to the
  owner's Pix key.
- **Inspections** (move-in, move-out, periodic) with items, condition and
  photos; **maintenance tickets** with photo, priority and cost.
- **Leasing funnel**: prospects, scheduled visits and proposals that become
  leases.
- **Portfolio report**: occupancy, vacancy, expected/received revenue,
  overdue rent, payouts and management fee.
- **Plans** with property/lease limits (Essential 25/30, Professional
  120/150, Portfolio 500/600), paid by Pix, Stripe or Mercado Pago.
- Interface in Portuguese, English and Spanish.

## Stack

Svelte 5 + Vite (web), Hono + TypeScript + `node:sqlite` (API), Vitest and
Playwright. Node 24 pinned in CI.

## Run

```bash
npm ci
npm run build
PIX_KEY=agency@example.com npm start   # http://localhost:4173
```

Configuration is by environment variables only (see `.env.example`):
`PIX_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
`MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `SMTP_HOST`,
`SMTP_FROM`, `APP_URL`, `ALVRA_DB`. Without a configured provider, charging
returns a clear error — there is no demo mode. Password recovery sends a
real email through SMTP.

## Verify

```bash
npm run check     # types (server + Svelte), lint, format
npm test          # unit + API integration
npm run test:e2e  # full leasing flow in Chromium
npm run screenshots
```

## Deploy

Build, set the environment variables above, run `node dist/main.js` behind
your reverse proxy with a persistent volume for `ALVRA_DB`. Point Stripe and
Mercado Pago webhooks to `/api/webhooks/stripe` and
`/api/webhooks/mercadopago`; signatures are verified.
