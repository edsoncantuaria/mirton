<script lang="ts">
  import { MessageCircle, Phone, Plus } from "lucide-svelte";
  import { onCta } from "./cta.svelte";
  import { post, put } from "./api";
  import { createFormStack } from "./form-stack.svelte";
  import { statusDot } from "./labels";
  import { parseMoneyStrict, telHref, whatsappHref } from "./masks";
  import type { Data, FormSpec, Notify, Row, SearchSeed } from "./types";
  import { competenceLabel, dateBR, money } from "./ui";
  import CompetenceBar from "./ui/CompetenceBar.svelte";
  import Drawer from "./ui/Drawer.svelte";
  import FormHost from "./ui/FormHost.svelte";
  import Select from "./ui/Select.svelte";

  let {
    ctaTick,
    data,
    t,
    reload,
    notify,
    competence,
    setCompetence,
    confirmAction,
    seed = null,
  }: {
    ctaTick: number;
    data: Data;
    t: (s: string) => string;
    reload: () => Promise<void>;
    notify: Notify;
    competence: string;
    setCompetence: (c: string) => void;
    confirmAction: (msg: string, action: () => Promise<void>) => void;
    seed?: SearchSeed | null;
  } = $props();

  const stack = createFormStack();
  onCta(
    () => ctaTick,
    () => void generatePayouts(),
  );

  let search = $state("");
  let statusFilter = $state("all");
  let selectedId = $state<string | null>(null);
  let generating = $state(false);
  let appliedSeed = -1;

  $effect(() => {
    if (seed && seed.nonce !== appliedSeed && seed.section === "payouts") {
      appliedSeed = seed.nonce;
      search = seed.term;
    }
  });

  const payouts = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return data.payouts.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      const text =
        `${row.ownerName ?? ""} ${row.propertyCode ?? ""} ${row.propertyTitle ?? ""}`.toLowerCase();
      return text.includes(q);
    });
  });
  const selected = $derived(
    data.payouts.find((row) => String(row.id) === selectedId) ?? null,
  );

  function payoutForm(row: Row): FormSpec {
    const max = Number(row.grossCents);
    return {
      title: t("Ajustar o repasse"),
      fields: [
        {
          key: "deductionsCents",
          label: "Descontos (R$)",
          type: "money",
          min: 0,
          max,
          hint: "Manutenção, IPTU ou outro desconto do proprietário.",
          validate: (value) => {
            if (!value.trim()) return "";
            const cents = parseMoneyStrict(value);
            if (cents === null) return "Valor inválido.";
            if (cents > max) return "Os descontos não podem passar do bruto.";
            return "";
          },
        },
        { key: "notes", label: "Observações", type: "textarea" },
      ],
      initial: {
        deductionsCents: Number(row.deductionsCents ?? 0),
        notes: row.notes ?? "",
      },
      submit: async (values) => {
        await put(`/api/payouts/${row.id}`, values);
        notify(t("Repasse ajustado."));
        await reload();
        return String(row.id);
      },
    };
  }

  async function generatePayouts() {
    if (generating) return;
    generating = true;
    try {
      const result = await post<{ created: number }>("/api/payouts/generate", {
        competence,
      });
      notify(
        `${result.created} ${t("repasses gerados para")} ${competenceLabel(competence)}.`,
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

  function payPayout(row: Row) {
    confirmAction(
      t("Marcar esse repasse como pago? Essa ação não pode ser desfeita."),
      async () => {
        await post(`/api/payouts/${row.id}/pay`, {});
        selectedId = null;
        await reload();
      },
    );
  }
</script>

<CompetenceBar {competence} {setCompetence} />
<div class="toolbar">
  <input
    class="input search"
    placeholder={t("Buscar por proprietário ou imóvel…")}
    aria-label={t("Buscar por proprietário ou imóvel…")}
    bind:value={search}
  />
  <Select
    bind:value={statusFilter}
    options={[
      { value: "all", label: t("Todos os estados") },
      { value: "pending", label: t("Pendente") },
      { value: "paid", label: t("Pago") },
    ]}
    label={t("Estado")}
  />
  <span class="spacer"></span>
  <button
    type="button"
    class="btn"
    disabled={generating}
    aria-busy={generating}
    onclick={() => void generatePayouts()}
  >
    <Plus size={14} aria-hidden="true" />{t("Gerar repasses do mês")}
  </button>
</div>
<div class="toolbar sub">
  <span class="muted"
    >{t(
      "Repassar ao proprietário o aluguel recebido, menos a taxa de administração.",
    )}</span
  >
</div>
{#if data.payouts.length === 0}
  <div class="empty">
    <strong>{t("Nenhum repasse neste mês.")}</strong>{t(
      "Gerar os repasses a partir dos aluguéis recebidos.",
    )}
  </div>
{:else if payouts.length === 0}
  <div class="empty">
    <strong>{t("Nenhum repasse com esses filtros.")}</strong>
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
          ><th>{t("Proprietário / imóvel")}</th><th class="num"
            >{t("Recebido")}</th
          ><th class="num">{t("Taxa")}</th><th class="num">{t("Descontos")}</th
          ><th class="num">{t("Líquido")}</th><th>{t("Estado")}</th></tr
        ></thead
      >
      <tbody>
        {#each payouts as row (row.id)}
          <tr
            class:clickable={true}
            class:selected={selectedId === row.id}
            onclick={() => (selectedId = String(row.id))}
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
  <Drawer
    title={String(selected.ownerName)}
    subtitle={`${selected.propertyCode} · ${selected.propertyTitle} · ${competenceLabel(competence)}`}
    {t}
    onclose={() => (selectedId = null)}
  >
    <dl class="detail-grid">
      <div>
        <dt>{t("Chave Pix do proprietário")}</dt>
        <dd>{selected.ownerPixKey || "—"}</dd>
      </div>
      <div>
        <dt>{t("Recebido")}</dt>
        <dd>{money(selected.grossCents)}</dd>
      </div>
      <div>
        <dt>{t("Taxa")}</dt>
        <dd>
          {money(selected.adminFeeCents)} ({(
            Number(selected.adminFeeBp) / 100
          ).toLocaleString("pt-BR")}%)
        </dd>
      </div>
      <div>
        <dt>{t("Descontos")}</dt>
        <dd>{money(selected.deductionsCents)}</dd>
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
        <dt>{t("Estado")}</dt>
        <dd>
          <span class="chip"
            ><span class="dot {statusDot(String(selected.status))}"
            ></span>{selected.status === "paid"
              ? t("Pago")
              : t("Pendente")}</span
          >
        </dd>
      </div>
      <div class="wide">
        <dt>{t("Observações")}</dt>
        <dd>{selected.notes || "—"}</dd>
      </div>
    </dl>
    {#if selected.ownerPhone}
      <div class="contact-row">
        <a class="btn" href={telHref(String(selected.ownerPhone))}>
          <Phone size={14} aria-hidden="true" />{t("Ligar")}
        </a>
        <a
          class="btn"
          href={whatsappHref(String(selected.ownerPhone))}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={14} aria-hidden="true" />{t("WhatsApp")}
        </a>
      </div>
    {/if}
    <div class="detail-actions">
      {#if selected.status === "pending"}
        <button
          type="button"
          class="btn"
          onclick={() => void stack.open(payoutForm(selected))}
          >{t("Ajustar descontos")}</button
        >
        <button
          type="button"
          class="btn btn-primary"
          onclick={() => payPayout(selected)}>{t("Marcar como pago")}</button
        >
      {/if}
      <a
        class="btn"
        href={`/api/payouts/${selected.id}/statement`}
        target="_blank"
        rel="noopener">{t("Extrato do repasse")}</a
      >
    </div>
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
  .detail-grid .wide {
    grid-column: 1 / -1;
  }
  .contact-row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 10px;
  }
</style>
