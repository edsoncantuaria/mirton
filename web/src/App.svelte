<script lang="ts">
  import { onMount } from "svelte";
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
  import Rail from "./Rail.svelte";
  import type { Data, Field, Me, Plan, Report, Row } from "./types";
  import { competenceLabel, currentCompetence, type Locale } from "./ui";
  import FormModal from "./ui/FormModal.svelte";
  import LanguagePicker from "./ui/LanguagePicker.svelte";
  import { Ellipsis, Search } from "lucide-svelte";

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
  let accountOpen = $state(false);
  let globalQuery = $state("");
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
  const globalResults = $derived.by(() => {
    const q = globalQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const out: { label: string; section: Section }[] = [];
    for (const row of data.properties) {
      if (
        `${row.code} ${row.title} ${row.neighborhood} ${row.city}`
          .toLowerCase()
          .includes(q)
      )
        out.push({
          label: `${row.code} · ${row.title}`,
          section: "properties",
        });
    }
    for (const row of data.people) {
      if (`${row.name} ${row.email} ${row.phone}`.toLowerCase().includes(q))
        out.push({ label: String(row.name), section: "people" });
    }
    for (const row of data.contracts) {
      if (
        `${row.propertyCode ?? ""} ${row.propertyTitle ?? ""} ${row.tenantName ?? ""}`
          .toLowerCase()
          .includes(q)
      )
        out.push({
          label: `${row.propertyCode ?? ""} · ${row.tenantName ?? ""}`,
          section: "contracts",
        });
    }
    return out.slice(0, 8);
  });
  function setLocale(value: string) {
    locale = value as Locale;
    localStorage.setItem("mirton-locale", value);
  }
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
    <Rail bind:section {t} />
    <div class="main">
      <header class="head">
        <div class="head-title">
          <h1>{t(sectionLabel)}</h1>
          <span class="muted head-meta"
            >{me.company.name} · {competenceLabel(competence)}</span
          >
        </div>
        <div class="head-actions">
          <span class="global-search">
            <Search size={14} aria-hidden="true" />
            <input
              class="input"
              type="search"
              placeholder={t("Buscar imóvel, pessoa ou contrato")}
              aria-label={t("Buscar imóvel, pessoa ou contrato")}
              bind:value={globalQuery}
            />
            {#if globalResults.length}
              <span class="search-pop" role="listbox">
                {#each globalResults as result (result.label + result.section)}
                  <button
                    role="option"
                    aria-selected="false"
                    onclick={() => {
                      section = result.section;
                      globalQuery = "";
                    }}>{result.label}</button
                  >
                {/each}
              </span>
            {/if}
          </span>
          <div class="head-right">
            <div class="locale">
              <LanguagePicker
                value={locale}
                label={t("Idioma")}
                onchange={setLocale}
              />
            </div>
            <span class="menu-wrap">
              <button
                class="btn btn-ghost"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                aria-label={t("Conta")}
                onclick={() => (accountOpen = !accountOpen)}
                ><span class="user">{me.user.name}</span>
                <Ellipsis size={16} aria-hidden="true" /></button
              >
              {#if accountOpen}
                <span class="menu-pop" role="menu">
                  <button
                    role="menuitem"
                    onclick={() => {
                      accountOpen = false;
                      companyForm = true;
                    }}>{t("Imobiliária")}</button
                  >
                  <button
                    role="menuitem"
                    onclick={() => {
                      accountOpen = false;
                      section = "plan";
                    }}>{t("Plano")}</button
                  >
                  <button role="menuitem" onclick={logout}>{t("Sair")}</button>
                </span>
              {/if}
            </span>
          </div>
        </div>
      </header>
      <div class="content">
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
            {section}
            {data}
            {t}
            {reload}
            {notify}
            {competence}
            {setCompetence}
            {openCheckout}
          />
        {:else if section === "payouts"}
          <Payouts {data} {t} {reload} {notify} {competence} {setCompetence} />
        {:else if section === "inspections" || section === "tickets"}
          <Ops {section} {data} {t} {reload} {notify} />
        {:else if section === "funnel"}
          <Funnel {data} {t} {reload} {notify} />
        {/if}
      </div>
    </div>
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
    display: flex;
    min-height: 100vh;
    background: var(--bg);
  }
  .main {
    flex: 1;
    min-width: 0;
  }
  .head {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(220px, 420px) minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    padding: 8px 20px;
    min-height: 52px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    z-index: 25;
  }
  .head-title {
    display: flex;
    align-items: baseline;
    gap: 10px;
    min-width: 0;
  }
  .head h1 {
    font-size: 17px;
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
  }
  .head-meta {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .head-actions {
    display: contents;
  }
  .head-right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }
  .global-search {
    position: relative;
    grid-column: 2;
    grid-row: 1;
  }
  .global-search :global(svg) {
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--muted);
    pointer-events: none;
  }
  .global-search .input {
    padding-left: 30px;
  }
  .search-pop,
  .menu-pop {
    position: absolute;
    right: 0;
    left: auto;
    top: calc(100% + 4px);
    z-index: 60;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(26, 29, 33, 0.1);
    padding: 4px;
    min-width: 220px;
    display: grid;
  }
  .search-pop {
    left: 0;
  }
  .search-pop button,
  .menu-pop button {
    background: none;
    border: 0;
    text-align: left;
    padding: 8px 10px;
    border-radius: 4px;
    font: inherit;
    min-height: 34px;
    color: var(--text);
    cursor: pointer;
  }
  .search-pop button:hover,
  .menu-pop button:hover {
    background: var(--surface-alt);
  }
  .menu-wrap {
    position: relative;
    display: inline-block;
  }
  .menu-wrap .btn {
    gap: 8px;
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
  @media (max-width: 720px) {
    .head {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .global-search,
    .head-meta {
      display: none;
    }
  }
  .content {
    padding: 16px 20px 28px;
  }
  .confirm {
    width: min(520px, 100%);
  }
  .confirm h2 {
    font-size: 15px;
  }
  @media (max-width: 860px) {
    .locale,
    .user {
      display: none;
    }
  }
  @media (max-width: 720px) {
    .content {
      padding: 14px 14px 92px;
    }
    .head {
      padding: 10px 14px;
    }
    .head-actions .btn {
      min-height: 44px;
      min-width: 44px;
    }
  }
</style>
