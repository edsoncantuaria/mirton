<script lang="ts">
  import { Mail, MessageCircle, Phone, Plus } from "lucide-svelte";
  import { onCta } from "./cta.svelte";
  import { del, post, put } from "./api";
  import { createFormStack } from "./form-stack.svelte";
  import { leadSpec, proposalSpec, visitSpec } from "./forms";
  import { GUARANTEES, labelOf, opt, statusDot } from "./labels";
  import { isValidDate, telHref, whatsappHref } from "./masks";
  import type { Data, FormSpec, Notify, Row, SearchSeed } from "./types";
  import { dateBR, initials, money, plusYear, todayISO } from "./ui";
  import Drawer from "./ui/Drawer.svelte";
  import FormHost from "./ui/FormHost.svelte";
  import Select from "./ui/Select.svelte";
  import Tabs from "./ui/Tabs.svelte";

  let {
    ctaTick,
    data,
    t,
    reload,
    notify,
    confirmAction,
    seed = null,
  }: {
    ctaTick: number;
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
    () => openLead(),
  );

  let tab = $state<"leads" | "visits" | "proposals">("leads");
  let search = $state("");
  let stageFilter = $state("all");
  let visitFilter = $state("all");
  let proposalFilter = $state("all");
  let selectedLeadId = $state<string | null>(null);
  let selectedVisitId = $state<string | null>(null);
  let selectedProposalId = $state<string | null>(null);
  let applying = $state(false);
  let appliedSeed = -1;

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
  const TABS = [
    { id: "leads", label: "Interessados" },
    { id: "visits", label: "Visitas" },
    { id: "proposals", label: "Propostas" },
  ];

  $effect(() => {
    void tab;
    selectedLeadId = null;
    selectedVisitId = null;
    selectedProposalId = null;
  });
  $effect(() => {
    if (seed && seed.nonce !== appliedSeed && seed.section === "funnel") {
      appliedSeed = seed.nonce;
      tab = "leads";
      search = seed.term;
    }
  });

  const leads = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return data.leads.filter((lead) => {
      if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
      const text =
        `${lead.name} ${lead.phone ?? ""} ${lead.email ?? ""} ${lead.source ?? ""} ${lead.propertyCode ?? ""} ${lead.propertyTitle ?? ""}`.toLowerCase();
      return text.includes(q);
    });
  });
  const visits = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return data.visits.filter((visit) => {
      if (visitFilter !== "all" && visit.status !== visitFilter) return false;
      const text =
        `${visit.leadName ?? ""} ${visit.propertyCode ?? ""} ${visit.propertyTitle ?? ""} ${visit.notes ?? ""}`.toLowerCase();
      return text.includes(q);
    });
  });
  const proposals = $derived.by(() => {
    const q = search.trim().toLowerCase();
    return data.proposals.filter((proposal) => {
      if (proposalFilter !== "all" && proposal.status !== proposalFilter)
        return false;
      const text =
        `${proposal.leadName ?? ""} ${proposal.propertyCode ?? ""} ${proposal.propertyTitle ?? ""} ${proposal.notes ?? ""}`.toLowerCase();
      return text.includes(q);
    });
  });
  const selectedLead = $derived(
    data.leads.find((lead) => String(lead.id) === selectedLeadId) ?? null,
  );
  const selectedVisit = $derived(
    data.visits.find((visit) => String(visit.id) === selectedVisitId) ?? null,
  );
  const selectedProposal = $derived(
    data.proposals.find(
      (proposal) => String(proposal.id) === selectedProposalId,
    ) ?? null,
  );
  const leadVisits = $derived(
    selectedLead
      ? data.visits.filter(
          (visit) => String(visit.leadId) === String(selectedLead.id),
        )
      : [],
  );
  const leadProposals = $derived(
    selectedLead
      ? data.proposals.filter(
          (proposal) => String(proposal.leadId) === String(selectedLead.id),
        )
      : [],
  );

  function openLead(row?: Row) {
    void stack.open(leadSpec(ctx(), row));
  }
  function openVisit(lead?: Row, row?: Row) {
    void stack.open(visitSpec(ctx(), { row, lead }));
  }
  function openProposal(lead?: Row, row?: Row) {
    void stack.open(proposalSpec(ctx(), { row, lead }));
  }
  function errorMessage(err: unknown) {
    return err instanceof Error ? err.message : t("Algo falhou aqui dentro.");
  }
  async function act(
    run: () => Promise<unknown>,
    okMsg: string,
    close = false,
  ) {
    if (applying) return;
    applying = true;
    try {
      await run();
      notify(okMsg);
      if (close) {
        selectedLeadId = null;
        selectedVisitId = null;
        selectedProposalId = null;
      }
      await reload();
    } catch (err) {
      notify(errorMessage(err), true);
    } finally {
      applying = false;
    }
  }
  function clearFilters() {
    search = "";
    stageFilter = "all";
    visitFilter = "all";
    proposalFilter = "all";
  }
  function deleteLead(row: Row) {
    confirmAction(t("Apagar esse interessado?"), async () => {
      await del(`/api/leads/${row.id}`);
      selectedLeadId = null;
      await reload();
    });
  }
  function deleteVisit(row: Row) {
    confirmAction(t("Apagar essa visita?"), async () => {
      await del(`/api/visits/${row.id}`);
      selectedVisitId = null;
      await reload();
    });
  }
  function deleteProposal(row: Row) {
    confirmAction(t("Apagar essa proposta?"), async () => {
      await del(`/api/proposals/${row.id}`);
      selectedProposalId = null;
      await reload();
    });
  }
  function convertForm(proposal: Row): FormSpec {
    return {
      title: t("Converter a proposta em contrato"),
      fields: [
        {
          key: "startDate",
          label: "Início",
          type: "date",
          required: true,
          hint: `${t("O aluguel do contrato será o valor ofertado da proposta.")} ${money(proposal.rentOfferCents)}`,
        },
        {
          key: "endDate",
          label: "Fim",
          type: "date",
          required: true,
          validate: (value, values) => {
            if (!value) return "";
            if (!isValidDate(value)) return "Data inválida.";
            if (
              values.startDate &&
              isValidDate(values.startDate) &&
              value <= values.startDate
            )
              return "O fim precisa ser depois do início.";
            return "";
          },
        },
        {
          key: "dueDay",
          label: "Dia do vencimento",
          type: "int",
          min: 1,
          max: 31,
        },
      ],
      initial: {
        startDate: todayISO(),
        endDate: plusYear(todayISO()),
        dueDay: 10,
      },
      submit: async (values) => {
        const result = await post<{ contractId: string }>(
          `/api/proposals/${proposal.id}/convert`,
          values,
        );
        notify(t("Proposta virou contrato."));
        selectedProposalId = null;
        await reload();
        return result.contractId;
      },
    };
  }
</script>

<Tabs tabs={TABS} bind:active={tab} {t} ariaLabel={t("Funil de locação")} />

{#if tab === "leads"}
  <div class="toolbar">
    <input
      class="input search"
      placeholder={t("Buscar por nome, telefone ou imóvel…")}
      aria-label={t("Buscar por nome, telefone ou imóvel…")}
      bind:value={search}
    />
    <Select
      bind:value={stageFilter}
      options={[
        { value: "all", label: t("Todas as etapas") },
        ...STAGES.map((o) => ({ ...o, label: t(o.label) })),
      ]}
      label={t("Etapa")}
    />
    <span class="spacer"></span>
    <button type="button" class="btn" onclick={() => openLead()}>
      <Plus size={14} aria-hidden="true" />{t("Novo interessado")}
    </button>
  </div>
  {#if data.leads.length === 0}
    <div class="empty">
      <strong>{t("Nenhum interessado aqui ainda.")}</strong>{t(
        "Registrar interessados, visitas e propostas.",
      )}
    </div>
  {:else if leads.length === 0}
    <div class="empty">
      <strong>{t("Nenhum interessado com esses filtros.")}</strong>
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
            ><th>{t("Interessado")}</th><th>{t("Imóvel")}</th><th
              >{t("Origem")}</th
            ><th>{t("Etapa")}</th></tr
          ></thead
        >
        <tbody>
          {#each leads as lead (lead.id)}
            <tr
              class:clickable={true}
              class:selected={selectedLeadId === lead.id}
              onclick={() => (selectedLeadId = String(lead.id))}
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
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{:else if tab === "visits"}
  <div class="toolbar">
    <input
      class="input search"
      placeholder={t("Buscar por interessado ou imóvel…")}
      aria-label={t("Buscar por interessado ou imóvel…")}
      bind:value={search}
    />
    <Select
      bind:value={visitFilter}
      options={[
        { value: "all", label: t("Todos os estados") },
        ...VISIT_STATUS.map((o) => ({ ...o, label: t(o.label) })),
      ]}
      label={t("Estado")}
    />
    <span class="spacer"></span>
    <button type="button" class="btn" onclick={() => openVisit()}>
      <Plus size={14} aria-hidden="true" />{t("Nova visita")}
    </button>
  </div>
  {#if data.visits.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma visita agendada.")}</strong>{t(
        "Agendar uma visita a partir de um interessado e um imóvel.",
      )}
    </div>
  {:else if visits.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma visita com esses filtros.")}</strong>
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
            ><th>{t("Quando")}</th><th>{t("Interessado")}</th><th
              >{t("Imóvel")}</th
            ><th>{t("Estado")}</th></tr
          ></thead
        >
        <tbody>
          {#each visits as visit (visit.id)}
            <tr
              class:clickable={true}
              class:selected={selectedVisitId === visit.id}
              onclick={() => (selectedVisitId = String(visit.id))}
            >
              <td class="num">{dateBR(visit.visitOn)} {visit.visitTime}</td>
              <td>{visit.leadName}</td>
              <td>{visit.propertyCode} · {visit.propertyTitle}</td>
              <td
                ><span class="chip"
                  ><span class="dot {statusDot(String(visit.status))}"
                  ></span>{t(labelOf(VISIT_STATUS, visit.status))}</span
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
      placeholder={t("Buscar por interessado ou imóvel…")}
      aria-label={t("Buscar por interessado ou imóvel…")}
      bind:value={search}
    />
    <Select
      bind:value={proposalFilter}
      options={[
        { value: "all", label: t("Todos os estados") },
        ...PROPOSAL_STATUS.map((o) => ({ ...o, label: t(o.label) })),
      ]}
      label={t("Estado")}
    />
    <span class="spacer"></span>
    <button type="button" class="btn" onclick={() => openProposal()}>
      <Plus size={14} aria-hidden="true" />{t("Nova proposta")}
    </button>
  </div>
  {#if data.proposals.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma proposta registrada.")}</strong>{t(
        "Registrar uma proposta a partir de um interessado e um imóvel.",
      )}
    </div>
  {:else if proposals.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma proposta com esses filtros.")}</strong>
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
            ><th>{t("Interessado")}</th><th>{t("Imóvel")}</th><th class="num"
              >{t("Aluguel proposto")}</th
            ><th>{t("Garantia")}</th><th>{t("Estado")}</th></tr
          ></thead
        >
        <tbody>
          {#each proposals as proposal (proposal.id)}
            <tr
              class:clickable={true}
              class:selected={selectedProposalId === proposal.id}
              onclick={() => (selectedProposalId = String(proposal.id))}
            >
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
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{/if}

{#if selectedLead}
  <Drawer
    title={String(selectedLead.name)}
    subtitle={t(labelOf(STAGES, selectedLead.stage))}
    {t}
    onclose={() => (selectedLeadId = null)}
  >
    {#if selectedLead.photo}
      <img
        class="detail-photo small"
        src={String(selectedLead.photo)}
        alt={String(selectedLead.name)}
      />
    {/if}
    <dl class="detail-grid">
      <div>
        <dt>{t("Contato")}</dt>
        <dd>{selectedLead.phone || selectedLead.email || "—"}</dd>
      </div>
      <div>
        <dt>{t("E-mail")}</dt>
        <dd>{selectedLead.email || "—"}</dd>
      </div>
      <div>
        <dt>{t("Imóvel")}</dt>
        <dd>
          {selectedLead.propertyCode
            ? `${selectedLead.propertyCode} · ${selectedLead.propertyTitle}`
            : "—"}
        </dd>
      </div>
      <div>
        <dt>{t("Origem")}</dt>
        <dd>{selectedLead.source || "—"}</dd>
      </div>
      <div class="wide">
        <dt>{t("Observações")}</dt>
        <dd>{selectedLead.notes || "—"}</dd>
      </div>
    </dl>
    <div class="contact-row">
      {#if selectedLead.phone}
        <a class="btn" href={telHref(String(selectedLead.phone))}>
          <Phone size={14} aria-hidden="true" />{t("Ligar")}
        </a>
        <a
          class="btn"
          href={whatsappHref(String(selectedLead.phone))}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={14} aria-hidden="true" />{t("WhatsApp")}
        </a>
      {/if}
      {#if selectedLead.email}
        <a class="btn" href={`mailto:${selectedLead.email}`}>
          <Mail size={14} aria-hidden="true" />{t("E-mail")}
        </a>
      {/if}
    </div>
    {#if leadVisits.length}
      <h4 class="history-title">{t("Visitas")}</h4>
      <ul class="history">
        {#each leadVisits as visit (visit.id)}
          <li>
            <span
              >{dateBR(visit.visitOn)}
              {visit.visitTime} · {visit.propertyCode}</span
            >
            <span class="chip"
              ><span class="dot {statusDot(String(visit.status))}"></span>{t(
                labelOf(VISIT_STATUS, visit.status),
              )}</span
            >
          </li>
        {/each}
      </ul>
    {/if}
    {#if leadProposals.length}
      <h4 class="history-title">{t("Propostas")}</h4>
      <ul class="history">
        {#each leadProposals as proposal (proposal.id)}
          <li>
            <span
              >{proposal.propertyCode} · {money(proposal.rentOfferCents)}</span
            >
            <span class="chip"
              ><span class="dot {statusDot(String(proposal.status))}"></span>{t(
                labelOf(PROPOSAL_STATUS, proposal.status),
              )}</span
            >
          </li>
        {/each}
      </ul>
    {/if}
    <h4 class="history-title">{t("Avançar etapa")}</h4>
    <div class="stage-row">
      {#each STAGES as stage (stage.value)}
        <button
          type="button"
          class="btn"
          class:active={selectedLead.stage === stage.value}
          disabled={applying}
          onclick={() =>
            act(
              () =>
                put(`/api/leads/${selectedLead.id}/stage`, {
                  stage: stage.value,
                }),
              t("Etapa atualizada."),
            )}>{t(stage.label)}</button
        >
      {/each}
    </div>
    <div class="detail-actions">
      <button type="button" class="btn" onclick={() => openVisit(selectedLead)}
        >{t("Agendar uma visita")}</button
      >
      <button
        type="button"
        class="btn"
        onclick={() => openProposal(selectedLead)}
        >{t("Registrar uma proposta")}</button
      >
      <button type="button" class="btn" onclick={() => openLead(selectedLead)}
        >{t("Editar")}</button
      >
      <button
        type="button"
        class="btn btn-danger"
        onclick={() => deleteLead(selectedLead)}>{t("Apagar")}</button
      >
    </div>
  </Drawer>
{:else if selectedVisit}
  <Drawer
    title={String(selectedVisit.leadName)}
    subtitle={`${selectedVisit.propertyCode} · ${selectedVisit.propertyTitle}`}
    {t}
    onclose={() => (selectedVisitId = null)}
  >
    <dl class="detail-grid">
      <div>
        <dt>{t("Data")}</dt>
        <dd>{dateBR(selectedVisit.visitOn)}</dd>
      </div>
      <div>
        <dt>{t("Hora")}</dt>
        <dd>{selectedVisit.visitTime || "—"}</dd>
      </div>
      <div>
        <dt>{t("Interessado")}</dt>
        <dd>{selectedVisit.leadName}</dd>
      </div>
      <div>
        <dt>{t("Imóvel")}</dt>
        <dd>{selectedVisit.propertyCode} · {selectedVisit.propertyTitle}</dd>
      </div>
      <div>
        <dt>{t("Estado")}</dt>
        <dd>
          <span class="chip"
            ><span class="dot {statusDot(String(selectedVisit.status))}"
            ></span>{t(labelOf(VISIT_STATUS, selectedVisit.status))}</span
          >
        </dd>
      </div>
      <div class="wide">
        <dt>{t("Observações")}</dt>
        <dd>{selectedVisit.notes || "—"}</dd>
      </div>
    </dl>
    <div class="detail-actions">
      <button
        type="button"
        class="btn"
        onclick={() => openVisit(undefined, selectedVisit)}
        >{t("Editar")}</button
      >
      {#if selectedVisit.status === "scheduled"}
        <button
          type="button"
          class="btn"
          disabled={applying}
          onclick={() =>
            act(
              () =>
                put(`/api/visits/${selectedVisit.id}/status`, {
                  status: "done",
                }),
              t("Visita realizada."),
            )}>{t("Realizada")}</button
        >
        <button
          type="button"
          class="btn"
          disabled={applying}
          onclick={() =>
            act(
              () =>
                put(`/api/visits/${selectedVisit.id}/status`, {
                  status: "no_show",
                }),
              t("Visita marcada como não comparecida."),
            )}>{t("Não veio")}</button
        >
        <button
          type="button"
          class="btn"
          disabled={applying}
          onclick={() =>
            act(
              () =>
                put(`/api/visits/${selectedVisit.id}/status`, {
                  status: "cancelled",
                }),
              t("Visita cancelada."),
            )}>{t("Cancelar a visita")}</button
        >
      {/if}
      <button
        type="button"
        class="btn btn-danger"
        onclick={() => deleteVisit(selectedVisit)}>{t("Apagar")}</button
      >
    </div>
  </Drawer>
{:else if selectedProposal}
  <Drawer
    title={String(selectedProposal.leadName)}
    subtitle={`${selectedProposal.propertyCode} · ${selectedProposal.propertyTitle}`}
    {t}
    onclose={() => (selectedProposalId = null)}
  >
    <dl class="detail-grid">
      <div>
        <dt>{t("Aluguel proposto")}</dt>
        <dd>{money(selectedProposal.rentOfferCents)}</dd>
      </div>
      <div>
        <dt>{t("Garantia")}</dt>
        <dd>{t(labelOf(GUARANTEES, selectedProposal.guarantee))}</dd>
      </div>
      <div>
        <dt>{t("Estado")}</dt>
        <dd>
          <span class="chip"
            ><span class="dot {statusDot(String(selectedProposal.status))}"
            ></span>{t(labelOf(PROPOSAL_STATUS, selectedProposal.status))}</span
          >
        </dd>
      </div>
      <div>
        <dt>{t("Válida até")}</dt>
        <dd>
          {selectedProposal.validUntil
            ? dateBR(selectedProposal.validUntil)
            : "—"}
        </dd>
      </div>
      <div class="wide">
        <dt>{t("Observações")}</dt>
        <dd>{selectedProposal.notes || "—"}</dd>
      </div>
    </dl>
    <div class="detail-actions">
      <button
        type="button"
        class="btn"
        onclick={() => openProposal(undefined, selectedProposal)}
        >{t("Editar")}</button
      >
      {#if selectedProposal.status === "sent"}
        <button
          type="button"
          class="btn"
          disabled={applying}
          onclick={() =>
            act(
              () =>
                put(`/api/proposals/${selectedProposal.id}/status`, {
                  status: "accepted",
                }),
              t("Proposta aceita."),
            )}>{t("Aceitar")}</button
        >
        <button
          type="button"
          class="btn"
          disabled={applying}
          onclick={() =>
            act(
              () =>
                put(`/api/proposals/${selectedProposal.id}/status`, {
                  status: "refused",
                }),
              t("Proposta recusada."),
            )}>{t("Recusar")}</button
        >
      {/if}
      {#if selectedProposal.status === "accepted"}
        <button
          type="button"
          class="btn btn-primary"
          onclick={() => void stack.open(convertForm(selectedProposal))}
          >{t("Virar contrato")}</button
        >
      {/if}
      {#if selectedProposal.status !== "accepted"}
        <button
          type="button"
          class="btn btn-danger"
          onclick={() => deleteProposal(selectedProposal)}>{t("Apagar")}</button
        >
      {/if}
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
  .detail-photo.small {
    width: 96px;
    height: 96px;
    max-height: none;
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
  .stage-row {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 6px;
  }
  .stage-row .btn.active {
    border-color: var(--accent);
    color: var(--accent);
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
  }
</style>
