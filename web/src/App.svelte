<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";
  import { api, ApiError, post, put } from "./api";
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
  import { createFormStack } from "./form-stack.svelte";
  import { cnpjError, parseMoneyStrict, phoneError } from "./masks";
  import type {
    Data,
    Field,
    Me,
    Plan,
    Report,
    Row,
    SearchSeed,
    ToastLevel,
  } from "./types";
  import { competenceLabel, currentCompetence, type Locale } from "./ui";
  import ConfirmDialog from "./ui/ConfirmDialog.svelte";
  import FormHost from "./ui/FormHost.svelte";
  import Logo from "./ui/Logo.svelte";
  import { ChevronRight, X } from "lucide-svelte";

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
    id: number;
    msg: string;
    level: ToastLevel;
    actionLabel?: string;
    action?: () => void;
  } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let toastSeq = 0;
  let ctaTick = $state(0);
  let confirmState = $state<{
    msg: string;
    action: () => Promise<void>;
  } | null>(null);
  let checkout = $state<CheckoutState | null>(null);
  let booting = $state(true);
  let loadError = $state("");
  let reloading = $state(false);
  let reloadSeq = 0;
  let searchSeed = $state<SearchSeed | null>(null);
  let searchNonce = 0;
  const formStack = createFormStack();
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

  function errorMessage(err: unknown): string {
    return err instanceof Error ? err.message : t("Algo falhou aqui dentro.");
  }

  function notify(
    msg: string,
    errorOrLevel: boolean | ToastLevel = "success",
    action?: { label: string; run: () => void },
  ) {
    const level: ToastLevel =
      typeof errorOrLevel === "string"
        ? errorOrLevel
        : errorOrLevel
          ? "error"
          : "success";
    if (toastTimer) clearTimeout(toastTimer);
    toast = {
      id: ++toastSeq,
      msg,
      level,
      actionLabel: action?.label,
      action: action?.run,
    };
    toastTimer = setTimeout(
      () => {
        toast = null;
        toastTimer = undefined;
      },
      level === "error" ? 9000 : 6000,
    );
  }

  function dismissToast() {
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = undefined;
    toast = null;
  }

  onDestroy(dismissToast);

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

  async function reload(): Promise<void> {
    const seq = ++reloadSeq;
    reloading = true;
    try {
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
        api<{ rentCharges: Row[] }>(
          `/api/rent-charges?competence=${competence}`,
        ),
        api<{ payouts: Row[] }>(`/api/payouts?competence=${competence}`),
        api<{ inspections: Data["inspections"] }>("/api/inspections"),
        api<{ tickets: Row[] }>("/api/tickets"),
        api<{ leads: Row[]; visits: Row[]; proposals: Row[] }>("/api/funnel"),
        api<Report>(`/api/report?competence=${competence}`),
        api<{ plans: Plan[]; usage: Data["planUsage"] }>("/api/plans"),
        api<{ charges: Row[] }>("/api/charges"),
      ]);
      if (seq !== reloadSeq) return;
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
      loadError = "";
    } catch (err) {
      if (seq !== reloadSeq) return;
      if (err instanceof ApiError && err.status === 401) {
        me = null;
        authMode = "login";
        loadError = "";
        return;
      }
      loadError = errorMessage(err);
    } finally {
      if (seq === reloadSeq) reloading = false;
    }
  }

  async function boot() {
    booting = true;
    loadError = "";
    const params = new URLSearchParams(location.search);
    const reset = params.get("reset");
    if (reset) {
      resetToken = reset;
      authMode = "reset";
      booting = false;
      return;
    }
    try {
      me = await api<Me>("/api/me");
    } catch (err) {
      me = null;
      if (err instanceof ApiError && err.status === 401) {
        // sem sessão: mostra a landing
      } else {
        loadError = errorMessage(err);
      }
      booting = false;
      return;
    }
    await reload();
    booting = false;
  }

  async function setCompetence(next: string) {
    competence = next;
    await reload();
  }

  async function enter(next: Me) {
    me = next;
    authMode = null;
    loadError = "";
    await reload();
  }

  async function logout() {
    try {
      await post("/api/auth/logout", {});
    } catch (err) {
      notify(errorMessage(err), true);
      return;
    }
    me = null;
    section = "home";
    confirmState = null;
    checkout = null;
    formStack.closeTop();
    dismissToast();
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
    if (!checkout || checkout.busy) return;
    const current = checkout;
    current.busy = true;
    current.error = "";
    try {
      const amountCents = parseMoneyStrict(current.amount);
      if (amountCents === null) throw new Error(t("Valor inválido."));
      current.result = await current.submit(
        current.provider,
        amountCents,
        Number(current.installments),
      );
      await reload();
      try {
        me = await api<Me>("/api/me");
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          me = null;
          authMode = "login";
        } else if (current) {
          current.error =
            t("Cobrança gerada, mas a conta não atualizou:") +
            " " +
            errorMessage(err);
        }
      }
    } catch (err) {
      if (checkout) checkout.error = errorMessage(err);
    } finally {
      if (checkout) checkout.busy = false;
    }
  }

  function openCompany() {
    if (!me) return;
    const company = { ...me.company };
    formStack.open({
      title: t("Imobiliária"),
      fields: (): Field[] => [
        { key: "name", label: "Nome da imobiliária", required: true },
        {
          key: "document",
          label: "CNPJ",
          mask: "document",
          validate: (value) => cnpjError(value),
        },
        {
          key: "phone",
          label: "Telefone",
          mask: "phone",
          validate: (value) => phoneError(value),
        },
        { key: "address", label: "Endereço" },
        {
          key: "adminFeeBp",
          label: "Taxa de administração padrão (%)",
          type: "percent",
          min: 0,
          max: 50,
        },
        {
          key: "fineBp",
          label: "Multa por atraso (%)",
          type: "percent",
          min: 0,
          max: 20,
        },
        {
          key: "interestBp",
          label: "Juros de mora ao mês (%)",
          type: "percent",
          min: 0,
          max: 20,
        },
        { key: "logo", label: "Logo da imobiliária", type: "photo" },
      ],
      initial: company,
      submit: async (values) => {
        const result = await put<{ company: Me["company"] }>(
          "/api/company",
          values,
        );
        if (me) me = { ...me, company: result.company };
        notify(t("Imobiliária salva."));
        await reload();
        return String(result.company.id);
      },
    });
  }

  function pickSearch(next: Section, term: string) {
    section = next;
    searchSeed = { section: next, term, nonce: ++searchNonce };
  }

  async function confirmExecute() {
    const pending = confirmState;
    if (!pending) return;
    await pending.action();
    notify(t("Pronto."));
  }

  onMount(() => {
    void boot();
  });
  const sectionLabel = $derived(NAV.find((n) => n.id === section)?.label ?? "");
</script>

{#if booting}
  <div class="boot" role="status" aria-live="polite">
    <Logo size={24} />
    <span>{t("Carregando…")}</span>
  </div>
{:else if loadError && !me}
  <div class="boot error" role="alert">
    <Logo size={24} />
    <strong>{t("Não foi possível carregar a conta.")}</strong>
    <p class="muted">{loadError}</p>
    <button type="button" class="btn btn-primary" onclick={() => boot()}
      >{t("Tentar de novo")}</button
    >
  </div>
{:else if authMode}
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
      onCompany={openCompany}
      onLogout={logout}
      onPick={pickSearch}
    />
    <nav class="crumbs" aria-label={t("Contexto")}>
      <ol>
        <li>
          <button type="button" class="crumb" onclick={() => (section = "home")}
            >{me.company.name}</button
          >
        </li>
        <li aria-hidden="true"><ChevronRight size={13} /></li>
        <li><h1 aria-current="page">{t(sectionLabel)}</h1></li>
        <li aria-hidden="true"><ChevronRight size={13} /></li>
        <li>
          <button
            type="button"
            class="crumb crumb-exc"
            onclick={() => (section = "home")}
          >
            <span class="dot" class:err={exceptions > 0}></span>
            {exceptions > 0 ? t("Exceções do dia") : t("Sem exceções hoje")}
          </button>
        </li>
      </ol>
      <span class="crumb-comp muted" aria-live="polite"
        >{reloading ? t("Atualizando…") : competenceLabel(competence)}</span
      >
    </nav>
    {#if loadError}
      <div class="load-error" role="alert">
        <span>{t("Não foi possível atualizar os dados.")} {loadError}</span>
        <button type="button" class="btn" onclick={() => reload()}
          >{t("Tentar de novo")}</button
        >
      </div>
    {/if}
    <main class="content" aria-busy={reloading}>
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
          seed={searchSeed}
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
          seed={searchSeed}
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
          seed={searchSeed}
          confirmAction={(msg, action) => (confirmState = { msg, action })}
        />
      {:else if section === "inspections" || section === "tickets"}
        <Ops
          {ctaTick}
          {section}
          {data}
          {t}
          {reload}
          {notify}
          seed={searchSeed}
          confirmAction={(msg, action) => (confirmState = { msg, action })}
        />
      {:else if section === "funnel"}
        <Funnel
          {ctaTick}
          {data}
          {t}
          {reload}
          {notify}
          seed={searchSeed}
          confirmAction={(msg, action) => (confirmState = { msg, action })}
        />
      {/if}
    </main>
    <BottomBar bind:section {t} />
  </div>
  <FormHost stack={formStack} {t} />
{/if}

{#if confirmState && me}
  <ConfirmDialog
    msg={confirmState.msg}
    {t}
    onclose={() => (confirmState = null)}
    onconfirm={confirmExecute}
  />
{/if}

{#if checkout && me}
  <CheckoutModal
    bind:checkout
    {t}
    onsubmit={submitCheckout}
    onclose={() => (checkout = null)}
  />
{/if}

<div class="toast-region" aria-live="polite" aria-atomic="true">
  {#if toast}
    <div class="toast-wrap">
      <div
        class="toast {toast.level}"
        role={toast.level === "error" ? "alert" : "status"}
      >
        <span class="toast-msg">{toast.msg}</span>
        {#if toast.action}
          <button
            type="button"
            class="toast-action"
            onclick={() => {
              const run = toast?.action;
              dismissToast();
              run?.();
            }}>{toast.actionLabel}</button
          >
        {/if}
        <button
          type="button"
          class="toast-close"
          aria-label={t("Dispensar aviso")}
          onclick={dismissToast}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  {/if}
</div>

<style>
  .shell {
    min-height: 100vh;
    background: var(--bg);
  }
  .boot {
    min-height: 100vh;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 12px;
    padding: 24px;
    text-align: center;
    color: var(--muted);
  }
  .boot.error strong {
    color: var(--text);
    font-size: 16px;
  }
  .boot.error p {
    margin: 0;
    max-width: 44ch;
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
  .load-error {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin: 12px 24px 0;
    padding: 10px 14px;
    border: 1px solid #e4b7b2;
    border-radius: var(--r);
    background: #fbeeec;
    color: var(--err);
  }
  .content {
    padding: 20px 24px 40px;
    max-width: 1440px;
    margin: 0 auto;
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
    .load-error {
      margin: 10px 14px 0;
    }
    .content {
      padding: 14px 14px 92px;
    }
  }
</style>
