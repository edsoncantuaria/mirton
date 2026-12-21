# Mirton — imobiliária e locação

[English](README.md) · [Español](README.es.md)

Imobiliária sem planilha: imóveis e pessoas com foto,
contratos com reajuste IGP-M/IPCA, cobrança de aluguel, repasse ao
proprietário, vistoria, manutenção, funil de locação e relatório de carteira.

![Landing da Mirton](capturas/landing-1440.png)
![Quadro de chaves split-flap](capturas/landing-quadro-1440.png)
![Prova de carteira](capturas/landing-prova-1440.png)
![Entrar](capturas/login-1440.png)
![Início da Mirton](capturas/inicio-1440.png)
![Contratos](capturas/contratos-1440.png)
![Vistorias](capturas/vistorias-1440.png)
![Landing no celular](capturas/landing-390.png)
![Início no celular](capturas/inicio-390.png)

## Identidade visual

**Conceito — "A parede de galeria":** parede branca, peças emolduradas, um único acento quente.

- **Paleta:** tinta `#211A16`, terracota `#B75928` (só ação primária, item ativo e destaque pontual), branco `#FFFFFF`, pedra clara `#F5F1EC`, hairline `#E3DAD0`.
- **Tipografia:** Montserrat Variable (display leve e monumental) e Public Sans Variable (interface, números tabulares).
- **Marca:** `MapPinHouse` (lucide) em quadrado terracota com canto cortado; o mesmo desenho no favicon (`web/public/favicon.svg`).
- **Navegação:** masthead editorial claro (destinos em texto, busca global, ação primária contextual, bandeiras, conta) e barra de breadcrumb (imobiliária / tela / exceções do dia). No celular: masthead compacto e barra inferior com Mais.
- **Landing:** wordmark monumental, foto real emoldurada de fachada residencial em luz natural (Jan van der Wolf / Pexels, embutida no repositório; créditos em `web/src/assets/photos/CREDITOS.md`), quadro de chaves split-flap (Captação, Contrato, Aluguel, Repasse), faixa de bairros que acelera com a rolagem, prova interativa com as mesmas regras do servidor e três peças que assentam na parede. Tudo fica estático com `prefers-reduced-motion`.

## Funcionalidades

- **Ciclo do contrato**: assinar, reajustar, **renovar** (novo fim e reajuste opcional), **encerrar** ou **cancelar** (cobranças futuras sem pagamento são canceladas e o imóvel volta a ficar disponível).
- **Recibo** de todo aluguel com recebimento (página imprimível) e cancelamento de cobrança com confirmação.
- **Vistorias** agendadas, **remarcadas**, concluídas (exige ao menos um item) ou canceladas; chamados abertos, iniciados, concluídos ou cancelados.
- **Exportação**: CSV por área (imóveis, pessoas, contratos, aluguéis, repasses; separador ponto e vírgula, abre no Excel) e backup JSON completo da imobiliária.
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

## Produção

- Definir `APP_URL` com o endereço público `https://`: o cookie de sessão passa a `Secure`.
- `MIRTON_DB` precisa apontar para volume persistente; backup pela exportação JSON ou cópia do arquivo SQLite.
- Configurar `PIX_KEY`, SMTP (`SMTP_*`, obrigatório para recuperar senha) e, se quiser, as variáveis de Stripe e Mercado Pago do `.env.example`.
- O servidor não tem seed de demonstração. `npm run screenshots` preenche um banco descartável em `/tmp` pela API pública e nunca toca em `MIRTON_DB`.

## Stack

Svelte 5 + Vite (web), Hono + TypeScript + `node:sqlite` (API), Vitest e
Playwright. Node 24 pinado na CI.

## Como rodar

```bash
npm ci
npm run build
PIX_KEY=imobiliaria@exemplo.com.br npm start   # http://localhost:4173
```

A configuração é só por variáveis de ambiente (veja `.env.example`):
`PIX_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
`MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `SMTP_HOST`,
`SMTP_FROM`, `APP_URL`, `MIRTON_DB`. Sem provedor configurado, a cobrança
retorna erro claro — não existe modo demonstração. A recuperação de senha
envia e-mail real por SMTP.

## Como conferir

```bash
npm run check     # tipos (servidor + Svelte), lint, formato
npm test          # unidade + integração da API
npm run test:e2e  # fluxo completo de locação no Chromium
npm run screenshots
```

## Deploy

Compilar, definir as variáveis acima e rodar `node dist/main.js` atrás do
proxy reverso, com volume persistente para `MIRTON_DB`. Apontar os webhooks da
Stripe e do Mercado Pago para `/api/webhooks/stripe` e
`/api/webhooks/mercadopago`; as assinaturas são verificadas.
