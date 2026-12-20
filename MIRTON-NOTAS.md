# Mirton — renovação 4/42 (Alvra → Mirton)

Branch `renovacao-mirton-wip`. Sem push, sem deploy, sem gasto.

## Diagnóstico
- O WIP (930363f) estava em estado misto: código/UI em Inter + shell enterprise com rail lateral; docs e `projeto.json` ainda descreviam a planta petróleo/Archivo; e2e apontava para uma landing de planta que não existia no código (falharia).
- Direção antiga (rail petróleo, planta, marinho) descartada por convergência. Inter removido (Archivo já não estava nas dependências).
- Lacunas de jornada achadas e corrigidas: sem renovar/encerrar/cancelar contrato, sem recibo, vistoria sem agendar/remarcar/cancelar, chamado sem ação rápida, sem exportação/backup, sem vazio guiado, cookie sem `Secure` em https, cancelar cobrança sem confirmação.

## Referências novas (fonte a fonte)
| Referência | Como foi usada |
|---|---|
| Refero Styles "Aker" (parede de galeria, acento terracota) | Princípio: parede branca, peças emolduradas, um acento terracota, display leve monumental, hairlines, texto+seta. Tokens do pedido (#211A16, #B75928, #F5F1EC, #E3DAD0). Sem copiar marca/foto: fachada SVG própria. |
| React Bits SplitFlapText + ScrollVelocity | Só o conceito. `landing/SplitFlap.svelte` (células que percorrem o alfabeto, 120 ms/quadro) e `landing/Strip.svelte` (faixa de bairros com deriva + impulso limitado pela velocidade de rolagem). Código próprio, sem dependência. Estático com reduced-motion. |
| Scrolltide | **Não encontrado**: busca pública não indexou o nome. Usado o padrão público "parede que assenta/cortina que revela" (Motion "curtain reveal", Framer "Scroll Reveal Grid"): `landing/reveal.ts` + `Gallery.svelte` (peças penduradas assimétricas, translateY+opacity). Diferente de Fluxora/SELENE/WINDROSE/Glacier. Pendência: Edson confirmar a referência exata. |
| Navbar Gallery (Breadcrumbs/Search Bar) | `Masthead.svelte` + sub-barra breadcrumb em `App.svelte`. |
| Landingfolio | **Não acessível** pela busca. Categoria adotada: Finance/Property proof (Landingi "landing pages in finance" como apoio): a prova do produto é a peça central (`Proof.svelte`), um campo de entrada. Pendência: conferir exemplo exato no site. |
| CTA Gallery (Navigation) | CTA verbo+objeto único por tela no masthead; secundário texto+seta (`.btn-text`); primário terracota, branco sobre #B75928 = 4,7:1 (AA). |

## Validação de navegação
Masthead claro (marca, destinos em texto, busca global, CTA contextual, bandeiras, conta) + breadcrumb "Imobiliária / tela / exceções do dia". Justificativa: carteira larga, fotos e tabelas pedem largura total; breadcrumb orienta imóvel → contrato → cobrança. Difere de rail sálvia (Velmia), barra grafite segmentada (Vekaro) e índice de prédio (Habora). Mobile: masthead compacto (busca em ícone, CTA em "+") e barra inferior com Mais.

## Fingerprint (projeto.json) — 6/6 distintas
Layout parede assimétrica de peças emolduradas · Montserrat 300 + Public Sans · branco/pedra + terracota · raio 2px e moldura hairline com anel · masthead + breadcrumb · peças assentam + split-flap + faixa por velocidade. (`_padrao/fingerprints.md` é compartilhado e não foi editado.)

## Ícone
`MapPinHouse` existe no lucide-svelte 1.0.1. Quadrado terracota com canto cortado (clip-path), ícone branco: `ui/Logo.svelte`; favicon `web/public/favicon.svg` (mesmo desenho, polígono equivalente); landing, login, masthead, README.

## Matriz de funcionalidades e cobertura
| Área | Funcionalidade | Cobertura |
|---|---|---|
| Cadastro | imóvel (foto), proprietário, inquilino | mirton.test, journey.test, e2e 1 |
| Contrato | criar, reajustar, **renovar**, **encerrar**, **cancelar** | journey.test, e2e 3 |
| Aluguel | gerar, cobrar 1–12x parcial, pagar parcial, **recibo**, cancelar cobrança, inadimplência | mirton.test, journey.test |
| Repasse | gerar (recebido − taxa), ajustar, pagar | mirton.test, journey.test |
| Vistoria | **agendar, remarcar, cancelar**, concluir (exige item), itens/fotos | journey.test, e2e 3 |
| Manutenção | abrir, **iniciar, concluir, cancelar** | journey.test |
| Funil | avançar, perder, converter em contrato | mirton.test |
| Conta | login, registro, recuperação, relogar persiste, isolamento | mirton.test, journey.test |
| Dados | **CSV por área, backup JSON** | journey.test, e2e 3 |
| Landing | split-flap, prova com regra real, sem overflow/erros 1440/390 | proof-parity.test, e2e 2 |

## Checklist sistêmico
- Jornada landing → cadastro → vazio guiado ("Primeiros passos" na Início) → operação → cobrança → repasse → relatório/exportação → conta/plano/sair: ok (e2e 1 e 3; vazio guiado verificado no e2e 3).
- Imóvel+pessoas criados no fluxo aparecem em contrato, aluguel, repasse, vistoria e manutenção: `journey.test` (um único cenário encadeado, sem seed).
- Contrato criar→reajuste→renovar→encerrar/cancelar: ok; cancelar cancela só cobranças abertas, sem pagamento e a vencer.
- Aluguel parcial, recibo, cancelamento, inadimplência (`asOf`): ok. Repasse reflete recebido−taxa: ok.
- Relogar persiste e contas isoladas (404 em recibo/renovar de outra conta, backup vazio, 401 sem cookie): ok.
- Erro recupera sem perder o digitado: FormModal existente mantém os valores e mostra a mensagem (vistoria sem item, e2e 3).
- Mobile 390: tarefas principais por masthead compacto + barra inferior; tabelas largas rolam dentro do contêiner (limitação conhecida: coluna de valores exige rolagem horizontal em Aluguéis).
- Env de produção documentada (README "Production", `.env.example`); seed/demo: o servidor não tem seed, `npm run screenshots` usa banco em `/tmp`.
- Zero UI nativa: sem alert/confirm/prompt/`<select>`; único `input type=file` fica escondido atrás do PhotoField próprio.

## QA exato (rodado em 2026-12-20)
- `npm run check`: tsc, svelte-check (0 erros/0 avisos), eslint, prettier — verde.
- `npm test`: 3 arquivos, 19 testes — verde (15 originais intactos + 2 jornada + 2 paridade).
- `npm run build` — verde. `npm run test:e2e`: 3/3 — verde.
- `npm run screenshots`: 20 capturas em `capturas/` (1440, 1024 e 390), todas olhadas (hero, quadro, prova, galeria, login, início, imóveis, contratos, vistorias, mobile).
- `grep -ri alvra`: só `MIRTON-PROMPT.txt` (instrução original) e `projeto.json` (comparação de fingerprint, não visível); nenhum resíduo na UI/README.

## Arquivos
Novos: `src/routes-lifecycle.ts`, `src/routes-export.ts`, `web/src/Masthead.svelte`, `web/src/cta.svelte.ts`, `web/src/landing/*` (SplitFlap, KeyBoard, Strip, Proof, Gallery, Plans, proof.ts, reveal.ts), `web/public/favicon.svg`, `test/helpers.ts`, `test/journey.test.ts`, `test/proof-parity.test.ts`. Reescritos: `Landing.svelte`, `Auth.svelte` (visual), `App.svelte` (shell), `styles.css` (tokens), READMEs, `projeto.json`. Removidos: `Rail.svelte`, `RESUMO-DIFERENCIACAO.md`, `@fontsource-variable/inter`.

## Pendências
- Confirmar Scrolltide e o exemplo Landingfolio (não acessíveis pela busca).
- Fotos do seed das capturas são ilustrações geradas localmente (sem foto real).
- Tabelas largas no celular ainda rolam na horizontal.
- Régua de beleza e portão Gemini não rodados nesta sessão.
- `MIRTON-PROMPT.txt` fica fora do commit.
