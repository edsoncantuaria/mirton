# Changelog

## Unreleased

- Accessibility and motion audit: consistent Escape layer stack (only the top layer closes), focus trap and focus return in dialogs, scroll lock with single scroll area per modal/drawer, `--ease-natural` token, GPU-only transitions, toast levels with dismiss and timer cleanup.
- Forms and selections: masked BR phone/CPF-CNPJ/CEP/time/money/percent inputs with validation, collapsible "Mais detalhes" sections, portal-positioned Select/DateField with empty-state creation CTA that opens nested forms and selects the created record, autofill of owner/rent/property on related fields.
- Product closure: edit/delete for prospects, visits and proposals; contract inspection link; property/person history; printable inspection report and payout statement; extra CSV exports; owner contact in payouts; busy guards everywhere.
- Honest states: loading screen, retryable error banner without logout on network failures (only 401 goes to sign in), filters/search per area and shared competence with stale-response discard.
- New visual identity ("gallery wall"): Montserrat + Public Sans, terracotta accent, masthead with breadcrumb, new landing (split-flap key board, scroll-velocity strip, interactive proof), new sign-in, MapPinHouse mark and favicon.
- Lease renewal, end and cancellation; inspections scheduled/rescheduled/cancelled; ticket status actions; rent receipt; CSV exports and JSON backup; guided empty state; `Secure` session cookie when `APP_URL` is https.

## 1.0.0 — 2026-12-13

- Real estate portfolio: properties, owners and tenants with photos, features and vacancy tracking.
- Leases with guarantee, deposit and adjustment by informed IGP-M/IPCA percentage with history.
- Rent generation from active leases, late fee plus pro-rata interest, partial receipts and charging by Pix copy-and-paste, Stripe and Mercado Pago in 1–12 installments with signed webhooks.
- Owner payout with management fee and deductions.
- Move-in/move-out/periodic inspections with items and photos; maintenance tickets with photo and cost.
- Leasing funnel with prospects, scheduled visits and proposals that convert into leases.
- Portfolio report with occupancy, vacancy, revenue, overdue rent and payouts.
- Plans with enforced property/lease limits; interface in pt-BR, English and Spanish.
