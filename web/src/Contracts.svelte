<script lang="ts">
  import { Plus } from "lucide-svelte";
  import { onCta } from "./cta.svelte";
  import { api, post } from "./api";
  import { createFormStack } from "./form-stack.svelte";
  import { contractSpec } from "./forms";
  import {
    CONTRACT_STATUS,
    GUARANTEES,
    INDEX_KINDS,
    labelOf,
    rentStatus,
    statusDot,
  } from "./labels";
  import { parseMoneyStrict } from "./masks";
  import type { Data, Field, FormSpec, Notify, Row, SearchSeed } from "./types";
  import { competenceLabel, dateBR, money, plusYear, todayISO } from "./ui";
  import CompetenceBar from "./ui/CompetenceBar.svelte";
  import Drawer from "./ui/Drawer.svelte";
  import FormHost from "./ui/FormHost.svelte";
  import Select from "./ui/Select.svelte";

  let {
    ctaTick,
    section,
    data,
    t,
    reload,
    notify,
    competence,
    setCompetence,
    openCheckout,
    confirmAction,
    seed = null,
  }: {
    ctaTick: number;
    section: "contracts" | "rent";
    data: Data;
    t: (s: string) => string;
    reload: () => Promise<void>;
    notify: Notify;
    competence: string;
    setCompetence: (c: string) => void;
    openCheckout: (cfg: {
      title: string;
      maxCents: number;
      submit: (
        provider: string,
        amountCents: number,
        installments: number,
      ) => Promise<Row>;
    }) => void;
    confirmAction: (msg: string, action: () => Promise<void>) => void;
    seed?: SearchSeed | null;
  } = $props();

  const stack = createFormStack();
  const ctx = () => ({
    t,
    getData: () => data,
    reload,
    notify,
    stack,
  });

  onCta(
    () => ctaTick,
    () => {
      if (section === "contracts") openContract();
      else void generateRent();
    },
  );

  let search = $state("");
  let statusFilter = $state("all");
  let selectedId = $state<string | null>(null);
  let generating = $state(false);
  let appliedSeed = -1;
  let adjustments = $state<Row[]>([]);
  let adjustState = $state<"idle" | "loading" | "ready" | "error">("idle");
  let adjustError = $state("");
  let adjustSeq = 0;

  $effect(() => {
    if (section === "contracts" || section === "rent") selectedId = null;
  });

  $effect(() => {
    if (seed && seed.nonce !== appliedSeed && seed.section === section) {
      appliedSeed = seed.nonce;
      search = seed.term;
    }
  });

  const contracts = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return data.contracts.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      const text =
        `${row.propertyCode ?? ""} ${row.propertyTitle ?? ""} ${row.tenantName ?? ""} ${row.ownerName ?? ""} ${row.id}`.toLowerCase();
      return text.includes(q);
    });
  });
  const rentCharges = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return data.rentCharges.filter((row) => {
      if (statusFilter === "overdue") {
        if (!Number(row.overdue)) return false;
      } else if (statusFilter !== "all" && row.status !== statusFilter) {
        return false;
      }
      const text =
        `${row.propertyCode ?? ""} ${row.propertyTitle ?? ""} ${row.tenantName ?? ""}`.toLowerCase();
      return text.includes(q);
    });
  });
  const selectedContract = $derived(
    section === "contracts"
      ? (data.contracts.find((c) => String(c.id) === selectedId) ?? null)
      : null,
  );
  const selectedRent = $derived(
    section === "rent"
      ? (data.rentCharges.find((r) => String(r.id) === selectedId) ?? null)
      : null,
  );

  $effect(() => {
    const id = selectedContract ? String(selectedContract.id) : "";
    if (!id) {
      adjustSeq += 1;
      adjustments = [];
      adjustState = "idle";
      adjustError = "";
      return;
    }
    void loadAdjustments(id);
  });

  async function loadAdjustments(id: string) {
    const seq = ++adjustSeq;
    adjustState = "loading";
    adjustError = "";
    try {
      const result = await api<{ adjustments: Row[] }>(
        `/api/contracts/${id}/adjustments`,
      );
      if (seq !== adjustSeq) return;
      adjustments = result.adjustments;
      adjustState = "ready";
    } catch (err) {
      if (seq !== adjustSeq) return;
      adjustError =
        err instanceof Error ? err.message : t("Algo falhou aqui dentro.");
      adjustState = "error";
    }
  }

  function openContract(row?: Row) {
    void stack.open(contractSpec(ctx(), row));
  }

  function readjustForm(row: Row): FormSpec {
    return {
      title: t("Reajustar o aluguel"),
      fields: [
        {
          key: "indexKind",
          label: "Índice",
          type: "select",
          options: INDEX_KINDS.filter((o) => o.value !== "none"),
        },
        {
          key: "percentBp",
          label: "Percentual do índice (%)",
          type: "percent",
          required: true,
          min: -50,
          max: 100,
          hint: "Informar o IGP-M/IPCA acumulado do período.",
        },
        { key: "appliedOn", label: "Vale a partir de", type: "date" },
      ],
      initial: {
        indexKind: row.indexKind === "none" ? "igpm" : row.indexKind,
        percentBp: 0,
      },
      submit: async (values) => {
        const result = await post<{ newRentCents: number }>(
          `/api/contracts/${row.id}/readjust`,
          values,
        );
        notify(
          `${t("Aluguel reajustado para")} ${money(result.newRentCents)}.`,
        );
        selectedId = null;
        await reload();
        return String(row.id);
      },
    };
  }

  function renewForm(row: Row): FormSpec {
    return {
      title: t("Renovar o contrato"),
      fields: [
        {
          key: "endDate",
          label: "Novo fim",
          type: "date",
          required: true,
          validate: (value, _values) => {
            if (!value) return "";
            if (String(row.endDate) && value <= String(row.endDate))
              return "O novo fim precisa ser depois do fim atual.";
            return "";
          },
        },
        {
          key: "percentBp",
          label: "Reajuste na renovação (%)",
          type: "percent",
          min: -50,
          max: 100,
          hint: "Deixar em 0 para manter o aluguel.",
        },
        {
          key: "indexKind",
          label: "Índice",
          type: "select",
          options: INDEX_KINDS,
        },
      ],
      initial: {
        endDate: plusYear(String(row.endDate)),
        percentBp: 0,
        indexKind: row.indexKind,
      },
      submit: async (values) => {
        await post(`/api/contracts/${row.id}/renew`, values);
        notify(t("Contrato renovado."));
        selectedId = null;
        await reload();
        return String(row.id);
      },
    };
  }

  function payForm(row: Row): FormSpec {
    const max = Number(row.balanceCents);
    const fields: Field[] = [
      {
        key: "amountCents",
        label: "Valor recebido (R$)",
        type: "money",
        required: true,
        min: 1,
        max,
        hint: "Pagamento parcial: uma parte agora e o resto depois.",
        validate: (value) => {
          if (!value.trim()) return "";
          const cents = parseMoneyStrict(value);
          if (cents === null) return "Valor inválido.";
          if (cents > max) return "O valor não pode passar do saldo em aberto.";
          return "";
        },
      },
      { key: "paidAt", label: "Data do recebimento", type: "date" },
    ];
    return {
      title: t("Registrar o recebimento"),
      fields,
      initial: { amountCents: max, paidAt: todayISO() },
      submit: async (values) => {
        await post(`/api/rent-charges/${row.id}/pay`, values);
        notify(t("Recebimento registrado."));
        await reload();
        return String(row.id);
      },
    };
  }

  function closeContract(row: Row, status: "ended" | "cancelled") {
    confirmAction(
      status === "ended"
        ? t("Encerrar esse contrato? O imóvel volta a ficar disponível.")
        : t(
            "Cancelar esse contrato? As cobranças futuras sem pagamento são canceladas e o imóvel volta a ficar disponível.",
          ),
      async () => {
        await post(`/api/contracts/${row.id}/close`, { status });
        selectedId = null;
        await reload();
      },
    );
  }

  async function generateRent() {
    if (generating) return;
    generating = true;
    try {
      const result = await post<{ created: number }>(
        "/api/rent-charges/generate",
        { competence },
      );
      notify(
        `${result.created} ${t("aluguéis gerados para")} ${competenceLabel(competence)}.`,
        result.created > 0 ? "success" : "info",
      );
      await reload();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : t("Algo falhou aqui dentro."),
        true,
      );
    } finally {
      generating = false;
    }
  }

  function openCheckoutFor(row: Row) {
    openCheckout({
      title: `${t("Aluguel")} ${competenceLabel(competence)} — ${row.propertyCode}`,
      maxCents: Number(row.balanceCents),
      submit: async (provider, amountCents, installments) =>
        (
          await post<{ charge: Row }>(`/api/rent-charges/${row.id}/checkout`, {
            provider,
            amountCents,
            installments,
          })
        ).charge,
    });
  }
</script>

{#if section === "contracts"}
  <div class="toolbar">
    <input
      class="input search"
      placeholder={t("Buscar por imóvel, inquilino ou proprietário…")}
      aria-label={t("Buscar por imóvel, inquilino ou proprietário…")}
      bind:value={search}
    />
    <Select
      bind:value={statusFilter}
      options={[
        { value: "all", label: t("Todos os estados") },
        ...CONTRACT_STATUS.map((o) => ({ ...o, label: t(o.label) })),
      ]}
      label={t("Estado")}
    />
    <span class="spacer"></span>
    <button type="button" class="btn" onclick={() => openContract()}>
      <Plus size={14} aria-hidden="true" />{t("Novo contrato")}
    </button>
  </div>
  <div class="toolbar sub">
    <span class="muted"
      >{data.contracts.filter((c) => c.status === "active").length}
      {t("contratos vigentes")}</span
    >
  </div>
  {#if data.contracts.length === 0}
    <div class="empty">
      <strong>{t("Nenhum contrato aqui ainda.")}</strong>{t(
        "Assinar o primeiro contrato de locação.",
      )}
    </div>
  {:else if contracts.length === 0}
    <div class="empty">
      <strong>{t("Nenhum contrato com esses filtros.")}</strong>
      <div class="empty-action">
        <button
          type="button"
          class="btn"
          onclick={() => {
            search = "";
            statusFilter = "all";
          }}>{t("Limpar filtros")}</button
        >
      </div>
    </div>
  {:else}
    <div class="table-wrap">
      <table>
        <thead
          ><tr
            ><th>{t("Imóvel")}</th><th>{t("Inquilino")}</th><th
              >{t("Proprietário")}</th
            ><th class="num">{t("Aluguel")}</th><th>{t("Vigência")}</th><th
              >{t("Índice")}</th
            ><th>{t("Estado")}</th></tr
          ></thead
        >
        <tbody>
          {#each contracts as ct (ct.id)}
            <tr
              class:clickable={true}
              class:selected={selectedId === ct.id}
              onclick={() => (selectedId = String(ct.id))}
            >
              <td
                ><div class="cell-main">
                  {#if ct.propertyPhoto}<img
                      class="thumb"
                      src={String(ct.propertyPhoto)}
                      alt=""
                    />{/if}
                  <div>
                    <strong>{ct.propertyCode} · {ct.propertyTitle}</strong
                    ><small>{t("vence dia")} {ct.dueDay}</small>
                  </div>
                </div></td
              >
              <td>{ct.tenantName}</td><td>{ct.ownerName}</td>
              <td class="num">{money(ct.rentCents)}</td>
              <td class="num">{dateBR(ct.startDate)} – {dateBR(ct.endDate)}</td>
              <td>{t(labelOf(INDEX_KINDS, ct.indexKind))}</td>
              <td
                ><span class="chip"
                  ><span class="dot {statusDot(String(ct.status))}"></span>{t(
                    labelOf(CONTRACT_STATUS, ct.status),
                  )}</span
                ></td
              >
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{:else}
  <CompetenceBar {competence} {setCompetence} />
  <div class="toolbar">
    <input
      class="input search"
      placeholder={t("Buscar por imóvel ou inquilino…")}
      aria-label={t("Buscar por imóvel ou inquilino…")}
      bind:value={search}
    />
    <Select
      bind:value={statusFilter}
      options={[
        { value: "all", label: t("Todos os estados") },
        { value: "open", label: t("Aberto") },
        { value: "overdue", label: t("Vencido") },
        { value: "paid", label: t("Pago") },
        { value: "cancelled", label: t("Cancelado") },
      ]}
      label={t("Estado")}
    />
    <span class="spacer"></span>
    <button
      type="button"
      class="btn"
      disabled={generating}
      aria-busy={generating}
      onclick={() => void generateRent()}
    >
      <Plus size={14} aria-hidden="true" />{t("Gerar as cobranças do mês")}
    </button>
  </div>
  {#if data.rentCharges.length === 0}
    <div class="empty">
      <strong>{t("Nenhum aluguel neste mês.")}</strong>{t(
        "Gerar cobrança a partir dos contratos vigentes.",
      )}
    </div>
  {:else if rentCharges.length === 0}
    <div class="empty">
      <strong>{t("Nenhum aluguel com esses filtros.")}</strong>
      <div class="empty-action">
        <button
          type="button"
          class="btn"
          onclick={() => {
            search = "";
            statusFilter = "all";
          }}>{t("Limpar filtros")}</button
        >
      </div>
    </div>
  {:else}
    <div class="table-wrap">
      <table>
        <thead
          ><tr
            ><th>{t("Imóvel / inquilino")}</th><th>{t("Vencimento")}</th><th
              class="num">{t("Aluguel")}</th
            ><th class="num">{t("Encargos")}</th><th class="num"
              >{t("Total")}</th
            ><th class="num">{t("Recebido")}</th><th class="num"
              >{t("Saldo")}</th
            ><th>{t("Estado")}</th></tr
          ></thead
        >
        <tbody>
          {#each rentCharges as row (row.id)}
            <tr
              class:clickable={true}
              class:selected={selectedId === row.id}
              onclick={() => (selectedId = String(row.id))}
            >
              <td
                ><div class="cell-main">
                  <div>
                    <strong>{row.propertyCode} · {row.propertyTitle}</strong
                    ><small>{row.tenantName}</small>
                  </div>
                </div></td
              >
              <td class="num">{dateBR(row.dueDate)}</td>
              <td class="num">{money(row.rentCents)}</td>
              <td class="num"
                >{money(
                  Number(row.condoFeeCents) +
                    Number(row.iptuCents) +
                    Number(row.fineCents) +
                    Number(row.interestCents),
                )}</td
              >
              <td class="num">{money(row.totalCents)}</td>
              <td class="num">{money(row.paidCents)}</td>
              <td class="num">{money(row.balanceCents)}</td>
              <td
                ><span class="chip"
                  ><span
                    class="dot {Number(row.overdue)
                      ? 'err'
                      : statusDot(String(row.status))}"
                  ></span>{rentStatus(row, t)}</span
                ></td
              >
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{/if}

{#if selectedContract}
  <Drawer
    title={`${selectedContract.propertyCode} · ${selectedContract.propertyTitle}`}
    subtitle={`${selectedContract.tenantName} · ${selectedContract.ownerName}`}
    {t}
    onclose={() => (selectedId = null)}
  >
    <dl class="detail-grid">
      <div>
        <dt>{t("Inquilino")}</dt>
        <dd>{selectedContract.tenantName}</dd>
      </div>
      <div>
        <dt>{t("Proprietário")}</dt>
        <dd>{selectedContract.ownerName}</dd>
      </div>
      <div>
        <dt>{t("Aluguel")}</dt>
        <dd>{money(selectedContract.rentCents)}</dd>
      </div>
      <div>
        <dt>{t("Taxa de administração")}</dt>
        <dd>
          {(Number(selectedContract.adminFeeBp) / 100).toLocaleString("pt-BR")}%
        </dd>
      </div>
      <div>
        <dt>{t("Garantia")}</dt>
        <dd>{t(labelOf(GUARANTEES, selectedContract.guarantee))}</dd>
      </div>
      <div>
        <dt>{t("Caução")}</dt>
        <dd>{money(selectedContract.depositCents)}</dd>
      </div>
      <div>
        <dt>{t("Reajuste")}</dt>
        <dd>
          {t(labelOf(INDEX_KINDS, selectedContract.indexKind))} · {t("mês")}
          {selectedContract.readjustMonth}
        </dd>
      </div>
      <div>
        <dt>{t("Vigência")}</dt>
        <dd>
          {dateBR(selectedContract.startDate)} – {dateBR(
            selectedContract.endDate,
          )}
        </dd>
      </div>
      <div>
        <dt>{t("Dia do vencimento")}</dt>
        <dd>{selectedContract.dueDay}</dd>
      </div>
      <div>
        <dt>{t("Estado")}</dt>
        <dd>
          <span class="chip"
            ><span class="dot {statusDot(String(selectedContract.status))}"
            ></span>{t(labelOf(CONTRACT_STATUS, selectedContract.status))}</span
          >
        </dd>
      </div>
      <div class="wide">
        <dt>{t("Observações")}</dt>
        <dd>{selectedContract.notes || "—"}</dd>
      </div>
    </dl>
    <h4 class="history-title">{t("Histórico de reajustes")}</h4>
    {#if adjustState === "loading"}
      <p class="muted" role="status">{t("Carregando…")}</p>
    {:else if adjustState === "error"}
      <div class="error-row" role="alert">
        <span>{adjustError}</span>
        <button
          type="button"
          class="btn"
          onclick={() => loadAdjustments(String(selectedContract.id))}
          >{t("Tentar de novo")}</button
        >
      </div>
    {:else if adjustments.length === 0}
      <p class="muted">{t("Nenhum reajuste registrado ainda.")}</p>
    {:else}
      <ul class="history">
        {#each adjustments as adjustment (adjustment.id)}
          <li>
            <span>
              {dateBR(adjustment.appliedOn)} · {t(
                labelOf(INDEX_KINDS, adjustment.indexKind),
              )}
              {Number(adjustment.percentBp) / 100}%
            </span>
            <span class="muted"
              >{money(adjustment.oldRentCents)} → {money(
                adjustment.newRentCents,
              )}</span
            >
          </li>
        {/each}
      </ul>
    {/if}
    <div class="detail-actions">
      <button
        type="button"
        class="btn"
        onclick={() => openContract(selectedContract)}>{t("Editar")}</button
      >
      <button
        type="button"
        class="btn"
        onclick={() => void stack.open(readjustForm(selectedContract))}
        >{t("Reajustar pelo índice")}</button
      >
      <button
        type="button"
        class="btn"
        onclick={() => void stack.open(renewForm(selectedContract))}
        >{t("Renovar")}</button
      >
      {#if selectedContract.status === "active"}
        <button
          type="button"
          class="btn"
          onclick={() => closeContract(selectedContract, "ended")}
          >{t("Encerrar")}</button
        >
        <button
          type="button"
          class="btn btn-danger"
          onclick={() => closeContract(selectedContract, "cancelled")}
          >{t("Cancelar o contrato")}</button
        >
      {/if}
    </div>
  </Drawer>
{:else if selectedRent}
  <Drawer
    title={`${selectedRent.propertyCode} · ${selectedRent.tenantName}`}
    subtitle={dateBR(selectedRent.dueDate)}
    {t}
    onclose={() => (selectedId = null)}
  >
    <dl class="detail-grid">
      <div>
        <dt>{t("Aluguel")}</dt>
        <dd>{money(selectedRent.rentCents)}</dd>
      </div>
      <div>
        <dt>{t("Condomínio")}</dt>
        <dd>{money(selectedRent.condoFeeCents)}</dd>
      </div>
      <div>
        <dt>{t("IPTU")}</dt>
        <dd>{money(selectedRent.iptuCents)}</dd>
      </div>
      <div>
        <dt>{t("Multa")}</dt>
        <dd>{money(selectedRent.fineCents)}</dd>
      </div>
      <div>
        <dt>{t("Juros de mora")}</dt>
        <dd>{money(selectedRent.interestCents)}</dd>
      </div>
      <div>
        <dt>{t("Total")}</dt>
        <dd>{money(selectedRent.totalCents)}</dd>
      </div>
      <div>
        <dt>{t("Recebido")}</dt>
        <dd>{money(selectedRent.paidCents)}</dd>
      </div>
      <div>
        <dt>{t("Saldo")}</dt>
        <dd>{money(selectedRent.balanceCents)}</dd>
      </div>
      <div>
        <dt>{t("Estado")}</dt>
        <dd>
          <span class="chip"
            ><span
              class="dot {Number(selectedRent.overdue)
                ? 'err'
                : statusDot(String(selectedRent.status))}"
            ></span>{rentStatus(selectedRent, t)}</span
          >
        </dd>
      </div>
    </dl>
    {#if selectedRent.status === "open"}
      <div class="detail-actions">
        <button
          type="button"
          class="btn btn-primary"
          onclick={() => openCheckoutFor(selectedRent)}
          >{t("Cobrar por Pix ou cartão")}</button
        >
        <button
          type="button"
          class="btn"
          onclick={() => void stack.open(payForm(selectedRent))}
          >{t("Registrar o recebimento")}</button
        >
        <button
          type="button"
          class="btn btn-danger"
          onclick={() =>
            confirmAction(
              t(
                "Cancelar essa cobrança? O valor deixa de contar como a receber.",
              ),
              async () => {
                await post(`/api/rent-charges/${selectedRent.id}/cancel`, {});
                selectedId = null;
                await reload();
              },
            )}>{t("Cancelar a cobrança")}</button
        >
      </div>
    {/if}
    {#if Number(selectedRent.paidCents) > 0}
      <div class="detail-actions">
        <a
          class="btn"
          href={`/api/rent-charges/${selectedRent.id}/receipt`}
          target="_blank"
          rel="noopener">{t("Abrir o recibo")}</a
        >
      </div>
    {/if}
  </Drawer>
{/if}

<FormHost {stack} {t} />

<style>
  .toolbar.sub {
    margin-top: -6px;
  }
  .empty-action {
    margin-top: 12px;
    display: flex;
    justify-content: center;
  }
  .history-title {
    margin: 16px 0 4px;
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .history {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--border-subtle);
  }
  .history li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 0;
    border-bottom: 1px solid var(--border-subtle);
    font-variant-numeric: tabular-nums;
    flex-wrap: wrap;
  }
  .error-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    color: var(--err);
    margin: 8px 0;
  }
  .detail-grid .wide {
    grid-column: 1 / -1;
  }
</style>
