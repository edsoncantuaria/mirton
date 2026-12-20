# Mirton — imobiliária e locação

[English](README.md) · [Español](README.es.md)

Imobiliária sem planilha: imóveis e pessoas com foto,
contratos com reajuste IGP-M/IPCA, cobrança de aluguel, repasse ao
proprietário, vistoria, manutenção, funil de locação e relatório de carteira.

![Landing planta da carteira da Mirton](capturas/landing-1440.png)
![Landing da Mirton no celular](capturas/landing-390.png)
![Início da Mirton](capturas/inicio-1440.png)
![Imóveis da Mirton](capturas/imoveis-1440.png)
![Mirton no celular](capturas/inicio-390.png)

## Identidade visual

**Conceito — "A planta da carteira":** a Mirton declarava originalmente uma casca neutra enterprise (`#F7F8FA`, Inter, filete teal `#0F766E` fino e ícone de planta baixa), o que colidia visualmente com sistemas irmãos de locação. A divergência foi resolvida promovendo o petróleo e a planta baixa a identidade estrutural:

- **Paleta:** azul-petróleo profundo `#083F3E` no campo da landing e na faixa de navegação, linhas/portas/cotas em marfim `#F2EBD9`, fundo marfim quente claro `#F4EFE4` com superfícies `#FBF8F1` no app logado e laranja queimado contido `#E86A33` (com texto `#051F1E` em contraste AA nos botões) para ação e estado ativo.
- **Tipografia:** `Archivo Variable` para títulos técnicos, rótulos de cômodo e cabeçalhos em caixa alta espaçada, com números tabulares.
- **Landing e animação-assinatura:** planta baixa com os 5 cômodos reais da locação (Captação/Visita, Contrato, Aluguel, Repasse, Vistoria/Manutenção), portas que abrem em arco de forma reversível por clique ou rolagem, prova viva com dados de demonstração rotulados e composição vertical dedicada em `390px`.
- **App logado:** rail estreito petróleo de 76px (e barra inferior no celular) com ícones marfim e ativo laranja, selo planta no topo e tabelas com linhas de cota.

## Funcionalidades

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
