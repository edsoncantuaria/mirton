<script lang="ts">
  import { onCta } from "./cta.svelte";
  import { post, put } from "./api";
  import {
    CONTRACT_STATUS,
    GUARANTEES,
    INDEX_KINDS,
    labelOf,
    rentStatus,
    statusDot,
  } from "./labels";
  import type { Data, Field, Row } from "./types";
  import { competenceLabel, dateBR, money, plusYear } from "./ui";
  import CompetenceBar from "./ui/CompetenceBar.svelte";
  import FormModal from "./ui/FormModal.svelte";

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
  }: {
    ctaTick: number;
    section: "contracts" | "rent";
    data: Data;
    t: (s: string) => string;
    reload: () => Promise<void>;
    notify: (msg: string, error?: boolean) => void;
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
  } = $props();
  onCta(
    () => ctaTick,
    () => (section === "contracts" ? contractForm() : void generateRent()),
  );

  let selected = $state<Row | null>(null);
  let form = $state<{
    title: string;
    fields: Field[];
    initial: Row;
    submit: (v: Record<string, string | number>) => Promise<void>;
  } | null>(null);
  const owners = $derived(data.people.filter((p) => p.kind === "owner"));
  const tenants = $derived(data.people.filter((p) => p.kind === "tenant"));

  function contractForm(row?: Row) {
    form = {
      title: row ? t("Editar o contrato") : t("Assinar um contrato"),
      fields: [
        {
          key: "propertyId",
          label: "Imóvel",
          type: "select",
          required: true,
          options: data.properties.map((p) => ({
            value: String(p.id),
            label: `${p.code} · ${p.title}`,
          })),
        },
        {
          key: "ownerId",
          label: "Proprietário",
          type: "select",
          required: true,
          options: owners.map((p) => ({
            value: String(p.id),
            label: String(p.name),
          })),
        },
        {
          key: "tenantId",
          label: "Inquilino",
          type: "select",
          required: true,
          options: tenants.map((p) => ({
            value: String(p.id),
            label: String(p.name),
          })),
        },
        { key: "startDate", label: "Início", type: "date", required: true },
        { key: "endDate", label: "Fim", type: "date", required: true },
        {
          key: "rentCents",
          label: "Aluguel (R$)",
          type: "money",
          required: true,
        },
        { key: "dueDay", label: "Dia do vencimento", type: "int" },
        {
          key: "indexKind",
          label: "Índice de reajuste",
          type: "select",
          options: INDEX_KINDS,
        },
        { key: "readjustMonth", label: "Mês do reajuste (1-12)", type: "int" },
        {
          key: "adminFeeBp",
          label: "Taxa de administração (%)",
          type: "percent",
        },
        {
          key: "guarantee",
          label: "Garantia",
          type: "select",
          options: GUARANTEES,
        },
        { key: "depositCents", label: "Caução (R$)", type: "money" },
        {
          key: "status",
          label: "Estado",
          type: "select",
          options: CONTRACT_STATUS,
        },
        { key: "notes", label: "Observações", type: "textarea" },
      ],
      initial: row ?? {
        propertyId: data.properties[0]?.id ?? "",
        ownerId: owners[0]?.id ?? "",
        tenantId: tenants[0]?.id ?? "",
        dueDay: 10,
        indexKind: "igpm",
        readjustMonth: 1,
        adminFeeBp: 1000,
        guarantee: "fiador",
        status: "active",
      },
      submit: async (values) => {
        if (row) await put(`/api/contracts/${row.id}`, values);
        else await post("/api/contracts", values);
        notify(t("Contrato salvo."));
        await reload();
      },
    };
  }
  function readjustForm(row: Row) {
    form = {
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
        selected = null;
        await reload();
      },
    };
  }
  function renewForm(row: Row) {
    form = {
      title: t("Renovar o contrato"),
      fields: [
        { key: "endDate", label: "Novo fim", type: "date", required: true },
        {
          key: "percentBp",
          label: "Reajuste na renovação (%)",
          type: "percent",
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
        selected = null;
        await reload();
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
        selected = null;
        await reload();
      },
    );
  }
  function payForm(row: Row) {
    form = {
      title: t("Registrar o recebimento"),
      fields: [
        {
          key: "amountCents",
          label: "Valor recebido (R$)",
          type: "money",
          required: true,
          hint: "Pagamento parcial: uma parte agora e o resto depois.",
        },
        { key: "paidAt", label: "Data do recebimento", type: "date" },
      ],
      initial: { amountCents: row.balanceCents },
      submit: async (values) => {
        await post(`/api/rent-charges/${row.id}/pay`, values);
        notify(t("Recebimento registrado."));
        selected = null;
        await reload();
      },
    };
  }
  async function generateRent() {
    try {
      const result = await post<{ created: number }>(
        "/api/rent-charges/generate",
        { competence },
      );
      notify(
        `${result.created} ${t("aluguéis gerados para")} ${competenceLabel(competence)}.`,
      );
      await reload();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : t("Algo falhou aqui dentro."),
        true,
      );
    }
  }
</script>

{#if section === "contracts"}
  <div class="toolbar">
    <span class="muted"
      >{data.contracts.filter((c) => c.status === "active").length}
      {t("contratos vigentes")}</span
    >
    <span class="spacer"></span>
  </div>
  {#if data.contracts.length === 0}
    <div class="empty">
      <strong>{t("Nenhum contrato aqui ainda.")}</strong>{t(
        "Assinar o primeiro contrato de locação.",
      )}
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
          {#each data.contracts as ct (ct.id)}
            <tr
              class:selected={selected?.id === ct.id}
              onclick={() => (selected = ct)}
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
  {#if selected && section === "contracts"}
    <section class="detail">
      <div class="detail-head">
        <h3>{selected.propertyCode} · {selected.propertyTitle}</h3>
        <button
          class="icon-btn"
          aria-label={t("Fechar")}
          onclick={() => (selected = null)}>×</button
        >
      </div>
      <dl class="detail-grid">
        <div>
          <dt>{t("Inquilino")}</dt>
          <dd>{selected.tenantName}</dd>
        </div>
        <div>
          <dt>{t("Proprietário")}</dt>
          <dd>{selected.ownerName}</dd>
        </div>
        <div>
          <dt>{t("Aluguel")}</dt>
          <dd>{money(selected.rentCents)}</dd>
        </div>
        <div>
          <dt>{t("Taxa de administração")}</dt>
          <dd>
            {(Number(selected.adminFeeBp) / 100).toLocaleString("pt-BR")}%
          </dd>
        </div>
        <div>
          <dt>{t("Garantia")}</dt>
          <dd>{t(labelOf(GUARANTEES, selected.guarantee))}</dd>
        </div>
        <div>
          <dt>{t("Caução")}</dt>
          <dd>{money(selected.depositCents)}</dd>
        </div>
        <div>
          <dt>{t("Reajuste")}</dt>
          <dd>
            {t(labelOf(INDEX_KINDS, selected.indexKind))} · {t("mês")}
            {selected.readjustMonth}
          </dd>
        </div>
        <div>
          <dt>{t("Observações")}</dt>
          <dd>{selected.notes || "—"}</dd>
        </div>
      </dl>
      <div class="detail-actions">
        <button class="btn" onclick={() => contractForm(selected ?? undefined)}
          >{t("Editar")}</button
        >
        <button class="btn" onclick={() => selected && readjustForm(selected)}
          >{t("Reajustar pelo índice")}</button
        >
        <button class="btn" onclick={() => selected && renewForm(selected)}
          >{t("Renovar")}</button
        >
        {#if selected.status === "active"}
          <button
            class="btn"
            onclick={() => selected && closeContract(selected, "ended")}
            >{t("Encerrar")}</button
          >
          <button
            class="btn btn-danger"
            onclick={() => selected && closeContract(selected, "cancelled")}
            >{t("Cancelar o contrato")}</button
          >
        {/if}
      </div>
    </section>
  {/if}
{:else}
  <CompetenceBar {competence} {setCompetence} />
  <div class="toolbar">
    <span class="muted"
      >{t("Gerar os aluguéis do mês a partir dos contratos vigentes.")}</span
    >
    <span class="spacer"></span>
  </div>
  {#if data.rentCharges.length === 0}
    <div class="empty">
      <strong>{t("Nenhum aluguel neste mês.")}</strong>{t(
        "Gerar cobrança a partir dos contratos vigentes.",
      )}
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
          {#each data.rentCharges as row (row.id)}
            <tr
              class:selected={selected?.id === row.id}
              onclick={() => (selected = row)}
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
  {#if selected && section === "rent"}
    <section class="detail">
      <div class="detail-head">
        <h3>{selected.propertyCode} · {selected.tenantName}</h3>
        <button
          class="icon-btn"
          aria-label={t("Fechar")}
          onclick={() => (selected = null)}>×</button
        >
      </div>
      <dl class="detail-grid">
        <div>
          <dt>{t("Aluguel")}</dt>
          <dd>{money(selected.rentCents)}</dd>
        </div>
        <div>
          <dt>{t("Condomínio")}</dt>
          <dd>{money(selected.condoFeeCents)}</dd>
        </div>
        <div>
          <dt>{t("IPTU")}</dt>
          <dd>{money(selected.iptuCents)}</dd>
        </div>
        <div>
          <dt>{t("Multa")}</dt>
          <dd>{money(selected.fineCents)}</dd>
        </div>
        <div>
          <dt>{t("Juros de mora")}</dt>
          <dd>{money(selected.interestCents)}</dd>
        </div>
        <div>
          <dt>{t("Saldo")}</dt>
          <dd>{money(selected.balanceCents)}</dd>
        </div>
      </dl>
      {#if selected.status === "open"}
        <div class="detail-actions">
          <button
            class="btn btn-primary"
            onclick={() =>
              selected &&
              openCheckout({
                title: `${t("Aluguel")} ${competenceLabel(competence)} — ${selected.propertyCode}`,
                maxCents: Number(selected.balanceCents),
                submit: async (provider, amountCents, installments) =>
                  (
                    await post<{ charge: Row }>(
                      `/api/rent-charges/${selected?.id}/checkout`,
                      { provider, amountCents, installments },
                    )
                  ).charge,
              })}>{t("Cobrar por Pix ou cartão")}</button
          >
          <button class="btn" onclick={() => selected && payForm(selected)}
            >{t("Registrar o recebimento")}</button
          >
          <button
            class="btn btn-danger"
            onclick={() =>
              confirmAction(
                t(
                  "Cancelar essa cobrança? O valor deixa de contar como a receber.",
                ),
                async () => {
                  await post(`/api/rent-charges/${selected?.id}/cancel`, {});
                  selected = null;
                  await reload();
                },
              )}>{t("Cancelar a cobrança")}</button
          >
        </div>
      {/if}
      {#if Number(selected.paidCents) > 0}
        <div class="detail-actions">
          <a
            class="btn"
            href={`/api/rent-charges/${selected.id}/receipt`}
            target="_blank"
            rel="noopener">{t("Abrir o recibo")}</a
          >
        </div>
      {/if}
    </section>
  {/if}
{/if}

{#if form}
  <FormModal
    title={form.title}
    fields={form.fields}
    initial={form.initial}
    submitLabel={t("Salvar")}
    {t}
    onclose={() => (form = null)}
    onsubmit={form.submit}
  />
{/if}
