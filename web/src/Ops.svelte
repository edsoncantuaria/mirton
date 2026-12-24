<script lang="ts">
  import { Plus } from "lucide-svelte";
  import { onCta } from "./cta.svelte";
  import { del, post } from "./api";
  import { createFormStack } from "./form-stack.svelte";
  import { inspectionSpec, ticketSpec } from "./forms";
  import { labelOf, opt, statusDot } from "./labels";
  import type { Data, FormSpec, Notify, Row, SearchSeed } from "./types";
  import { dateBR, money, todayISO } from "./ui";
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
    confirmAction,
    seed = null,
  }: {
    ctaTick: number;
    section: "inspections" | "tickets";
    data: Data;
    t: (s: string) => string;
    reload: () => Promise<void>;
    notify: Notify;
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
      if (section === "inspections") openInspection();
      else openTicket();
    },
  );

  let search = $state("");
  let statusFilter = $state("all");
  let selectedId = $state<string | null>(null);
  let applying = $state(false);
  let appliedSeed = -1;

  $effect(() => {
    if (section === "inspections" || section === "tickets") selectedId = null;
  });
  $effect(() => {
    if (seed && seed.nonce !== appliedSeed && seed.section === section) {
      appliedSeed = seed.nonce;
      search = seed.term;
    }
  });

  const INSPECTION_KINDS = opt([
    ["entry", "Entrada"],
    ["exit", "Saída"],
    ["periodic", "Periódica"],
  ]);
  const INSPECTION_STATUS = opt([
    ["scheduled", "Agendada"],
    ["draft", "Rascunho"],
    ["done", "Concluída"],
    ["cancelled", "Cancelada"],
  ]);
  const CONDITIONS = opt([
    ["ok", "Bom"],
    ["worn", "Desgastado"],
    ["damaged", "Danificado"],
  ]);
  const TICKET_STATUS = opt([
    ["open", "Aberto"],
    ["in_progress", "Em andamento"],
    ["done", "Concluído"],
    ["cancelled", "Cancelado"],
  ]);
  const PRIORITIES = opt([
    ["low", "Baixa"],
    ["normal", "Normal"],
    ["high", "Alta"],
    ["urgent", "Urgente"],
  ]);
  const RESPONSIBLE = opt([
    ["owner", "Proprietário"],
    ["tenant", "Inquilino"],
    ["agency", "Imobiliária"],
  ]);

  const inspections = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return data.inspections.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      const text =
        `${row.propertyCode ?? ""} ${row.propertyTitle ?? ""} ${row.inspector ?? ""} ${row.notes ?? ""}`.toLowerCase();
      return text.includes(q);
    });
  });
  const tickets = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return data.tickets.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      const text =
        `${row.title ?? ""} ${row.category ?? ""} ${row.propertyCode ?? ""} ${row.propertyTitle ?? ""}`.toLowerCase();
      return text.includes(q);
    });
  });
  const selectedInspection = $derived(
    section === "inspections"
      ? (data.inspections.find((i) => String(i.id) === selectedId) ?? null)
      : null,
  );
  const selectedTicket = $derived(
    section === "tickets"
      ? (data.tickets.find((i) => String(i.id) === selectedId) ?? null)
      : null,
  );
  const inspectionContract = $derived(
    selectedInspection?.contractId
      ? data.contracts.find(
          (c) => String(c.id) === String(selectedInspection.contractId),
        )
      : null,
  );

  function openInspection(row?: Row) {
    void stack.open(inspectionSpec(ctx(), row));
  }
  function openTicket(row?: Row) {
    void stack.open(ticketSpec(ctx(), row));
  }
  function errorMessage(err: unknown) {
    return err instanceof Error ? err.message : t("Algo falhou aqui dentro.");
  }

  async function act(run: () => Promise<unknown>, okMsg: string, close = true) {
    if (applying) return;
    applying = true;
    try {
      await run();
      notify(okMsg);
      if (close) selectedId = null;
      await reload();
    } catch (err) {
      notify(errorMessage(err), true);
    } finally {
      applying = false;
    }
  }

  function rescheduleForm(row: Row): FormSpec {
    return {
      title: t("Remarcar a vistoria"),
      fields: [
        { key: "heldOn", label: "Nova data", type: "date", required: true },
      ],
      initial: { heldOn: String(row.heldOn ?? todayISO()) },
      submit: async (values) => {
        await post(`/api/inspections/${row.id}/status`, {
          status: "scheduled",
          heldOn: values.heldOn,
        });
        notify(t("Vistoria remarcada."));
        await reload();
        return String(row.id);
      },
    };
  }

  function itemForm(inspection: Row): FormSpec {
    return {
      title: t("Adicionar um item da vistoria"),
      fields: [
        { key: "room", label: "Cômodo", required: true },
        { key: "item", label: "Item", required: true },
        {
          key: "condition",
          label: "Estado",
          type: "select",
          options: CONDITIONS,
        },
        { key: "photo", label: "Foto do item", type: "photo" },
        { key: "notes", label: "Observações", type: "textarea" },
      ],
      initial: { condition: "ok" },
      submit: async (values) => {
        await post(`/api/inspections/${inspection.id}/items`, values);
        notify(t("Item registrado."));
        await reload();
      },
    };
  }

  function cancelInspection(row: Row) {
    confirmAction(
      t("Cancelar essa vistoria? Os itens registrados continuam salvos."),
      async () => {
        await post(`/api/inspections/${row.id}/status`, {
          status: "cancelled",
        });
        selectedId = null;
        await reload();
      },
    );
  }
  function cancelTicket(row: Row) {
    confirmAction(t("Cancelar esse chamado?"), async () => {
      await post(`/api/tickets/${row.id}/status`, { status: "cancelled" });
      selectedId = null;
      await reload();
    });
  }
  function deleteTicket(row: Row) {
    confirmAction(t("Apagar esse chamado?"), async () => {
      await del(`/api/tickets/${row.id}`);
      selectedId = null;
      await reload();
    });
  }
  function deleteItem(item: Row) {
    confirmAction(t("Remover esse item da vistoria?"), async () => {
      await del(`/api/inspection-items/${item.id}`);
      await reload();
    });
  }
  function clearFilters() {
    search = "";
    statusFilter = "all";
  }
</script>

{#if section === "inspections"}
  <div class="toolbar">
    <input
      class="input search"
      placeholder={t("Buscar por imóvel ou vistoriador…")}
      aria-label={t("Buscar por imóvel ou vistoriador…")}
      bind:value={search}
    />
    <Select
      bind:value={statusFilter}
      options={[
        { value: "all", label: t("Todos os estados") },
        ...INSPECTION_STATUS.map((o) => ({ ...o, label: t(o.label) })),
      ]}
      label={t("Estado")}
    />
    <span class="spacer"></span>
    <button type="button" class="btn" onclick={() => openInspection()}>
      <Plus size={14} aria-hidden="true" />{t("Nova vistoria")}
    </button>
  </div>
  {#if data.inspections.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma vistoria aqui ainda.")}</strong>{t(
        "Registrar a vistoria de entrada com fotos e itens.",
      )}
    </div>
  {:else if inspections.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma vistoria com esses filtros.")}</strong>
      <div class="empty-action">
        <button type="button" class="btn" onclick={clearFilters}
          >{t("Limpar filtros")}</button
        >
      </div>
    </div>
  {:else}
    <div class="table-wrap">
      <table>
        <thead
          ><tr
            ><th>{t("Imóvel")}</th><th>{t("Tipo")}</th><th>{t("Data")}</th><th
              >{t("Vistoriador")}</th
            ><th class="num">{t("Itens")}</th><th>{t("Estado")}</th></tr
          ></thead
        >
        <tbody>
          {#each inspections as row (row.id)}
            <tr
              class:clickable={true}
              class:selected={selectedId === row.id}
              onclick={() => (selectedId = String(row.id))}
            >
              <td
                ><div class="cell-main">
                  {#if row.photo}<img
                      class="thumb"
                      src={String(row.photo)}
                      alt=""
                    />{/if}
                  <div>
                    <strong>{row.propertyCode} · {row.propertyTitle}</strong
                    ><small>{row.notes || ""}</small>
                  </div>
                </div></td
              >
              <td>{t(labelOf(INSPECTION_KINDS, row.kind))}</td>
              <td class="num">{dateBR(row.heldOn)}</td>
              <td>{row.inspector || "—"}</td>
              <td class="num">{row.items.length}</td>
              <td
                ><span class="chip"
                  ><span class="dot {statusDot(String(row.status))}"></span>{t(
                    labelOf(INSPECTION_STATUS, row.status),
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
  <div class="toolbar">
    <input
      class="input search"
      placeholder={t("Buscar por título, categoria ou imóvel…")}
      aria-label={t("Buscar por título, categoria ou imóvel…")}
      bind:value={search}
    />
    <Select
      bind:value={statusFilter}
      options={[
        { value: "all", label: t("Todos os estados") },
        ...TICKET_STATUS.map((o) => ({ ...o, label: t(o.label) })),
      ]}
      label={t("Estado")}
    />
    <span class="spacer"></span>
    <button type="button" class="btn" onclick={() => openTicket()}>
      <Plus size={14} aria-hidden="true" />{t("Novo chamado")}
    </button>
  </div>
  {#if data.tickets.length === 0}
    <div class="empty">
      <strong>{t("Nenhum chamado aqui ainda.")}</strong>{t(
        "Abrir chamados de manutenção com foto e custo.",
      )}
    </div>
  {:else if tickets.length === 0}
    <div class="empty">
      <strong>{t("Nenhum chamado com esses filtros.")}</strong>
      <div class="empty-action">
        <button type="button" class="btn" onclick={clearFilters}
          >{t("Limpar filtros")}</button
        >
      </div>
    </div>
  {:else}
    <div class="table-wrap">
      <table>
        <thead
          ><tr
            ><th>{t("Chamado")}</th><th>{t("Categoria")}</th><th
              >{t("Prioridade")}</th
            ><th>{t("Quem paga")}</th><th class="num">{t("Custo")}</th><th
              >{t("Aberto em")}</th
            ><th>{t("Estado")}</th></tr
          ></thead
        >
        <tbody>
          {#each tickets as row (row.id)}
            <tr
              class:clickable={true}
              class:selected={selectedId === row.id}
              onclick={() => (selectedId = String(row.id))}
            >
              <td
                ><div class="cell-main">
                  {#if row.photo}<img
                      class="thumb"
                      src={String(row.photo)}
                      alt=""
                    />{/if}
                  <div>
                    <strong>{row.title}</strong><small
                      >{row.propertyCode} · {row.propertyTitle}</small
                    >
                  </div>
                </div></td
              >
              <td>{row.category}</td>
              <td
                ><span class="chip"
                  ><span
                    class="dot {row.priority === 'urgent' ||
                    row.priority === 'high'
                      ? 'err'
                      : statusDot(String(row.priority))}"
                  ></span>{t(labelOf(PRIORITIES, row.priority))}</span
                ></td
              >
              <td>{t(labelOf(RESPONSIBLE, row.responsible))}</td>
              <td class="num">{money(row.costCents)}</td>
              <td class="num">{dateBR(row.openedOn)}</td>
              <td
                ><span class="chip"
                  ><span class="dot {statusDot(String(row.status))}"></span>{t(
                    labelOf(TICKET_STATUS, row.status),
                  )}</span
                ></td
              >
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{/if}

{#if selectedInspection}
  <Drawer
    title={`${t("Vistoria de")} ${t(labelOf(INSPECTION_KINDS, selectedInspection.kind)).toLowerCase()} · ${selectedInspection.propertyCode}`}
    subtitle={`${selectedInspection.propertyTitle} · ${dateBR(selectedInspection.heldOn)}`}
    {t}
    onclose={() => (selectedId = null)}
  >
    <dl class="detail-grid">
      <div>
        <dt>{t("Imóvel")}</dt>
        <dd>
          {selectedInspection.propertyCode} · {selectedInspection.propertyTitle}
        </dd>
      </div>
      <div>
        <dt>{t("Contrato")}</dt>
        <dd>
          {inspectionContract
            ? `${inspectionContract.propertyCode} · ${inspectionContract.tenantName}`
            : "—"}
        </dd>
      </div>
      <div>
        <dt>{t("Data")}</dt>
        <dd>{dateBR(selectedInspection.heldOn)}</dd>
      </div>
      <div>
        <dt>{t("Vistoriador")}</dt>
        <dd>{selectedInspection.inspector || "—"}</dd>
      </div>
      <div>
        <dt>{t("Estado")}</dt>
        <dd>
          <span class="chip"
            ><span class="dot {statusDot(String(selectedInspection.status))}"
            ></span>{t(
              labelOf(INSPECTION_STATUS, selectedInspection.status),
            )}</span
          >
        </dd>
      </div>
      <div class="wide">
        <dt>{t("Observações")}</dt>
        <dd>{selectedInspection.notes || "—"}</dd>
      </div>
    </dl>
    {#if selectedInspection.photo}
      <img
        class="detail-photo"
        src={String(selectedInspection.photo)}
        alt={t("Foto geral")}
      />
    {/if}
    <h4 class="history-title">{t("Itens da vistoria")}</h4>
    {#if selectedInspection.items.length === 0}
      <p class="muted">{t("Nenhum item registrado nesta vistoria ainda.")}</p>
    {:else}
      <div class="table-wrap" style="margin-top:8px">
        <table style="min-width:0">
          <thead
            ><tr
              ><th>{t("Cômodo")}</th><th>{t("Item")}</th><th>{t("Estado")}</th
              ><th>{t("Observações")}</th><th></th></tr
            ></thead
          >
          <tbody>
            {#each selectedInspection.items as item (item.id)}
              <tr>
                <td
                  ><div class="cell-main">
                    {#if item.photo}<img
                        class="thumb"
                        src={String(item.photo)}
                        alt=""
                      />{/if}<strong>{item.room}</strong>
                  </div></td
                >
                <td>{item.item}</td>
                <td
                  ><span class="chip"
                    ><span class="dot {statusDot(String(item.condition))}"
                    ></span>{t(labelOf(CONDITIONS, item.condition))}</span
                  ></td
                >
                <td>{item.notes || "—"}</td>
                <td
                  ><button
                    type="button"
                    class="btn-link"
                    onclick={() => deleteItem(item)}>{t("Remover")}</button
                  ></td
                >
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
    <div class="detail-actions">
      <button
        type="button"
        class="btn btn-primary"
        onclick={() => void stack.open(itemForm(selectedInspection))}
        >{t("Adicionar um item")}</button
      >
      <button
        type="button"
        class="btn"
        onclick={() => openInspection(selectedInspection)}>{t("Editar")}</button
      >
      <a
        class="btn"
        href={`/api/inspections/${selectedInspection.id}/report`}
        target="_blank"
        rel="noopener">{t("Laudo da vistoria")}</a
      >
      {#if selectedInspection.status !== "done" && selectedInspection.status !== "cancelled"}
        <button
          type="button"
          class="btn"
          onclick={() => void stack.open(rescheduleForm(selectedInspection))}
          >{t("Remarcar")}</button
        >
        <button
          type="button"
          class="btn"
          disabled={applying}
          onclick={() =>
            act(
              () =>
                post(`/api/inspections/${selectedInspection.id}/status`, {
                  status: "done",
                }),
              t("Vistoria concluída."),
            )}>{t("Concluir a vistoria")}</button
        >
        <button
          type="button"
          class="btn btn-danger"
          onclick={() => cancelInspection(selectedInspection)}
          >{t("Cancelar a vistoria")}</button
        >
      {/if}
    </div>
  </Drawer>
{:else if selectedTicket}
  <Drawer
    title={String(selectedTicket.title)}
    subtitle={`${selectedTicket.propertyCode} · ${selectedTicket.propertyTitle}`}
    {t}
    onclose={() => (selectedId = null)}
  >
    {#if selectedTicket.photo}
      <img
        class="detail-photo"
        src={String(selectedTicket.photo)}
        alt={String(selectedTicket.title)}
      />
    {/if}
    <dl class="detail-grid">
      <div>
        <dt>{t("Imóvel")}</dt>
        <dd>{selectedTicket.propertyCode} · {selectedTicket.propertyTitle}</dd>
      </div>
      <div>
        <dt>{t("Categoria")}</dt>
        <dd>{selectedTicket.category}</dd>
      </div>
      <div>
        <dt>{t("Prioridade")}</dt>
        <dd>{t(labelOf(PRIORITIES, selectedTicket.priority))}</dd>
      </div>
      <div>
        <dt>{t("Quem paga")}</dt>
        <dd>{t(labelOf(RESPONSIBLE, selectedTicket.responsible))}</dd>
      </div>
      <div>
        <dt>{t("Custo")}</dt>
        <dd>{money(selectedTicket.costCents)}</dd>
      </div>
      <div>
        <dt>{t("Aberto em")}</dt>
        <dd>{dateBR(selectedTicket.openedOn)}</dd>
      </div>
      <div>
        <dt>{t("Concluído em")}</dt>
        <dd>
          {selectedTicket.doneOn ? dateBR(selectedTicket.doneOn) : "—"}
        </dd>
      </div>
      <div>
        <dt>{t("Estado")}</dt>
        <dd>
          <span class="chip"
            ><span class="dot {statusDot(String(selectedTicket.status))}"
            ></span>{t(labelOf(TICKET_STATUS, selectedTicket.status))}</span
          >
        </dd>
      </div>
      <div class="wide">
        <dt>{t("Descrição")}</dt>
        <dd>{selectedTicket.description || "—"}</dd>
      </div>
    </dl>
    <div class="detail-actions">
      <button
        type="button"
        class="btn"
        onclick={() => openTicket(selectedTicket)}>{t("Editar")}</button
      >
      {#if selectedTicket.status === "open"}
        <button
          type="button"
          class="btn"
          disabled={applying}
          onclick={() =>
            act(
              () =>
                post(`/api/tickets/${selectedTicket.id}/status`, {
                  status: "in_progress",
                }),
              t("Chamado em andamento."),
            )}>{t("Iniciar o chamado")}</button
        >
      {/if}
      {#if selectedTicket.status === "open" || selectedTicket.status === "in_progress"}
        <button
          type="button"
          class="btn btn-primary"
          disabled={applying}
          onclick={() =>
            act(
              () =>
                post(`/api/tickets/${selectedTicket.id}/status`, {
                  status: "done",
                }),
              t("Chamado concluído."),
            )}>{t("Concluir o chamado")}</button
        >
        <button
          type="button"
          class="btn btn-danger"
          onclick={() => cancelTicket(selectedTicket)}
          >{t("Cancelar o chamado")}</button
        >
      {/if}
      <button
        type="button"
        class="btn btn-danger"
        onclick={() => deleteTicket(selectedTicket)}>{t("Apagar")}</button
      >
    </div>
  </Drawer>
{/if}

<FormHost {stack} {t} />

<style>
  .empty-action {
    margin-top: 12px;
    display: flex;
    justify-content: center;
  }
  .detail-photo {
    width: 100%;
    max-height: 220px;
    object-fit: cover;
    border: 1px solid var(--border);
    border-radius: var(--r);
    margin-bottom: 12px;
    display: block;
  }
  .detail-grid .wide {
    grid-column: 1 / -1;
  }
  .history-title {
    margin: 16px 0 4px;
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
</style>
