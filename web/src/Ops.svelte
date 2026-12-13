<script lang="ts">
  import { del, post, put } from "./api";
  import { labelOf, opt, statusDot } from "./labels";
  import type { Data, Field, Row } from "./types";
  import { dateBR, money } from "./ui";
  import FormModal from "./ui/FormModal.svelte";

  let {
    section,
    data,
    t,
    reload,
    notify,
  }: {
    section: "inspections" | "tickets";
    data: Data;
    t: (s: string) => string;
    reload: () => Promise<void>;
    notify: (msg: string, error?: boolean) => void;
  } = $props();

  let selected = $state<Row | null>(null);
  let form = $state<{
    title: string;
    fields: Field[];
    initial: Row;
    submit: (v: Record<string, string | number>) => Promise<void>;
  } | null>(null);
  const propertyOptions = $derived(
    data.properties.map((p) => ({
      value: String(p.id),
      label: `${p.code} · ${p.title}`,
    })),
  );
  const INSPECTION_KINDS = opt([
    ["entry", "Entrada"],
    ["exit", "Saída"],
    ["periodic", "Periódica"],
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
  function inspectionForm(row?: Row) {
    form = {
      title: row ? t("Eu edito a vistoria") : t("Eu faço uma vistoria"),
      fields: [
        {
          key: "propertyId",
          label: "Imóvel",
          type: "select",
          required: true,
          options: propertyOptions,
        },
        {
          key: "kind",
          label: "Tipo",
          type: "select",
          options: INSPECTION_KINDS,
        },
        { key: "heldOn", label: "Data", type: "date", required: true },
        { key: "inspector", label: "Vistoriador" },
        {
          key: "status",
          label: "Estado",
          type: "select",
          options: opt([
            ["draft", "Rascunho"],
            ["done", "Concluída"],
          ]),
        },
        { key: "photo", label: "Foto geral", type: "photo" },
        { key: "notes", label: "Observações", type: "textarea" },
      ],
      initial: row ?? {
        propertyId: data.properties[0]?.id ?? "",
        kind: "entry",
        status: "draft",
      },
      submit: async (values) => {
        if (row) await put(`/api/inspections/${row.id}`, values);
        else await post("/api/inspections", values);
        notify(t("Vistoria salva."));
        await reload();
      },
    };
  }
  function itemForm(inspection: Row) {
    form = {
      title: t("Eu adiciono um item da vistoria"),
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
        selected = null;
        await reload();
      },
    };
  }
  function ticketForm(row?: Row) {
    form = {
      title: row ? t("Eu edito o chamado") : t("Eu abro um chamado"),
      fields: [
        {
          key: "propertyId",
          label: "Imóvel",
          type: "select",
          required: true,
          options: propertyOptions,
        },
        { key: "title", label: "Título", required: true },
        {
          key: "category",
          label: "Categoria",
          hint: "Hidráulica, elétrica, pintura…",
        },
        {
          key: "priority",
          label: "Prioridade",
          type: "select",
          options: PRIORITIES,
        },
        {
          key: "status",
          label: "Estado",
          type: "select",
          options: TICKET_STATUS,
        },
        {
          key: "responsible",
          label: "Quem paga",
          type: "select",
          options: RESPONSIBLE,
        },
        { key: "costCents", label: "Custo (R$)", type: "money" },
        { key: "openedOn", label: "Aberto em", type: "date" },
        { key: "photo", label: "Foto do problema", type: "photo" },
        { key: "description", label: "Descrição", type: "textarea" },
      ],
      initial: row ?? {
        propertyId: data.properties[0]?.id ?? "",
        priority: "normal",
        status: "open",
        responsible: "agency",
      },
      submit: async (values) => {
        if (row) await put(`/api/tickets/${row.id}`, values);
        else await post("/api/tickets", values);
        notify(t("Chamado salvo."));
        await reload();
      },
    };
  }
</script>

{#if section === "inspections"}
  <div class="toolbar">
    <span class="spacer"></span>
    <button class="btn btn-primary" onclick={() => inspectionForm()}
      >{t("Eu faço uma vistoria")}</button
    >
  </div>
  {#if data.inspections.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma vistoria aqui ainda.")}</strong>{t(
        "Eu registro a vistoria de entrada com fotos e itens.",
      )}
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
          {#each data.inspections as row (row.id)}
            <tr
              class:selected={selected?.id === row.id}
              onclick={() => (selected = row)}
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
                  ><span class="dot {statusDot(String(row.status))}"
                  ></span>{row.status === "done"
                    ? t("Concluída")
                    : t("Rascunho")}</span
                ></td
              >
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
  {#if selected && section === "inspections"}
    {@const items =
      data.inspections.find((i) => i.id === selected?.id)?.items ?? []}
    <section class="detail">
      <div class="detail-head">
        <h3>
          {t("Vistoria de")}
          {t(labelOf(INSPECTION_KINDS, selected.kind)).toLowerCase()} · {selected.propertyCode}
        </h3>
        <button
          class="icon-btn"
          aria-label={t("Fechar")}
          onclick={() => (selected = null)}>×</button
        >
      </div>
      {#if items.length === 0}
        <p class="muted">{t("Eu ainda não registrei itens nesta vistoria.")}</p>
      {:else}
        <div class="table-wrap" style="margin-top:10px">
          <table style="min-width:0">
            <thead
              ><tr
                ><th>{t("Cômodo")}</th><th>{t("Item")}</th><th>{t("Estado")}</th
                ><th>{t("Observações")}</th><th></th></tr
              ></thead
            >
            <tbody>
              {#each items as item (item.id)}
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
                      class="btn-link"
                      onclick={async () => {
                        await del(`/api/inspection-items/${item.id}`);
                        await reload();
                      }}>{t("Eu removo")}</button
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
          class="btn"
          onclick={() => inspectionForm(selected ?? undefined)}
          >{t("Eu edito")}</button
        >
        <button
          class="btn btn-primary"
          onclick={() => selected && itemForm(selected)}
          >{t("Eu adiciono um item")}</button
        >
      </div>
    </section>
  {/if}
{:else}
  <div class="toolbar">
    <span class="spacer"></span>
    <button class="btn btn-primary" onclick={() => ticketForm()}
      >{t("Eu abro um chamado")}</button
    >
  </div>
  {#if data.tickets.length === 0}
    <div class="empty">
      <strong>{t("Nenhum chamado aqui ainda.")}</strong>{t(
        "Eu abro chamados de manutenção com foto e custo.",
      )}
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
          {#each data.tickets as row (row.id)}
            <tr
              class:selected={selected?.id === row.id}
              onclick={() => (selected = row)}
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
  {#if selected && section === "tickets"}
    <section class="detail">
      <div class="detail-head">
        <h3>{selected.title}</h3>
        <button
          class="icon-btn"
          aria-label={t("Fechar")}
          onclick={() => (selected = null)}>×</button
        >
      </div>
      <dl class="detail-grid">
        <div>
          <dt>{t("Imóvel")}</dt>
          <dd>{selected.propertyCode} · {selected.propertyTitle}</dd>
        </div>
        <div>
          <dt>{t("Descrição")}</dt>
          <dd>{selected.description || "—"}</dd>
        </div>
        <div>
          <dt>{t("Custo")}</dt>
          <dd>{money(selected.costCents)}</dd>
        </div>
        <div>
          <dt>{t("Concluído em")}</dt>
          <dd>{selected.doneOn ? dateBR(selected.doneOn) : "—"}</dd>
        </div>
      </dl>
      <div class="detail-actions">
        <button class="btn" onclick={() => ticketForm(selected ?? undefined)}
          >{t("Eu edito")}</button
        >
      </div>
    </section>
  {/if}
{/if}

{#if form}
  <FormModal
    title={form.title}
    fields={form.fields}
    initial={form.initial}
    submitLabel={t("Eu salvo")}
    {t}
    onclose={() => (form = null)}
    onsubmit={form.submit}
  />
{/if}
