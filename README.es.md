# Mirton — inmobiliaria y alquiler

[English](README.md) · [Português](README.pt-BR.md)

Inmobiliaria sin planillas: inmuebles y personas con foto,
contratos con reajuste IGP-M/IPCA, cobro de alquiler, repasse al propietario,
inspección, mantenimiento, embudo de alquiler e informe de cartera.

![Landing de Mirton](capturas/landing-1440.png)
![Tablero de llaves split-flap](capturas/landing-quadro-1440.png)
![Prueba de cartera](capturas/landing-prova-1440.png)
![Entrar](capturas/login-1440.png)
![Inicio de Mirton](capturas/inicio-1440.png)
![Contratos](capturas/contratos-1440.png)
![Inspecciones](capturas/vistorias-1440.png)
![Landing en el celular](capturas/landing-390.png)
![Inicio en el celular](capturas/inicio-390.png)

## Identidad visual

**Concepto — "La pared de galería":** pared blanca, piezas enmarcadas y un único acento cálido.

- **Paleta:** tinta `#211A16`, terracota `#B75928` (solo acción primaria, elemento activo y destaque puntual), blanco `#FFFFFF`, piedra clara `#F5F1EC`, línea fina `#E3DAD0`.
- **Tipografía:** Montserrat Variable (display ligero y monumental) y Public Sans Variable (interfaz, cifras tabulares).
- **Marca:** `MapPinHouse` (lucide) en cuadrado terracota con esquina cortada; el mismo dibujo en el favicon (`web/public/favicon.svg`).
- **Navegación:** masthead editorial claro (destinos en texto, búsqueda global, acción primaria contextual, banderas, cuenta) y barra de migas (inmobiliaria / pantalla / excepciones del día). En el celular: masthead compacto y barra inferior con Más.
- **Landing:** wordmark monumental, foto real enmarcada de una fachada residencial con luz natural (Jan van der Wolf / Pexels, integrada en el repositorio; créditos en `web/src/assets/photos/CREDITOS.md`), tablero de llaves split-flap (Captación, Contrato, Alquiler, Transferencia), franja de barrios que acelera con el scroll, prueba interactiva con las mismas reglas del servidor y tres piezas que se asientan en la pared. Todo queda estático con `prefers-reduced-motion`.

## Funcionalidades

- **Ciclo del contrato**: firmar, reajustar, **renovar** (nuevo fin y reajuste opcional), **finalizar** o **cancelar** (los cobros futuros sin pago se cancelan y el inmueble vuelve a estar disponible).
- **Recibo** de cada alquiler con pago (página imprimible) y cancelación de cobro con confirmación.
- **Inspecciones** programadas, **reprogramadas**, concluidas (exige al menos un ítem) o canceladas; avisos abiertos, iniciados, concluidos o cancelados.
- **Exportación**: CSV por área (inmuebles, personas, contratos, alquileres, transferencias; separador punto y coma, abre en Excel) y copia JSON completa de la inmobiliaria.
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

## Producción

- Definir `APP_URL` con la dirección pública `https://`: la cookie de sesión pasa a `Secure`.
- `MIRTON_DB` debe apuntar a un volumen persistente; copia de seguridad con la exportación JSON o copiando el archivo SQLite.
- Configurar `PIX_KEY`, SMTP (`SMTP_*`, obligatorio para recuperar contraseña) y, si se desea, las variables de Stripe y Mercado Pago de `.env.example`.
- El servidor no tiene seed de demostración. `npm run screenshots` llena una base descartable en `/tmp` por la API pública y nunca toca `MIRTON_DB`.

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
