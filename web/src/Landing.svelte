<script lang="ts">
  import { money } from "./ui";
  import Logo from "./ui/Logo.svelte";
  import Select from "./ui/Select.svelte";

  let {
    t,
    locale,
    setLocale,
    onEnter,
  }: {
    t: (s: string) => string;
    locale: string;
    setLocale: (l: string) => void;
    onEnter: (mode: "login" | "register") => void;
  } = $props();

  const sample = [
    {
      code: "AP-101",
      title: "Apartamento 2 quartos — Vila Mariana",
      tenant: "Marina Costa",
      rent: 320000,
      status: "Pago",
      dot: "ok",
    },
    {
      code: "CS-204",
      title: "Casa 3 quartos — Moema",
      tenant: "Rafael Almeida",
      rent: 650000,
      status: "Pago",
      dot: "ok",
    },
    {
      code: "SL-310",
      title: "Sala comercial — Paulista",
      tenant: "Studio Prisma",
      rent: 480000,
      status: "Vencido há 4 dias",
      dot: "err",
    },
    {
      code: "AP-118",
      title: "Apartamento 1 quarto — Pinheiros",
      tenant: "—",
      rent: 240000,
      status: "Disponível",
      dot: "accent",
    },
    {
      code: "GL-052",
      title: "Galpão 800 m² — Guarulhos",
      tenant: "Logprime",
      rent: 1890000,
      status: "Parcial",
      dot: "warn",
    },
  ];
  const features = [
    [
      "Meus imóveis com foto",
      "Eu cadastro imóveis com fotos, características, condomínio e IPTU, e vejo a vacância da carteira.",
    ],
    [
      "Contratos com reajuste",
      "Eu reajusto pelo IGP-M ou IPCA informado, com histórico do percentual aplicado.",
    ],
    [
      "Cobrança do aluguel",
      "Eu cobro por Pix copia-e-cola, Stripe ou Mercado Pago, em 1 a 12 vezes e com pagamento parcial.",
    ],
    [
      "Repasse ao proprietário",
      "Eu desconto a taxa de administração e os descontos, e marco o repasse pago na chave Pix do dono.",
    ],
    [
      "Vistoria e manutenção",
      "Eu registro vistoria de entrada e saída com itens e fotos, e acompanho chamados com custo.",
    ],
    [
      "Funil de locação",
      "Eu acompanho interessados, visitas agendadas e propostas até virar contrato.",
    ],
  ];
  const plans = [
    {
      name: "Essencial",
      price: 14900,
      detail: "Até 25 imóveis e 30 contratos ativos",
    },
    {
      name: "Profissional",
      price: 34900,
      detail: "Até 120 imóveis e 150 contratos ativos",
    },
    {
      name: "Carteira",
      price: 74900,
      detail: "Até 500 imóveis e 600 contratos ativos",
    },
  ];
</script>

<div class="landing">
  <header class="top">
    <div class="brand"><Logo size={24} /><strong>Alvra</strong></div>
    <div class="top-actions">
      <div class="locale">
        <Select
          value={locale}
          options={[
            { value: "pt-BR", label: "Português" },
            { value: "en", label: "English" },
            { value: "es", label: "Español" },
          ]}
          label={t("Idioma")}
          onchange={setLocale}
        />
      </div>
      <button class="btn btn-ghost" onclick={() => onEnter("login")}
        >{t("Eu entro")}</button
      >
      <button class="btn btn-primary" onclick={() => onEnter("register")}
        >{t("Eu crio a minha conta")}</button
      >
    </div>
  </header>

  <main>
    <section class="hero">
      <h1>{t("Eu administro a minha imobiliária sem planilha.")}</h1>
      <p>
        {t(
          "Imóveis, contratos, cobrança de aluguel, repasse ao proprietário, vistoria e funil de locação em uma carteira só — do anúncio ao repasse pago.",
        )}
      </p>
      <div class="hero-actions">
        <button class="btn btn-primary big" onclick={() => onEnter("register")}
          >{t("Eu começo a minha carteira")}</button
        >
        <button class="btn btn-ghost big" onclick={() => onEnter("login")}
          >{t("Eu já tenho conta")}</button
        >
      </div>
    </section>

    <section class="preview" aria-label={t("Minha carteira de locação")}>
      <div class="preview-head">
        <strong>{t("Minha carteira de locação")}</strong>
        <span class="muted">{t("exemplo ilustrativo")}</span>
      </div>
      <div
        class="table-wrap"
        style="border:0;border-top:1px solid var(--border);border-radius:0"
      >
        <table>
          <thead
            ><tr
              ><th>{t("Imóvel")}</th><th>{t("Inquilino")}</th><th class="num"
                >{t("Aluguel")}</th
              ><th>{t("Estado")}</th></tr
            ></thead
          >
          <tbody>
            {#each sample as row (row.code)}
              <tr>
                <td><strong>{row.code}</strong> · {t(row.title)}</td>
                <td>{row.tenant}</td>
                <td class="num">{money(row.rent)}</td>
                <td
                  ><span class="chip"
                    ><span class="dot {row.dot}"></span>{t(row.status)}</span
                  ></td
                >
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <section class="features">
      {#each features as [title, text] (title)}
        <article>
          <h2>{t(title)}</h2>
          <p>{t(text)}</p>
        </article>
      {/each}
    </section>

    <section class="plans">
      <h2>{t("Meus planos")}</h2>
      <div class="plan-table table-wrap">
        <table style="min-width:0">
          <thead
            ><tr
              ><th>{t("Plano")}</th><th>{t("Minha carteira")}</th><th
                class="num">{t("Por mês")}</th
              ><th></th></tr
            ></thead
          >
          <tbody>
            {#each plans as plan (plan.name)}
              <tr>
                <td><strong>{t(plan.name)}</strong></td>
                <td>{t(plan.detail)}</td>
                <td class="num">{money(plan.price)}</td>
                <td class="num"
                  ><button class="btn-link" onclick={() => onEnter("register")}
                    >{t("Eu escolho")}</button
                  ></td
                >
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="muted">
        {t(
          "Eu pago o plano por Pix, Stripe ou Mercado Pago, em até 12 vezes e com pagamento parcial.",
        )}
      </p>
    </section>
  </main>

  <footer>
    <div class="brand"><Logo size={18} /><strong>Alvra</strong></div>
    <span class="muted"
      >{t("Imobiliária e locação, da captação ao repasse.")}</span
    >
  </footer>
</div>

<style>
  .landing {
    min-height: 100vh;
    background: var(--bg);
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 24px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    z-index: 30;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 16px;
  }
  .top-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .locale {
    width: 128px;
  }
  main {
    max-width: 1040px;
    margin: 0 auto;
    padding: 48px 24px 24px;
  }
  .hero {
    max-width: 680px;
    margin: 0 auto;
    text-align: center;
  }
  .hero h1 {
    font-size: 32px;
    line-height: 1.18;
    letter-spacing: -0.01em;
  }
  .hero p {
    color: var(--muted);
    font-size: 15px;
    margin: 16px 0 24px;
  }
  .hero-actions {
    display: flex;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .big {
    height: 38px;
    padding: 0 18px;
  }
  .preview {
    margin-top: 44px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-top: 2px solid var(--accent);
    border-radius: 6px;
    overflow: hidden;
  }
  .preview-head {
    display: flex;
    justify-content: space-between;
    padding: 12px 16px;
  }
  .features {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0;
    margin-top: 44px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
  }
  .features article {
    padding: 18px;
    border-right: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .features article:nth-child(3n) {
    border-right: 0;
  }
  .features article:nth-last-child(-n + 3) {
    border-bottom: 0;
  }
  .features h2 {
    font-size: 14px;
    margin-bottom: 6px;
  }
  .features p {
    color: var(--muted);
    margin: 0;
  }
  .plans {
    margin-top: 44px;
  }
  .plans h2 {
    font-size: 18px;
    margin-bottom: 12px;
  }
  footer {
    max-width: 1040px;
    margin: 0 auto;
    padding: 24px;
    display: flex;
    justify-content: space-between;
    gap: 12px;
    border-top: 1px solid var(--border);
  }
  @media (max-width: 720px) {
    main {
      padding: 32px 16px 16px;
    }
    .hero h1 {
      font-size: 25px;
    }
    .features {
      grid-template-columns: 1fr;
    }
    .features article {
      border-right: 0;
    }
    .features article:nth-last-child(-n + 3) {
      border-bottom: 1px solid var(--border);
    }
    .features article:last-child {
      border-bottom: 0;
    }
    .top {
      padding: 10px 14px;
    }
    .locale {
      display: none;
    }
  }
</style>
