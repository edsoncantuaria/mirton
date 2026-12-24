<script lang="ts">
  import { post } from "./api";
  import type { Data, Me, Row } from "./types";
  import { ArrowRight } from "lucide-svelte";
  import { competenceLabel, dateBR, money } from "./ui";
  import Tabs from "./ui/Tabs.svelte";

  let {
    section,
    data,
    me,
    t,
    competence,
    openCheckout,
    go,
  }: {
    section: "home" | "report" | "plan";
    data: Data;
    me: Me;
    t: (s: string) => string;
    competence: string;
    openCheckout: (cfg: {
      title: string;
      maxCents: number;
      submit: (
        provider: string,
        amountCents: number,
        installments: number,
      ) => Promise<Row>;
    }) => void;
    go: (section: string) => void;
  } = $props();
  const report = $derived(data.report);
  let reportTab = $state<"summary" | "agenda" | "export">("summary");
  const REPORT_TABS = [
    { id: "summary", label: "Indicadores" },
    { id: "agenda", label: "Agenda" },
    { id: "export", label: "Exportar" },
  ];
  const STEPS = $derived([
    {
      label: "Cadastrar o proprietário e o inquilino, cada um com foto.",
      action: "Abrir pessoas",
      go: "people",
      done:
        data.people.some((p) => p.kind === "owner") &&
        data.people.some((p) => p.kind === "tenant"),
    },
    {
      label: "Cadastrar o imóvel com foto e vincular ao proprietário.",
      action: "Abrir imóveis",
      go: "properties",
      done: data.properties.length > 0,
    },
    {
      label:
        "Assinar o contrato com índice de reajuste e taxa de administração.",
      action: "Abrir contratos",
      go: "contracts",
      done: data.contracts.length > 0,
    },
  ]);
  const EXPORTS = [
    { kind: "properties", label: "Imóveis" },
    { kind: "people", label: "Pessoas" },
    { kind: "contracts", label: "Contratos" },
    { kind: "rent-charges", label: "Aluguéis", competence: true },
    { kind: "payouts", label: "Repasses", competence: true },
    { kind: "inspections", label: "Vistorias" },
    { kind: "tickets", label: "Chamados" },
    { kind: "leads", label: "Interessados" },
    { kind: "visits", label: "Visitas" },
    { kind: "proposals", label: "Propostas" },
  ];
</script>

{#if section === "home" || section === "report"}
  {#if report}
    {#if section === "home"}
      {#if data.contracts.length === 0}
        <section class="panel onboarding" aria-label={t("Primeiros passos")}>
          <h3>{t("Primeiros passos")}</h3>
          <ol>
            {#each STEPS as step, i (step.go)}
              <li class:done={step.done}>
                <span class="step-n">{step.done ? "✓" : i + 1}</span>
                <span>{t(step.label)}</span>
                <button class="btn-text" onclick={() => go(step.go)}
                  >{t(step.action)}<ArrowRight
                    size={14}
                    aria-hidden="true"
                  /></button
                >
              </li>
            {/each}
          </ol>
        </section>
      {/if}
      <div class="home-head">
        <p class="muted summary-line">
          {t("Ocupação da carteira")}
          {report.properties.occupancyPct.toLocaleString("pt-BR")}% ·
          {report.properties.rented}
          {t("de")}
          {report.properties.total}
          {t("imóveis alugados")} · {t("Recebido no mês")}
          {money(report.rent.receivedCents)}
          {t("de")}
          {money(report.rent.expectedCents)}
        </p>
        <span class="spacer"></span>
        <button class="btn-text" onclick={() => go("properties")}
          >{t("Ver carteira")}<ArrowRight
            size={14}
            aria-hidden="true"
          /></button
        >
      </div>
      {#if report.rent.overdueCount || report.payouts.pendingCents || report.properties.available || report.tickets.open}
        <div class="exception-row">
          {#if report.rent.overdueCount}
            <button class="exception-chip" onclick={() => go("rent")}>
              <span class="dot err"></span>{t("Inadimplência")} ·
              {money(report.rent.overdueCents)} · {report.rent.overdueCount}
              {t("aluguéis vencidos")}
            </button>
          {/if}
          {#if report.payouts.pendingCents}
            <button class="exception-chip" onclick={() => go("payouts")}>
              <span class="dot warn"></span>{t("Repasses pendentes")} ·
              {money(report.payouts.pendingCents)}
            </button>
          {/if}
          {#if report.properties.available}
            <button class="exception-chip" onclick={() => go("properties")}>
              <span class="dot"></span>{report.properties.available}
              {t("imóveis disponíveis")} · {t("Vacância média")}
              {report.properties.avgVacancyDays}
              {t("dias")}
            </button>
          {/if}
          {#if report.tickets.open}
            <button class="exception-chip" onclick={() => go("tickets")}>
              <span class="dot warn"></span>{t("Chamados abertos")} ·
              {report.tickets.open}
            </button>
          {/if}
        </div>
      {:else}
        <p class="muted">{t("Nada pedindo atenção agora.")}</p>
      {/if}
      <div class="grid-2">
        <section class="panel">
          <h3>{t("Contratos vencendo em 90 dias")}</h3>
          {#if report.expiring.length === 0}<p class="muted">
              {t("Nenhum contrato vencendo agora.")}
            </p>
            <button class="btn" onclick={() => go("contracts")}
              >{t("Ver contratos")}</button
            >
          {:else}
            <div class="table-wrap" style="border:0">
              <table style="min-width:0">
                <thead
                  ><tr
                    ><th>{t("Imóvel")}</th><th>{t("Inquilino")}</th><th
                      >{t("Fim")}</th
                    ></tr
                  ></thead
                >
                <tbody
                  >{#each report.expiring as row (row.id)}
                    <tr
                      ><td>{row.propertyCode} · {row.propertyTitle}</td><td
                        >{row.tenantName}</td
                      ><td class="num">{dateBR(row.endDate)}</td></tr
                    >
                  {/each}</tbody
                >
              </table>
            </div>
          {/if}
        </section>
        <section class="panel">
          <h3>{t("Próximas visitas")}</h3>
          {#if report.upcomingVisits.length === 0}<p class="muted">
              {t("Nenhuma visita agendada.")}
            </p>
            <button class="btn" onclick={() => go("funnel")}
              >{t("Ver funil")}</button
            >
          {:else}
            <div class="table-wrap" style="border:0">
              <table style="min-width:0">
                <thead
                  ><tr
                    ><th>{t("Quando")}</th><th>{t("Interessado")}</th><th
                      >{t("Imóvel")}</th
                    ></tr
                  ></thead
                >
                <tbody
                  >{#each report.upcomingVisits as row (row.id)}
                    <tr
                      ><td class="num">{dateBR(row.visitOn)} {row.visitTime}</td
                      ><td>{row.leadName}</td><td
                        >{row.propertyCode} · {row.propertyTitle}</td
                      ></tr
                    >
                  {/each}</tbody
                >
              </table>
            </div>
          {/if}
        </section>
      </div>
    {:else}
      <Tabs
        tabs={REPORT_TABS}
        bind:active={reportTab}
        {t}
        ariaLabel={t("Relatório da carteira")}
      />
      {#if reportTab === "summary"}
        <div class="tab-panel" role="tabpanel" aria-labelledby="tab-summary">
          <div class="kpi-row">
            <button type="button" class="kpi" onclick={() => go("properties")}>
              <span>{t("Ocupação da carteira")}</span><strong
                >{report.properties.occupancyPct.toLocaleString(
                  "pt-BR",
                )}%</strong
              ><small
                >{report.properties.rented}
                {t("de")}
                {report.properties.total}
                {t("imóveis alugados")}</small
              >
            </button>
            <button type="button" class="kpi" onclick={() => go("rent")}>
              <span>{t("Recebido no mês")}</span><strong
                >{money(report.rent.receivedCents)}</strong
              ><small
                >{t("de")}
                {money(report.rent.expectedCents)}
                {t("esperados")}</small
              >
            </button>
            <button type="button" class="kpi" onclick={() => go("rent")}>
              <span>{t("Inadimplência")}</span><strong
                >{money(report.rent.overdueCents)}</strong
              ><small>{report.rent.overdueCount} {t("aluguéis vencidos")}</small
              >
            </button>
            <button type="button" class="kpi" onclick={() => go("payouts")}>
              <span>{t("Repasses pendentes")}</span><strong
                >{money(report.payouts.pendingCents)}</strong
              ><small
                >{t("taxa do mês")}: {money(
                  report.payouts.adminFeeCents,
                )}</small
              >
            </button>
            <button type="button" class="kpi" onclick={() => go("properties")}>
              <span>{t("Vacância média")}</span><strong
                >{report.properties.avgVacancyDays} {t("dias")}</strong
              ><small
                >{report.properties.available}
                {t("imóveis disponíveis")}</small
              >
            </button>
          </div>
          <section class="panel">
            <h3>
              {t("Relatório da carteira")} · {competenceLabel(competence)}
            </h3>
            <dl class="detail-grid">
              <div>
                <dt>{t("Imóveis na carteira")}</dt>
                <dd>{report.properties.total}</dd>
              </div>
              <div>
                <dt>{t("Alugados")}</dt>
                <dd>{report.properties.rented}</dd>
              </div>
              <div>
                <dt>{t("Disponíveis")}</dt>
                <dd>{report.properties.available}</dd>
              </div>
              <div>
                <dt>{t("Ocupação")}</dt>
                <dd>
                  {report.properties.occupancyPct.toLocaleString("pt-BR")}%
                </dd>
              </div>
              <div>
                <dt>{t("Receita esperada")}</dt>
                <dd>{money(report.rent.expectedCents)}</dd>
              </div>
              <div>
                <dt>{t("Receita recebida")}</dt>
                <dd>{money(report.rent.receivedCents)}</dd>
              </div>
              <div>
                <dt>{t("Inadimplência")}</dt>
                <dd>
                  {money(report.rent.overdueCents)} ({report.rent.overdueCount})
                </dd>
              </div>
              <div>
                <dt>{t("Repasses pagos")}</dt>
                <dd>{money(report.payouts.paidCents)}</dd>
              </div>
              <div>
                <dt>{t("Repasses pendentes")}</dt>
                <dd>{money(report.payouts.pendingCents)}</dd>
              </div>
              <div>
                <dt>{t("Taxa de administração")}</dt>
                <dd>{money(report.payouts.adminFeeCents)}</dd>
              </div>
              <div>
                <dt>{t("Chamados abertos")}</dt>
                <dd>{report.tickets.open}</dd>
              </div>
              <div>
                <dt>{t("Custo de manutenção")}</dt>
                <dd>{money(report.tickets.costCents)}</dd>
              </div>
            </dl>
          </section>
        </div>
      {:else if reportTab === "agenda"}
        <div class="tab-panel" role="tabpanel" aria-labelledby="tab-agenda">
          <div class="grid-2">
            <section class="panel">
              <h3>{t("Contratos vencendo em 90 dias")}</h3>
              {#if report.expiring.length === 0}<p class="muted">
                  {t("Nenhum contrato vencendo agora.")}
                </p>
                <button class="btn" onclick={() => go("contracts")}
                  >{t("Ver contratos")}</button
                >
              {:else}
                <div class="table-wrap" style="border:0">
                  <table style="min-width:0">
                    <thead
                      ><tr
                        ><th>{t("Imóvel")}</th><th>{t("Inquilino")}</th><th
                          >{t("Fim")}</th
                        ></tr
                      ></thead
                    >
                    <tbody
                      >{#each report.expiring as row (row.id)}
                        <tr
                          ><td>{row.propertyCode} · {row.propertyTitle}</td><td
                            >{row.tenantName}</td
                          ><td class="num">{dateBR(row.endDate)}</td></tr
                        >
                      {/each}</tbody
                    >
                  </table>
                </div>
              {/if}
            </section>
            <section class="panel">
              <h3>{t("Próximas visitas")}</h3>
              {#if report.upcomingVisits.length === 0}<p class="muted">
                  {t("Nenhuma visita agendada.")}
                </p>
                <button class="btn" onclick={() => go("funnel")}
                  >{t("Ver funil")}</button
                >
              {:else}
                <div class="table-wrap" style="border:0">
                  <table style="min-width:0">
                    <thead
                      ><tr
                        ><th>{t("Quando")}</th><th>{t("Interessado")}</th><th
                          >{t("Imóvel")}</th
                        ></tr
                      ></thead
                    >
                    <tbody
                      >{#each report.upcomingVisits as row (row.id)}
                        <tr
                          ><td class="num"
                            >{dateBR(row.visitOn)} {row.visitTime}</td
                          ><td>{row.leadName}</td><td
                            >{row.propertyCode} · {row.propertyTitle}</td
                          ></tr
                        >
                      {/each}</tbody
                    >
                  </table>
                </div>
              {/if}
            </section>
          </div>
        </div>
      {:else}
        <div class="tab-panel" role="tabpanel" aria-labelledby="tab-export">
          <section class="panel">
            <h3>{t("Exportar e guardar")}</h3>
            <p class="muted">
              {t(
                "Planilhas em CSV (separador ponto e vírgula, abre direto no Excel) e cópia completa dos dados da imobiliária em JSON.",
              )}
            </p>
            <div class="export-row">
              {#each EXPORTS as item (item.kind)}
                <a
                  class="btn-text"
                  href={`/api/export/${item.kind}${item.competence ? `?competence=${competence}` : ""}`}
                  download
                  >{t(item.label)}<ArrowRight size={14} aria-hidden="true" /></a
                >
              {/each}
              <a class="btn-text" href="/api/backup" download
                >{t("Backup completo")}<ArrowRight
                  size={14}
                  aria-hidden="true"
                /></a
              >
            </div>
          </section>
        </div>
      {/if}
    {/if}
  {/if}
{:else}
  <p class="muted" style="margin-top:0">
    {t("Uso")}
    {data.planUsage.properties}
    {t("imóveis")} · {data.planUsage.contracts}
    {t("contratos ativos")}.
    {t(
      "Pagar por Pix, Stripe ou Mercado Pago, em 1 a 12 vezes e com pagamento parcial.",
    )}
  </p>
  <div class="table-wrap">
    <table style="min-width:0">
      <thead
        ><tr
          ><th>{t("Plano")}</th><th class="num">{t("Imóveis")}</th><th
            class="num">{t("Contratos")}</th
          ><th class="num">{t("Por mês")}</th><th></th></tr
        >
      </thead>
      <tbody>
        {#each data.plans as plan (plan.id)}
          <tr>
            <td
              ><strong>{t(plan.name)}</strong>{#if me.company.plan === plan.id}
                <span class="chip"
                  ><span class="dot accent"></span>{t("Plano")}</span
                >{/if}</td
            >
            <td class="num">{t("até")} {plan.maxProperties}</td>
            <td class="num">{t("até")} {plan.maxContracts}</td>
            <td class="num">{money(plan.priceCents)}</td>
            <td class="num">
              {#if me.company.plan !== plan.id}
                <button
                  class="btn"
                  onclick={() =>
                    openCheckout({
                      title: `Mirton ${plan.name}`,
                      maxCents: plan.priceCents,
                      submit: async (provider, amountCents, installments) =>
                        (
                          await post<{ charge: Row }>(
                            `/api/plans/${plan.id}/checkout`,
                            { provider, amountCents, installments },
                          )
                        ).charge,
                    })}>{t("Assinar")}</button
                >
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if data.charges.length}
    <section class="panel" style="margin-top:12px">
      <h3>{t("Cobranças")}</h3>
      <div class="table-wrap" style="border:0">
        <table style="min-width:0">
          <thead
            ><tr
              ><th>{t("Finalidade")}</th><th>{t("Provedor")}</th><th class="num"
                >{t("Valor")}</th
              ><th class="num">{t("Parcelas")}</th><th>{t("Estado")}</th></tr
            ></thead
          >
          <tbody
            >{#each data.charges as charge (charge.id)}
              <tr>
                <td>{charge.purpose === "plan" ? t("Plano") : t("Aluguel")}</td>
                <td>{charge.provider}</td>
                <td class="num">{money(charge.amountCents)}</td>
                <td class="num">{charge.installments}x</td>
                <td
                  ><span class="chip"
                    ><span
                      class="dot {charge.status === 'paid' ? 'ok' : 'warn'}"
                    ></span>{charge.status === "paid"
                      ? t("Pago")
                      : t("Pendente")}</span
                  ></td
                >
              </tr>
            {/each}</tbody
          >
        </table>
      </div>
    </section>
  {/if}
{/if}

<style>
  .onboarding ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
  }
  .onboarding li {
    display: grid;
    grid-template-columns: 28px 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
    border-top: 1px solid var(--border-subtle);
  }
  .onboarding li.done {
    color: var(--muted);
  }
  .step-n {
    width: 24px;
    height: 24px;
    display: grid;
    place-items: center;
    border: 1px solid var(--border);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .done .step-n {
    background: var(--ok);
    border-color: var(--ok);
    color: #fff;
  }
  .export-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 22px;
  }
  .home-head {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }
  .summary-line {
    font-variant-numeric: tabular-nums;
    margin: 0;
  }
  .exception-row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }
  .exception-chip {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
    border-radius: var(--r);
    padding: 6px 12px;
    min-height: 36px;
    font: inherit;
    font-variant-numeric: tabular-nums;
    text-align: left;
    justify-content: flex-start;
    cursor: pointer;
    transition: transform 140ms var(--ease-natural);
  }
  .exception-chip:hover {
    background: var(--surface-alt);
    transform: translateY(-1px);
  }
  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  @media (max-width: 860px) {
    .grid-2 {
      grid-template-columns: 1fr;
    }
  }
</style>
