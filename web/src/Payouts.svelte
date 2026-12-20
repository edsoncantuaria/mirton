<script lang="ts">
  import { onCta } from "./cta.svelte";
  import { post, put } from "./api";
  import { statusDot } from "./labels";
  import type { Data, Field, Row } from "./types";
  import { competenceLabel, dateBR, money } from "./ui";
  import CompetenceBar from "./ui/CompetenceBar.svelte";
  import FormModal from "./ui/FormModal.svelte";

  let {
    ctaTick,
    data,
    t,
    reload,
    notify,
    competence,
    setCompetence,
  }: {
    ctaTick: number;
    data: Data;
    t: (s: string) => string;
    reload: () => Promise<void>;
    notify: (msg: string, error?: boolean) => void;
    competence: string;
    setCompetence: (c: string) => void;
  } = $props();
  onCta(
    () => ctaTick,
    () => void generatePayouts(),
  );

  let selected = $state<Row | null>(null);
  let form = $state<{
    title: string;
    fields: Field[];
    initial: Row;
    submit: (v: Record<string, string | number>) => Promise<void>;
  } | null>(null);
  function payoutForm(row: Row) {
    form = {
      title: t("Ajustar o repasse"),
      fields: [
        {
          key: "deductionsCents",
          label: "Descontos (R$)",
          type: "money",
          hint: "Manutenção, IPTU ou outro desconto do proprietário.",
        },
        { key: "notes", label: "Observações", type: "textarea" },
      ],
      initial: row,
      submit: async (values) => {
        await put(`/api/payouts/${row.id}`, values);
        notify(t("Repasse ajustado."));
        selected = null;
        await reload();
      },
    };
  }
  async function generatePayouts() {
    try {
      const result = await post<{ created: number }>("/api/payouts/generate", {
        competence,
      });
      notify(
        `${result.created} ${t("repasses gerados para")} ${competenceLabel(competence)}.`,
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

<CompetenceBar {competence} {setCompetence} />
<div class="toolbar">
  <span class="muted"
    >{t(
      "Repassar ao proprietário o aluguel recebido, menos a taxa de administração.",
    )}</span
  >
  <span class="spacer"></span>
</div>
{#if data.payouts.length === 0}
  <div class="empty">
    <strong>{t("Nenhum repasse neste mês.")}</strong>{t(
      "Gerar os repasses a partir dos aluguéis recebidos.",
    )}
  </div>
{:else}
  <div class="table-wrap">
    <table>
      <thead
        ><tr
          ><th>{t("Proprietário / imóvel")}</th><th class="num"
            >{t("Recebido")}</th
          ><th class="num">{t("Taxa")}</th><th class="num">{t("Descontos")}</th
          ><th class="num">{t("Líquido")}</th><th>{t("Estado")}</th></tr
        ></thead
      >
      <tbody>
        {#each data.payouts as row (row.id)}
          <tr
            class:selected={selected?.id === row.id}
            onclick={() => (selected = row)}
          >
            <td
              ><div class="cell-main">
                <div>
                  <strong>{row.ownerName}</strong><small
                    >{row.propertyCode} · {row.propertyTitle}</small
                  >
                </div>
              </div></td
            >
            <td class="num">{money(row.grossCents)}</td>
            <td class="num"
              >{money(row.adminFeeCents)} ({(
                Number(row.adminFeeBp) / 100
              ).toLocaleString("pt-BR")}%)</td
            >
            <td class="num">{money(row.deductionsCents)}</td>
            <td class="num"><strong>{money(row.netCents)}</strong></td>
            <td
              ><span class="chip"
                ><span class="dot {statusDot(String(row.status))}"
                ></span>{row.status === "paid"
                  ? t("Pago")
                  : t("Pendente")}</span
              ></td
            >
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}
{#if selected}
  <section class="detail">
    <div class="detail-head">
      <h3>{selected.ownerName} · {competenceLabel(competence)}</h3>
      <button
        class="icon-btn"
        aria-label={t("Fechar")}
        onclick={() => (selected = null)}>×</button
      >
    </div>
    <dl class="detail-grid">
      <div>
        <dt>{t("Chave Pix do proprietário")}</dt>
        <dd>{selected.ownerPixKey || "—"}</dd>
      </div>
      <div>
        <dt>{t("Líquido")}</dt>
        <dd>{money(selected.netCents)}</dd>
      </div>
      <div>
        <dt>{t("Pago em")}</dt>
        <dd>{selected.paidAt ? dateBR(selected.paidAt) : "—"}</dd>
      </div>
      <div>
        <dt>{t("Observações")}</dt>
        <dd>{selected.notes || "—"}</dd>
      </div>
    </dl>
    {#if selected.status === "pending"}
      <div class="detail-actions">
        <button class="btn" onclick={() => selected && payoutForm(selected)}
          >{t("Ajustar descontos")}</button
        >
        <button
          class="btn btn-primary"
          onclick={async () => {
            await post(`/api/payouts/${selected?.id}/pay`, {});
            notify(t("Repasse pago."));
            selected = null;
            await reload();
          }}>{t("Marcar como pago")}</button
        >
      </div>
    {/if}
  </section>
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
