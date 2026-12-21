# Mirton — real estate agency and leasing

[Português](README.pt-BR.md) · [Español](README.es.md)

Real estate agency without spreadsheets: properties and people with
photos, leases with IGP-M/IPCA adjustment, rent collection, owner payout,
inspections, maintenance, leasing funnel and portfolio report.

The home opens with exceptions only and one portfolio call to action; navigation has six primary sections plus More, global search in the header, account in a menu and actionable toasts.

![Mirton landing](capturas/landing-1440.png)
![Key board with split-flap](capturas/landing-quadro-1440.png)
![Portfolio proof](capturas/landing-prova-1440.png)
![Sign in](capturas/login-1440.png)
![Mirton home](capturas/inicio-1440.png)
![Contracts](capturas/contratos-1440.png)
![Inspections](capturas/vistorias-1440.png)
![Landing mobile](capturas/landing-390.png)
![Mobile home](capturas/inicio-390.png)

## Visual identity

**Concept — "The gallery wall":** white wall, framed pieces, one warm accent.

- **Palette:** ink `#211A16`, terracotta `#B75928` (primary action, active item and punctual highlight only), white `#FFFFFF`, light stone `#F5F1EC`, hairline `#E3DAD0`.
- **Typography:** Montserrat Variable (light, monumental display) and Public Sans Variable (interface, tabular figures).
- **Mark:** `MapPinHouse` (lucide) in a terracotta square with a cut corner; same drawing in the favicon (`web/public/favicon.svg`).
- **Navigation:** light editorial masthead (destinations as text, global search, contextual primary action, flags, account) plus a breadcrumb bar (agency / screen / exceptions of the day). Mobile: compact masthead and bottom bar with More.
- **Landing:** monumental wordmark, a framed real photograph of a residential facade in natural light (Jan van der Wolf / Pexels, embedded in the repository; photo credits in `web/src/assets/photos/CREDITOS.md`), split-flap key board (Sourcing, Contract, Rent, Payout), neighbourhood strip that speeds up with scrolling, an interactive portfolio proof that uses the same rules as the server, and three pieces that settle on the wall. Everything is static under `prefers-reduced-motion`.

## Features

- **Lease lifecycle**: sign, adjust, **renew** (new end date plus optional adjustment), **end** or **cancel** (future unpaid charges are cancelled, the property becomes available).
- **Receipt** for every rent with a payment (printable page) and charge cancellation with confirmation.
- **Inspections** scheduled, **rescheduled**, completed (requires at least one item) or cancelled; tickets opened, started, completed or cancelled.
- **Export**: CSV per area (properties, people, leases, rents, payouts; semicolon separated, opens in Excel) and a full JSON backup of the agency.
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

## Production

- Set `APP_URL` to the public `https://` address: the session cookie becomes `Secure`.
- `MIRTON_DB` must point to a persistent volume; back it up with the JSON export or by copying the SQLite file.
- Configure `PIX_KEY`, SMTP (`SMTP_*`, required for password recovery) and, optionally, Stripe and Mercado Pago variables from `.env.example`.
- There is no demo seed in the server. `npm run screenshots` fills a throwaway database in `/tmp` through the public API and never touches `MIRTON_DB`.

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
`SMTP_FROM`, `APP_URL`, `MIRTON_DB`. Without a configured provider, charging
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
your reverse proxy with a persistent volume for `MIRTON_DB`. Point Stripe and
Mercado Pago webhooks to `/api/webhooks/stripe` and
`/api/webhooks/mercadopago`; signatures are verified.

## Ecosystem

Complete on its own. Declared integration, where a real flow exists: a lead
captured in the conversation hub (Ostiva) enters the funnel here and becomes
a visit, proposal and lease (`lead.criado`, `proposta.aceita`); rent charge
events leave as signed webhooks through the webhook bus (Nuncia), for
example `cobranca.paga`. Today the product is connectable through its HTTP
API and signed payment webhooks; the sibling connector is not implemented
yet and no screen depends on it.
