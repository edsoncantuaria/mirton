<script lang="ts">
  import { post, put } from "./api";
  import { GUARANTEES, labelOf, opt, statusDot } from "./labels";
  import type { Data, Field, Row } from "./types";
  import { dateBR, initials, money } from "./ui";
  import FormModal from "./ui/FormModal.svelte";

  let {
    data,
    t,
    reload,
    notify,
  }: {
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
  const STAGES = opt([
    ["new", "Novo"],
    ["visit_scheduled", "Visita marcada"],
    ["proposal", "Proposta"],
    ["approved", "Aprovado"],
    ["lost", "Perdido"],
  ]);
  const VISIT_STATUS = opt([
    ["scheduled", "Agendada"],
    ["done", "Realizada"],
    ["cancelled", "Cancelada"],
    ["no_show", "Não compareceu"],
  ]);
  const PROPOSAL_STATUS = opt([
    ["sent", "Enviada"],
    ["accepted", "Aceita"],
    ["refused", "Recusada"],
  ]);

  function leadForm() {
    form = {
      title: t("Eu registro um interessado"),
      fields: [
        { key: "name", label: "Nome", required: true },
        {
          key: "propertyId",
          label: "Imóvel de interesse",
          type: "select",
          options: [
            { value: "", label: "Eu escolho depois" },
            ...propertyOptions,
          ],
        },
        { key: "email", label: "E-mail" },
        { key: "phone", label: "Telefone" },
        { key: "source", label: "Origem", hint: "Portal, indicação, placa…" },
        { key: "stage", label: "Etapa", type: "select", options: STAGES },
        { key: "photo", label: "Foto", type: "photo" },
        { key: "notes", label: "Observações", type: "textarea" },
      ],
      initial: { stage: "new", propertyId: "" },
      submit: async (values) => {
        await post("/api/leads", values);
        notify(t("Interessado registrado."));
        await reload();
      },
    };
  }
  function visitForm(lead?: Row) {
    form = {
      title: t("Eu agendo uma visita"),
      fields: [
        {
          key: "leadId",
          label: "Interessado",
          type: "select",
          required: true,
          options: data.leads.map((l) => ({
            value: String(l.id),
            label: String(l.name),
          })),
        },
        {
          key: "propertyId",
          label: "Imóvel",
          type: "select",
          required: true,
          options: propertyOptions,
        },
        { key: "visitOn", label: "Data", type: "date", required: true },
        { key: "visitTime", label: "Hora (hh:mm)" },
        { key: "notes", label: "Observações", type: "textarea" },
      ],
      initial: {
        leadId: lead?.id ?? data.leads[0]?.id ?? "",
        propertyId: lead?.propertyId ?? data.properties[0]?.id ?? "",
      },
      submit: async (values) => {
        await post("/api/visits", values);
        notify(t("Visita agendada."));
        await reload();
      },
    };
  }
  function proposalForm(lead?: Row) {
    form = {
      title: t("Eu registro uma proposta"),
      fields: [
        {
          key: "leadId",
          label: "Interessado",
          type: "select",
          required: true,
          options: data.leads.map((l) => ({
            value: String(l.id),
            label: String(l.name),
          })),
        },
        {
          key: "propertyId",
          label: "Imóvel",
          type: "select",
          required: true,
          options: propertyOptions,
        },
        {
          key: "rentOfferCents",
          label: "Aluguel proposto (R$)",
          type: "money",
          required: true,
        },
        {
          key: "guarantee",
          label: "Garantia",
          type: "select",
          options: GUARANTEES,
        },
        {
          key: "status",
          label: "Estado",
          type: "select",
          options: PROPOSAL_STATUS,
        },
        { key: "validUntil", label: "Válida até", type: "date" },
        { key: "notes", label: "Observações", type: "textarea" },
      ],
      initial: {
        leadId: lead?.id ?? data.leads[0]?.id ?? "",
        propertyId: lead?.propertyId ?? data.properties[0]?.id ?? "",
        guarantee: "fiador",
        status: "sent",
      },
      submit: async (values) => {
        await post("/api/proposals", values);
        notify(t("Proposta registrada."));
        await reload();
      },
    };
  }
  async function setStage(lead: Row, stage: string) {
    await put(`/api/leads/${lead.id}/stage`, { stage });
    await reload();
  }
  async function convert(proposal: Row) {
    try {
      await post(`/api/proposals/${proposal.id}/convert`, {});
      notify(t("Proposta virou contrato."));
      selected = null;
      await reload();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : t("Eu tropecei aqui dentro."),
        true,
      );
    }
  }
</script>

<div class="toolbar">
  <span class="muted"
    >{data.leads.length}
    {t("interessados")} · {data.visits.filter((v) => v.status === "scheduled")
      .length}
    {t("visitas agendadas")}</span
  >
  <span class="spacer"></span>
  <button class="btn" onclick={() => visitForm()}
    >{t("Eu agendo uma visita")}</button
  >
  <button class="btn" onclick={() => proposalForm()}
    >{t("Eu registro uma proposta")}</button
  >
  <button class="btn btn-primary" onclick={leadForm}
    >{t("Eu registro um interessado")}</button
  >
</div>
{#if data.leads.length === 0}
  <div class="empty">
    <strong>{t("Nenhum interessado aqui ainda.")}</strong>{t(
      "Eu registro interessados, visitas e propostas.",
    )}
  </div>
{:else}
  <div class="table-wrap">
    <table>
      <thead
        ><tr
          ><th>{t("Interessado")}</th><th>{t("Imóvel")}</th><th
            >{t("Origem")}</th
          ><th>{t("Etapa")}</th><th></th></tr
        ></thead
      >
      <tbody>
        {#each data.leads as lead (lead.id)}
          <tr
            class:selected={selected?.id === lead.id}
            onclick={() => (selected = lead)}
          >
            <td
              ><div class="cell-main">
                {#if lead.photo}<img
                    class="avatar"
                    src={String(lead.photo)}
                    alt=""
                  />{:else}<div class="avatar-fallback">
                    {initials(lead.name)}
                  </div>{/if}
                <div>
                  <strong>{lead.name}</strong><small
                    >{lead.phone || lead.email || "—"}</small
                  >
                </div>
              </div></td
            >
            <td
              >{lead.propertyCode
                ? `${lead.propertyCode} · ${lead.propertyTitle}`
                : "—"}</td
            >
            <td>{lead.source || "—"}</td>
            <td
              ><span class="chip"
                ><span class="dot {statusDot(String(lead.stage))}"></span>{t(
                  labelOf(STAGES, lead.stage),
                )}</span
              ></td
            >
            <td class="num">
              <button
                class="btn-link"
                onclick={(e) => {
                  e.stopPropagation();
                  visitForm(lead);
                }}>{t("Visita")}</button
              >
              <button
                class="btn-link"
                onclick={(e) => {
                  e.stopPropagation();
                  proposalForm(lead);
                }}>{t("Proposta")}</button
              >
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}
<div class="panel" style="margin-top:12px">
  <h3>{t("Minhas visitas")}</h3>
  {#if data.visits.length === 0}<p class="muted">
      {t("Nenhuma visita agendada.")}
    </p>
  {:else}
    <div class="table-wrap" style="border:0">
      <table style="min-width:0">
        <thead
          ><tr
            ><th>{t("Quando")}</th><th>{t("Interessado")}</th><th
              >{t("Imóvel")}</th
            ><th>{t("Estado")}</th><th></th></tr
          ></thead
        >
        <tbody>
          {#each data.visits as visit (visit.id)}
            <tr>
              <td class="num">{dateBR(visit.visitOn)} {visit.visitTime}</td>
              <td>{visit.leadName}</td>
              <td>{visit.propertyCode} · {visit.propertyTitle}</td>
              <td
                ><span class="chip"
                  ><span class="dot {statusDot(String(visit.status))}"
                  ></span>{t(labelOf(VISIT_STATUS, visit.status))}</span
                ></td
              >
              <td class="num">
                {#if visit.status === "scheduled"}
                  <button
                    class="btn-link"
                    onclick={async () => {
                      await put(`/api/visits/${visit.id}/status`, {
                        status: "done",
                      });
                      await reload();
                    }}>{t("Eu realizei")}</button
                  >
                  <button
                    class="btn-link"
                    onclick={async () => {
                      await put(`/api/visits/${visit.id}/status`, {
                        status: "no_show",
                      });
                      await reload();
                    }}>{t("Não veio")}</button
                  >
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
<div class="panel">
  <h3>{t("Minhas propostas")}</h3>
  {#if data.proposals.length === 0}<p class="muted">
      {t("Nenhuma proposta registrada.")}
    </p>
  {:else}
    <div class="table-wrap" style="border:0">
      <table style="min-width:0">
        <thead
          ><tr
            ><th>{t("Interessado")}</th><th>{t("Imóvel")}</th><th class="num"
              >{t("Aluguel proposto")}</th
            ><th>{t("Garantia")}</th><th>{t("Estado")}</th><th></th></tr
          ></thead
        >
        <tbody>
          {#each data.proposals as proposal (proposal.id)}
            <tr>
              <td>{proposal.leadName}</td>
              <td>{proposal.propertyCode} · {proposal.propertyTitle}</td>
              <td class="num">{money(proposal.rentOfferCents)}</td>
              <td>{t(labelOf(GUARANTEES, proposal.guarantee))}</td>
              <td
                ><span class="chip"
                  ><span class="dot {statusDot(String(proposal.status))}"
                  ></span>{t(labelOf(PROPOSAL_STATUS, proposal.status))}</span
                ></td
              >
              <td class="num">
                {#if proposal.status === "sent"}
                  <button
                    class="btn-link"
                    onclick={async () => {
                      await put(`/api/proposals/${proposal.id}/status`, {
                        status: "accepted",
                      });
                      await reload();
                    }}>{t("Eu aceito")}</button
                  >
                  <button
                    class="btn-link"
                    onclick={async () => {
                      await put(`/api/proposals/${proposal.id}/status`, {
                        status: "refused",
                      });
                      await reload();
                    }}>{t("Eu recuso")}</button
                  >
                {:else if proposal.status === "accepted"}
                  <button class="btn-link" onclick={() => convert(proposal)}
                    >{t("Eu viro contrato")}</button
                  >
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
{#if selected}
  <section class="detail">
    <div class="detail-head">
      <h3>{selected.name}</h3>
      <button
        class="icon-btn"
        aria-label={t("Fechar")}
        onclick={() => (selected = null)}>×</button
      >
    </div>
    <dl class="detail-grid">
      <div>
        <dt>{t("Contato")}</dt>
        <dd>{selected.phone || selected.email || "—"}</dd>
      </div>
      <div>
        <dt>{t("Etapa")}</dt>
        <dd>{t(labelOf(STAGES, selected.stage))}</dd>
      </div>
      <div>
        <dt>{t("Observações")}</dt>
        <dd>{selected.notes || "—"}</dd>
      </div>
    </dl>
    <div class="detail-actions">
      {#each STAGES as stage (stage.value)}
        <button
          class="btn"
          onclick={() => selected && setStage(selected, stage.value)}
          >{t(stage.label)}</button
        >
      {/each}
    </div>
  </section>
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
