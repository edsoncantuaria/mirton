# Alvra — inmobiliaria y alquiler

[English](README.md) · [Português](README.pt-BR.md)

Administro mi inmobiliaria sin planillas: inmuebles y personas con foto,
contratos con reajuste IGP-M/IPCA, cobro de alquiler, repasse al propietario,
inspección, mantenimiento, embudo de alquiler e informe de cartera.

![Inicio de Alvra](capturas/inicio-1440.png)
![Inmuebles de Alvra](capturas/imoveis-1440.png)
![Alvra en el celular](capturas/inicio-390.png)

## Qué hago en Alvra

- **Inmuebles** con fotos, características, condominio, impuesto,
  propietario y control de vacancia.
- **Propietarios e inquilinos** con foto, documento y clave Pix del repasse.
- **Contratos** con garantía, depósito, día de vencimiento y reajuste por el
  porcentaje IGP-M/IPCA informado, con historial.
- **Cobro de alquiler** generado desde los contratos vigentes, con multa e
  interés pro-rata, pago parcial y 1 a 12 cuotas por Pix, Stripe o Mercado
  Pago.
- **Repasse al propietario** con tasa de administración y descuentos, marcado
  como pagado a la clave Pix del dueño.
- **Inspecciones** de entrada, salida y periódicas con ítems, estado y fotos;
  **solicitudes de mantenimiento** con foto, prioridad y costo.
- **Embudo de alquiler**: interesados, visitas agendadas y propuestas que se
  convierten en contrato.
- **Informe de cartera**: ocupación, vacancia, ingresos esperados/recibidos,
  morosidad, repasses y tasa de administración.
- **Planes** con límite de inmuebles/contratos (Esencial 25/30, Profesional
  120/150, Cartera 500/600), pagados por Pix, Stripe o Mercado Pago.
- Interfaz en portugués, inglés y español.

## Stack

Svelte 5 + Vite (web), Hono + TypeScript + `node:sqlite` (API), Vitest y
Playwright. Node 24 fijado en CI.

## Lo ejecuto

```bash
npm ci
npm run build
PIX_KEY=inmobiliaria@ejemplo.com npm start   # http://localhost:4173
```

La configuración es solo por variables de entorno (ver `.env.example`):
`PIX_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
`MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `SMTP_HOST`,
`SMTP_FROM`, `APP_URL`, `ALVRA_DB`. Sin proveedor configurado, el cobro
devuelve un error claro — no existe modo demostración. La recuperación de
contraseña envía correo real por SMTP.

## Lo verifico

```bash
npm run check     # tipos (servidor + Svelte), lint, formato
npm test          # unidad + integración de la API
npm run test:e2e  # flujo completo de alquiler en Chromium
npm run screenshots
```

## Deploy

Compilo, defino las variables anteriores y ejecuto `node dist/main.js` detrás
de mi proxy inverso, con volumen persistente para `ALVRA_DB`. Apunto los
webhooks de Stripe y Mercado Pago a `/api/webhooks/stripe` y
`/api/webhooks/mercadopago`; las firmas se verifican.
