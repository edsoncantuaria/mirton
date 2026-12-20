<script lang="ts">
  import {
    ArrowRightLeft,
    Banknote,
    Building2,
    ClipboardCheck,
    FileText,
    Funnel,
  } from "lucide-svelte";
  import { money } from "./ui";
  import LanguagePicker from "./ui/LanguagePicker.svelte";
  import Logo from "./ui/Logo.svelte";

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

  const FEATURES = [
    {
      icon: Building2,
      title: "Imóveis e pessoas",
      text: "Cadastro de imóveis, proprietários e inquilinos, cada um com foto.",
    },
    {
      icon: Funnel,
      title: "Captação e visita",
      text: "Interessados, visitas agendadas e propostas ligadas ao imóvel até a assinatura.",
    },
    {
      icon: FileText,
      title: "Contrato e reajuste",
      text: "Vigência, garantia e reajuste IGP-M ou IPCA registrado com histórico exato.",
    },
    {
      icon: Banknote,
      title: "Cobrança de aluguel",
      text: "Aluguel, condomínio e IPTU cobrados por Pix, Stripe ou Mercado Pago, inclusive parcial.",
    },
    {
      icon: ArrowRightLeft,
      title: "Repasse ao proprietário",
      text: "Recebido menos taxa de administração e descontos, quitado na chave Pix do dono.",
    },
    {
      icon: ClipboardCheck,
      title: "Vistoria e manutenção",
      text: "Vistoria por cômodo com estado e fotos, e chamados com prioridade e custo.",
    },
  ];

  const PLANS = [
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

  const ADMIN_FEE_BP = 1000;
  const DEMO = [
    {
      code: "AP-101",
      title: "Apartamento 2 quartos",
      tenant: "Marina Alves",
      rent: 320000,
      status: "ok",
      label: "Pago",
    },
    {
      code: "CS-212",
      title: "Casa com quintal",
      tenant: "Rafael Souza",
      rent: 450000,
      status: "ok",
      label: "Pago",
    },
    {
      code: "SL-310",
      title: "Sala comercial",
      tenant: "Atelier Norte",
      rent: 280000,
      status: "warn",
      label: "Parcial",
    },
    {
      code: "AP-204",
      title: "Studio mobiliado",
      tenant: "Camila Torres",
      rent: 190000,
      status: "err",
      label: "Atrasado",
    },
    {
      code: "AP-305",
      title: "Apartamento 3 quartos",
      tenant: "—",
      rent: 380000,
      status: "",
      label: "Disponível",
    },
  ];
  const repasse = (rent: number) =>
    rent - Math.round((rent * ADMIN_FEE_BP) / 10000);

  function reveal(node: HTMLElement) {
    if (
      typeof IntersectionObserver === "undefined" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    node.classList.add("pending");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          node.classList.remove("pending");
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }
</script>

<div class="landing">
  <header class="top">
    <Logo size={22} />
    <div class="top-actions">
      <LanguagePicker value={locale} label={t("Idioma")} onchange={setLocale} />
      <button class="btn" onclick={() => onEnter("login")}>
        {t("Entrar")}
      </button>
    </div>
  </header>

  <main>
    <section class="hero">
      <h1>{t("Imobiliária sem planilha.")}</h1>
      <p class="support">
        {t("Da captação ao repasse, cada etapa da locação no seu cômodo.")}
      </p>
      <button class="btn btn-cta" onclick={() => onEnter("register")}>
        {t("Abrir carteira de imóveis")}
      </button>
    </section>

    <section class="proof" aria-label={t("Dados de demonstração")}>
      <div class="proof-head">
        <h2>{t("Carteira")}</h2>
        <span class="muted">{t("Dados de demonstração")}</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Imóvel")}</th>
              <th>{t("Inquilino")}</th>
              <th class="num">{t("Aluguel")}</th>
              <th class="num">{t("Repasse")}</th>
              <th>{t("Estado")}</th>
            </tr>
          </thead>
          <tbody>
            {#each DEMO as row (row.code)}
              <tr>
                <td>{row.code} · {t(row.title)}</td>
                <td>{row.tenant}</td>
                <td class="num">{money(row.rent)}</td>
                <td class="num">
                  {row.status ? money(repasse(row.rent)) : "—"}
                </td>
                <td>
                  <span class="status"
                    ><span class="dot {row.status}"></span>{t(row.label)}</span
                  >
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <section class="features" aria-label={t("Percurso da carteira")}>
      <h2>{t("Um único fluxo, sem planilhas paralelas.")}</h2>
      <div class="grid" use:reveal>
        {#each FEATURES as feature (feature.title)}
          <article>
            <feature.icon size={18} strokeWidth={1.75} aria-hidden="true" />
            <h3>{t(feature.title)}</h3>
            <p>{t(feature.text)}</p>
          </article>
        {/each}
      </div>
    </section>

    <section class="plans" aria-label={t("Planos")}>
      <h2>{t("Planos")}</h2>
      <p class="support">
        {t(
          "Pagar o plano por Pix, Stripe ou Mercado Pago, em até 12 vezes e com pagamento parcial.",
        )}
      </p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Plano")}</th>
              <th>{t("Carteira")}</th>
              <th class="num">{t("Por mês")}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {#each PLANS as plan (plan.name)}
              <tr>
                <td><strong>{t(plan.name)}</strong></td>
                <td>{t(plan.detail)}</td>
                <td class="num">{money(plan.price)}</td>
                <td class="num">
                  <button class="btn-link" onclick={() => onEnter("register")}>
                    {t("Escolher")}
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </main>

  <footer>
    <Logo size={18} />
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
    padding: 10px 24px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
  }
  .top-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  main {
    width: min(1040px, 100%);
    margin: 0 auto;
    padding: 0 24px;
  }
  .hero {
    padding: 64px 0 40px;
    max-width: 640px;
  }
  .hero h1 {
    font-size: 32px;
    font-weight: 600;
    line-height: 1.15;
  }
  .support {
    color: var(--muted);
    font-size: 15px;
    margin: 12px 0 24px;
  }
  .proof-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 8px;
  }
  .proof-head h2,
  .features h2,
  .plans h2 {
    font-size: 17px;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .features,
  .plans {
    padding-top: 56px;
  }
  .plans {
    padding-bottom: 56px;
  }
  .plans .support {
    margin: 4px 0 12px;
    font-size: 13px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1px;
    margin-top: 16px;
    background: var(--border);
    border: 1px solid var(--border);
    border-radius: 6px;
    overflow: hidden;
    transition:
      opacity 300ms ease,
      transform 300ms ease;
  }
  .grid.pending {
    opacity: 0;
    transform: translateY(8px);
  }
  article {
    background: var(--surface);
    padding: 16px;
  }
  article :global(svg) {
    color: var(--accent);
  }
  article h3 {
    font-size: 13px;
    margin: 10px 0 4px;
  }
  article p {
    margin: 0;
    color: var(--muted);
  }
  footer {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    padding: 20px 24px;
    border-top: 1px solid var(--border);
    background: var(--surface);
  }
  @media (max-width: 760px) {
    .grid {
      grid-template-columns: 1fr;
    }
    .hero {
      padding: 40px 0 28px;
    }
    .hero h1 {
      font-size: 26px;
    }
    .top {
      padding: 10px 14px;
    }
    main {
      padding: 0 14px;
    }
  }
</style>
