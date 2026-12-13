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
  import Select from "./ui/Select.svelte";

  let locale = $state<Locale>(
    (localStorage.getItem("alvra-locale") as Locale) || "pt-BR",
  );
  const t = $derived(tFor(locale));
  let me = $state<Me | null>(null);
  let authMode = $state<"login" | "register" | "reset" | null>(null);
  let resetToken = $state("");
  let section = $state<Section>("home");
  let competence = $state(currentCompetence());
  let toast = $state<{ msg: string; error: boolean } | null>(null);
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

  function notify(msg: string, error = false) {
    toast = { msg, error };
    setTimeout(() => (toast = null), 4200);
  }
  function setLocale(value: string) {
    locale = value as Locale;
    localStorage.setItem("alvra-locale", value);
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
        err instanceof Error ? err.message : t("Eu tropecei aqui dentro.");
    } finally {
      if (checkout) checkout.busy = false;
    }
  }
  const companyFields: Field[] = [
    { key: "name", label: "Nome da minha imobiliária", required: true },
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
    { key: "logo", label: "Logo da minha imobiliária", type: "photo" },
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
        <div>
          <h1>{t(sectionLabel)}</h1>
          <span class="muted"
            >{me.company.name} · {competenceLabel(competence)}</span
          >
        </div>
        <div class="head-actions">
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
          <button class="btn btn-ghost" onclick={() => (companyForm = true)}
            >{t("Minha imobiliária")}</button
          >
          <span class="muted user">{me.user.name}</span>
          <button class="btn btn-ghost" onclick={logout}>{t("Eu saio")}</button>
        </div>
      </header>
      <div class="content">
        {#if section === "home" || section === "report" || section === "plan"}
          <Home {section} {data} {me} {t} {competence} {openCheckout} />
        {:else if section === "properties" || section === "people"}
          <Catalog
            {section}
            {data}
            {t}
            {reload}
            {notify}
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
    title={t("Minha imobiliária")}
    fields={companyFields}
    initial={{ ...me.company }}
    submitLabel={t("Eu salvo")}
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
          >{t("Eu volto")}</button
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
                  : t("Eu tropecei aqui dentro."),
                true,
              );
            }
            confirmState = null;
          }}>{t("Eu confirmo")}</button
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
  <div class="toast" class:error={toast.error} role="status">{toast.msg}</div>
{/if}

<style>
  .shell {
    display: flex;
    min-height: 100vh;
  }
  .main {
    flex: 1;
    min-width: 0;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 20px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    z-index: 25;
  }
  .head h1 {
    font-size: 17px;
  }
  .head-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .locale {
    width: 128px;
  }
  .content {
    padding: 16px 20px 28px;
  }
  .confirm {
    width: min(520px, 100%);
  }
  .confirm h2 {
    font-size: 16px;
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
      padding: 12px 14px;
    }
  }
</style>
