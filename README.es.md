# Mirton — inmobiliaria y alquiler

[English](README.md) · [Português](README.pt-BR.md)

Inmobiliaria sin planillas: inmuebles y personas con foto,
contratos con reajuste IGP-M/IPCA, cobro de alquiler, repasse al propietario,
inspección, mantenimiento, embudo de alquiler e informe de cartera.

![Landing plano de la cartera de Mirton](capturas/landing-1440.png)
![Landing de Mirton en el celular](capturas/landing-390.png)
![Inicio de Mirton](capturas/inicio-1440.png)
![Inmuebles de Mirton](capturas/imoveis-1440.png)
![Mirton en el celular](capturas/inicio-390.png)

## Identidad visual

**Concepto — "El plano de la cartera":** Mirton declaraba originalmente una carcasa neutra enterprise (`#F7F8FA`, Inter, filete teal `#0F766E` fino e ícono de plano), en colisión visual con sistemas vecinos de alquiler. La divergencia se resolvió promoviendo el azul petróleo y el plano arquitectónico a identidad real:

- **Paleta:** azul petróleo profundo `#083F3E` en la landing y el rail de navegación, líneas/puertas/cotas en marfil `#F2EBD9`, fondo marfil cálido claro `#F4EFE4` en la aplicación y naranja quemado contenido `#E86A33` (con texto `#051F1E` en contraste AA) para la acción y el estado activo.
- **Tipografía:** `Archivo Variable` para títulos técnicos, etiquetas de ambiente en mayúsculas espaciadas y cifras tabulares.
- **Landing y animación-firma:** plano de los 5 ambientes reales del alquiler (Captación/Visita, Contrato, Alquiler, Repasse, Inspección/Mantenimiento), puertas que giran en arco de forma reversible al hacer clic o desplazarse, prueba interactiva con datos de demostración rotulados y composición vertical propia en `390px`.
- **Aplicación:** rail estrecho petróleo de 76px (y barra inferior móvil) con íconos marfil y activo naranja, sello de plano en la cabecera y tablas con líneas de cota.

## Funcionalidades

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

## Cómo ejecutar

```bash
npm ci
npm run build
PIX_KEY=inmobiliaria@ejemplo.com npm start   # http://localhost:4173
```

La configuración es solo por variables de entorno (ver `.env.example`):
`PIX_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
`MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `SMTP_HOST`,
`SMTP_FROM`, `APP_URL`, `MIRTON_DB`. Sin proveedor configurado, el cobro
devuelve un error claro — no existe modo demostración. La recuperación de
contraseña envía correo real por SMTP.

## Verificación

```bash
npm run check     # tipos (servidor + Svelte), lint, formato
npm test          # unidad + integración de la API
npm run test:e2e  # flujo completo de alquiler en Chromium
npm run screenshots
```

## Deploy

Compilar, definir las variables anteriores y ejecutar `node dist/main.js` detrás
del proxy inverso, con volumen persistente para `MIRTON_DB`. Apuntar los
webhooks de Stripe y Mercado Pago a `/api/webhooks/stripe` y
`/api/webhooks/mercadopago`; las firmas se verifican.
