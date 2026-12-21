<script lang="ts">
  import { onMount, tick } from "svelte";
  import { api, post, put } from "./api";
  import Auth from "./Auth.svelte";
  import Catalog from "./Catalog.svelte";
  import CheckoutModal, { type CheckoutState } from "./CheckoutModal.svelte";
  import Contracts from "./Contracts.svelte";
  import Funnel from "./Funnel.svelte";
  import Home from "./Home.svelte";
  import Payouts from "./Payouts.svelte";
  import { tFor } from "./i18n";
  import Landing from "./Landing.svelte";
  import { NAV, type Section } from "./nav";
  import Ops from "./Ops.svelte";
  import BottomBar from "./BottomBar.svelte";
  import Masthead from "./Masthead.svelte";
  import type { Data, Field, Me, Plan, Report, Row } from "./types";
  import { competenceLabel, currentCompetence, type Locale } from "./ui";
  import FormModal from "./ui/FormModal.svelte";
  import { ChevronRight } from "lucide-svelte";

  let locale = $state<Locale>(
    (localStorage.getItem("mirton-locale") as Locale) || "pt-BR",
  );
  const t = $derived(tFor(locale));
  let me = $state<Me | null>(null);
  let authMode = $state<"login" | "register" | "reset" | null>(null);
  let resetToken = $state("");
  let section = $state<Section>("home");
  let competence = $state(currentCompetence());
  let toast = $state<{
    msg: string;
    error: boolean;
    actionLabel?: string;
    action?: () => void;
  } | null>(null);
  let ctaTick = $state(0);
  let pageY = $state(0);
  const crumbsCollapsed = $derived(pageY > 72);
  let confirmState = $state<{
    msg: string;
    action: () => Promise<void>;
  } | null>(null);
  let companyForm = $state(false);
  let checkout = $state<CheckoutState | null>(null);
  let data = $state<Data>({
    people: [],
    properties: [],
    contracts: [],
    rentCharges: [],
    payouts: [],
    inspections: [],
    tickets: [],
    leads: [],
    visits: [],
    proposals: [],
    report: null,
    plans: [],
    planUsage: { properties: 0, contracts: 0 },
    charges: [],
  });

  function notify(
    msg: string,
    error = false,
    action?: { label: string; run: () => void },
  ) {
    toast = { msg, error, actionLabel: action?.label, action: action?.run };
    setTimeout(() => (toast = null), 6000);
  }
  function setLocale(value: string) {
    locale = value as Locale;
    localStorage.setItem("mirton-locale", value);
  }
  async function runCta() {
    if (section === "report") {
      location.href = "/api/backup";
      return;
    }
    if (section === "home") {
      section = "properties";
      await tick();
    }
    ctaTick += 1;
  }
  const exceptions = $derived(
    data.report
      ? data.report.rent.overdueCount +
          (data.report.payouts.pendingCents ? 1 : 0) +
          data.report.tickets.open
      : 0,
  );
  async function reload() {
    const [
      people,
      properties,
      contracts,
      rent,
      payouts,
      inspections,
      tickets,
      funnel,
      report,
      plans,
      charges,
    ] = await Promise.all([
      api<{ people: Row[] }>("/api/people"),
      api<{ properties: Row[] }>("/api/properties"),
      api<{ contracts: Row[] }>("/api/contracts"),
      api<{ rentCharges: Row[] }>(`/api/rent-charges?competence=${competence}`),
      api<{ payouts: Row[] }>(`/api/payouts?competence=${competence}`),
      api<{ inspections: Data["inspections"] }>("/api/inspections"),
      api<{ tickets: Row[] }>("/api/tickets"),
      api<{ leads: Row[]; visits: Row[]; proposals: Row[] }>("/api/funnel"),
      api<Report>(`/api/report?competence=${competence}`),
      api<{ plans: Plan[]; usage: Data["planUsage"] }>("/api/plans"),
      api<{ charges: Row[] }>("/api/charges"),
    ]);
    data = {
      people: people.people,
      properties: properties.properties,
      contracts: contracts.contracts,
      rentCharges: rent.rentCharges,
      payouts: payouts.payouts,
      inspections: inspections.inspections,
      tickets: tickets.tickets,
      leads: funnel.leads,
      visits: funnel.visits,
      proposals: funnel.proposals,
      report,
      plans: plans.plans,
      planUsage: plans.usage,
      charges: charges.charges,
    };
  }
  async function setCompetence(next: string) {
    competence = next;
    await reload();
  }
  async function enter(next: Me) {
    me = next;
    authMode = null;
    await reload();
  }
  async function logout() {
    await post("/api/auth/logout", {});
    me = null;
    section = "home";
  }
  function openCheckout(cfg: {
    title: string;
    maxCents: number;
    submit: (
      provider: string,
      amountCents: number,
      installments: number,
    ) => Promise<Row>;
  }) {
    checkout = {
      ...cfg,
      result: null,
      provider: "pix",
      amount: (cfg.maxCents / 100).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
      }),
      installments: "1",
      error: "",
      busy: false,
    };
  }
  async function submitCheckout() {
    if (!checkout) return;
    checkout.busy = true;
    checkout.error = "";
    try {
      const amountCents = Math.round(
        Number(checkout.amount.replace(/\./g, "").replace(",", ".")) * 100,
      );
      checkout.result = await checkout.submit(
        checkout.provider,
        amountCents,
        Number(checkout.installments),
      );
      await reload();
      const fresh = await api<Me>("/api/me");
      me = fresh;
    } catch (err) {
      checkout.error =
        err instanceof Error ? err.message : t("Algo falhou aqui dentro.");
    } finally {
      if (checkout) checkout.busy = false;
    }
  }
  const companyFields: Field[] = [
    { key: "name", label: "Nome da imobiliária", required: true },
    { key: "document", label: "CNPJ" },
    { key: "phone", label: "Telefone" },
    { key: "address", label: "Endereço" },
    {
      key: "adminFeeBp",
      label: "Taxa de administração padrão (%)",
      type: "percent",
    },
    { key: "fineBp", label: "Multa por atraso (%)", type: "percent" },
    { key: "interestBp", label: "Juros de mora ao mês (%)", type: "percent" },
    { key: "logo", label: "Logo da imobiliária", type: "photo" },
  ];
  onMount(async () => {
    const params = new URLSearchParams(location.search);
    const reset = params.get("reset");
    if (reset) {
      resetToken = reset;
      authMode = "reset";
      return;
    }
    try {
      me = await api<Me>("/api/me");
      await reload();
    } catch {
      me = null;
    }
  });
  const sectionLabel = $derived(NAV.find((n) => n.id === section)?.label ?? "");
</script>

<svelte:window bind:scrollY={pageY} />

{#if authMode}
  <Auth
    mode={authMode}
    {resetToken}
    {t}
    onDone={enter}
    onBack={() => (authMode = null)}
  />
{:else if !me}
  <Landing {t} {locale} {setLocale} onEnter={(mode) => (authMode = mode)} />
{:else}
  <div class="shell">
    <Masthead
      bind:section
      {t}
      {me}
      {data}
      {locale}
      {setLocale}
      onCta={runCta}
      onCompany={() => (companyForm = true)}
      onLogout={logout}
    />
    <nav
      class="crumbs"
      class:collapsed={crumbsCollapsed}
      aria-label={t("Contexto")}
    >
      <ol>
        <li>
          <button class="crumb" onclick={() => (section = "home")}
            >{me.company.name}</button
          >
        </li>
        <li aria-hidden="true"><ChevronRight size={13} /></li>
        <li><h1 aria-current="page">{t(sectionLabel)}</h1></li>
        <li aria-hidden="true"><ChevronRight size={13} /></li>
        <li>
          <button class="crumb crumb-exc" onclick={() => (section = "home")}>
            <span class="dot" class:err={exceptions > 0}></span>
            {exceptions > 0 ? t("Exceções do dia") : t("Sem exceções hoje")}
          </button>
        </li>
      </ol>
      <span class="crumb-comp muted">{competenceLabel(competence)}</span>
    </nav>
    <main class="content">
      {#if section === "home" || section === "report" || section === "plan"}
        <Home
          {section}
          {data}
          {me}
          {t}
          {competence}
          {openCheckout}
          go={(next) => (section = next as Section)}
        />
      {:else if section === "properties" || section === "people"}
        <Catalog
          {ctaTick}
          {section}
          {data}
          {t}
          {reload}
          {notify}
          go={(next) => (section = next as Section)}
          confirmAction={(msg, action) => (confirmState = { msg, action })}
        />
      {:else if section === "contracts" || section === "rent"}
        <Contracts
          {ctaTick}
          {section}
          {data}
          {t}
          {reload}
          {notify}
          {competence}
          {setCompetence}
          {openCheckout}
          confirmAction={(msg, action) => (confirmState = { msg, action })}
        />
      {:else if section === "payouts"}
        <Payouts
          {ctaTick}
          {data}
          {t}
          {reload}
          {notify}
          {competence}
          {setCompetence}
        />
      {:else if section === "inspections" || section === "tickets"}
        <Ops
          {ctaTick}
          {section}
          {data}
          {t}
          {reload}
          {notify}
          confirmAction={(msg, action) => (confirmState = { msg, action })}
        />
      {:else if section === "funnel"}
        <Funnel {ctaTick} {data} {t} {reload} {notify} />
      {/if}
    </main>
    <BottomBar bind:section {t} />
  </div>
{/if}

{#if companyForm && me}
  <FormModal
    title={t("Imobiliária")}
    fields={companyFields}
    initial={{ ...me.company }}
    submitLabel={t("Salvar")}
    {t}
    onclose={() => (companyForm = false)}
    onsubmit={async (values) => {
      const result = await put<{ company: Me["company"] }>(
        "/api/company",
        values,
      );
      if (me) me = { ...me, company: result.company };
      notify(t("Imobiliária salva."));
      await reload();
    }}
  />
{/if}

{#if confirmState}
  <div
    class="overlay"
    role="presentation"
    onclick={() => (confirmState = null)}
  >
    <div
      class="modal confirm"
      role="alertdialog"
      aria-modal="true"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => e.key === "Escape" && (confirmState = null)}
      tabindex="-1"
    >
      <h2>{confirmState.msg}</h2>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick={() => (confirmState = null)}
          >{t("Voltar")}</button
        >
        <button
          class="btn btn-primary"
          onclick={async () => {
            try {
              await confirmState?.action();
              notify(t("Pronto."));
            } catch (err) {
              notify(
                err instanceof Error
                  ? err.message
                  : t("Algo falhou aqui dentro."),
                true,
              );
            }
            confirmState = null;
          }}>{t("Confirmar")}</button
        >
      </div>
    </div>
  </div>
{/if}

{#if checkout}
  <CheckoutModal
    bind:checkout
    {t}
    onsubmit={submitCheckout}
    onclose={() => (checkout = null)}
  />
{/if}
{#if toast}
  <div class="toast" class:error={toast.error} role="status">
    <span>{toast.msg}</span>
    {#if toast.action}
      <button
        class="toast-action"
        onclick={() => {
          toast?.action?.();
          toast = null;
        }}>{toast.actionLabel}</button
      >
    {/if}
  </div>
{/if}

<style>
  .shell {
    min-height: 100vh;
    background: var(--bg);
  }
  .crumbs {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 0 24px;
    height: 46px;
    overflow: hidden;
    border-bottom: 1px solid var(--border);
    background: var(--surface-alt);
    transition:
      height 200ms ease,
      opacity 200ms ease,
      visibility 200ms;
  }
  /* Rolou, a barra recolhe e sai do tab e da leitura junto (visibility) */
  .crumbs.collapsed {
    height: 0;
    opacity: 0;
    visibility: hidden;
  }
  .crumbs ol {
    display: flex;
    align-items: center;
    gap: 8px;
    list-style: none;
    margin: 0;
    padding: 0;
    min-width: 0;
  }
  .crumbs li {
    display: flex;
    align-items: center;
    color: var(--muted);
    min-width: 0;
  }
  .crumbs h1 {
    color: var(--text);
    font-size: 18px;
    font-weight: 500;
    letter-spacing: -0.02em;
    white-space: nowrap;
  }
  .crumb {
    border: 0;
    background: none;
    padding: 4px 0;
    color: var(--muted);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 30ch;
  }
  .crumb:hover {
    color: var(--text);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .crumb-comp {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .toast {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .toast-action {
    background: none;
    border: 0;
    font: inherit;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
    color: #fff;
    white-space: nowrap;
    cursor: pointer;
  }
  .content {
    padding: 20px 24px 40px;
    max-width: 1440px;
    margin: 0 auto;
  }
  .confirm {
    width: min(520px, 100%);
  }
  .confirm h2 {
    font-size: 15px;
  }
  @media (max-width: 720px) {
    .crumbs {
      padding: 0 14px;
      height: 42px;
    }
    .crumbs li:nth-child(n + 4),
    .crumb-comp {
      display: none;
    }
    .crumbs h1 {
      font-size: 16px;
    }
    .content {
      padding: 14px 14px 92px;
    }
  }
</style>
