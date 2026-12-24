<script lang="ts">
  import { MessageCircle, Phone, Plus } from "lucide-svelte";
  import { onCta } from "./cta.svelte";
  import { del } from "./api";
  import { createFormStack } from "./form-stack.svelte";
  import { personSpec, propertySpec } from "./forms";
  import {
    CONTRACT_STATUS,
    PERSON_KINDS,
    PROPERTY_KINDS,
    PROPERTY_STATUS,
    labelOf,
    statusDot,
  } from "./labels";
  import { onlyDigits, telHref, whatsappHref } from "./masks";
  import type { Data, Notify, Row, SearchSeed } from "./types";
  import { dateBR, initials, money } from "./ui";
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
    go,
    confirmAction,
    seed = null,
  }: {
    ctaTick: number;
    section: "properties" | "people";
    data: Data;
    t: (s: string) => string;
    reload: () => Promise<void>;
    notify: Notify;
    go: (section: string) => void;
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
    go,
  });

  onCta(
    () => ctaTick,
    () => openCurrent(),
  );

  let search = $state("");
  let statusFilter = $state("all");
  let roleFilter = $state("all");
  let selectedId = $state<string | null>(null);
  let appliedSeed = -1;

  $effect(() => {
    if (section === "properties" || section === "people") selectedId = null;
  });

  $effect(() => {
    if (seed && seed.nonce !== appliedSeed && seed.section === section) {
      appliedSeed = seed.nonce;
      search = seed.term;
    }
  });

  function openCurrent() {
    if (section === "properties") openProperty();
    else openPerson();
  }
  function openProperty(row?: Row) {
    void stack.open(propertySpec(ctx(), row));
  }
  function openPerson(row?: Row, kind = "owner") {
    void stack.open(personSpec(ctx(), kind, row));
  }

  const properties = $derived.by(() => {
    const q = search.trim().toLowerCase();
    const digits = onlyDigits(q);
    return data.properties.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      const text =
        `${p.code} ${p.title} ${p.neighborhood} ${p.city} ${p.ownerName ?? ""}`.toLowerCase();
      return (
        text.includes(q) ||
        (digits.length >= 2 && onlyDigits(String(p.zip ?? "")).includes(digits))
      );
    });
  });
  const people = $derived.by(() => {
    const q = search.trim().toLowerCase();
    const digits = onlyDigits(q);
    return data.people.filter((p) => {
      if (roleFilter !== "all" && p.kind !== roleFilter) return false;
      const text =
        `${p.name} ${p.email} ${p.phone ?? ""} ${p.document ?? ""}`.toLowerCase();
      return (
        text.includes(q) ||
        (digits.length >= 2 &&
          (onlyDigits(String(p.document ?? "")).includes(digits) ||
            onlyDigits(String(p.phone ?? "")).includes(digits)))
      );
    });
  });
  const selectedProperty = $derived(
    section === "properties"
      ? (data.properties.find((p) => String(p.id) === selectedId) ?? null)
      : null,
  );
  const selectedPerson = $derived(
    section === "people"
      ? (data.people.find((p) => String(p.id) === selectedId) ?? null)
      : null,
  );
  const propertyContracts = $derived(
    selectedProperty
      ? data.contracts.filter(
          (c) => String(c.propertyId) === String(selectedProperty.id),
        )
      : [],
  );
  const propertyInspections = $derived(
    selectedProperty
      ? data.inspections.filter(
          (i) => String(i.propertyId) === String(selectedProperty.id),
        )
      : [],
  );
  const propertyTickets = $derived(
    selectedProperty
      ? data.tickets.filter(
          (i) => String(i.propertyId) === String(selectedProperty.id),
        )
      : [],
  );
  const personContracts = $derived(
    selectedPerson
      ? data.contracts.filter(
          (c) =>
            String(c.ownerId) === String(selectedPerson.id) ||
            String(c.tenantId) === String(selectedPerson.id),
        )
      : [],
  );
  const personProperties = $derived(
    selectedPerson
      ? data.properties.filter(
          (p) => String(p.ownerId) === String(selectedPerson.id),
        )
      : [],
  );
  const personPropertyIds = $derived([
    ...personProperties.map((p) => String(p.id)),
    ...personContracts.map((c) => String(c.propertyId)),
  ]);
  const personInspections = $derived(
    selectedPerson
      ? data.inspections.filter((i) =>
          personPropertyIds.includes(String(i.propertyId)),
        )
      : [],
  );
  const personTickets = $derived(
    selectedPerson
      ? data.tickets.filter((ticket) =>
          personPropertyIds.includes(String(ticket.propertyId)),
        )
      : [],
  );
  function clearFilters() {
    search = "";
    statusFilter = "all";
    roleFilter = "all";
  }
  function askDelete(message: string, run: () => Promise<void>) {
    confirmAction(message, async () => {
      await run();
      selectedId = null;
    });
  }
</script>

{#if section === "properties"}
  <div class="toolbar">
    <input
      class="input search"
      placeholder={t("Buscar por código, título, bairro…")}
      aria-label={t("Buscar por código, título, bairro…")}
      bind:value={search}
    />
    <Select
      bind:value={statusFilter}
      options={[
        { value: "all", label: t("Todos os estados") },
        ...PROPERTY_STATUS.map((o) => ({ ...o, label: t(o.label) })),
      ]}
      label={t("Estado")}
    />
    <span class="spacer"></span>
    <button type="button" class="btn" onclick={() => openProperty()}>
      <Plus size={14} aria-hidden="true" />{t("Novo imóvel")}
    </button>
  </div>
  {#if data.properties.length === 0}
    <div class="empty">
      <strong>{t("Nenhum imóvel aqui ainda.")}</strong>{t(
        "Cadastre o primeiro imóvel da carteira.",
      )}
      <div class="empty-action">
        <button
          type="button"
          class="btn btn-primary"
          onclick={() => openProperty()}
          ><Plus size={14} aria-hidden="true" />{t(
            "Cadastrar o primeiro imóvel",
          )}</button
        >
      </div>
    </div>
  {:else if properties.length === 0}
    <div class="empty">
      <strong>{t("Nenhum imóvel com esses filtros.")}</strong>{t(
        "Ajuste a busca ou o estado para ver a carteira.",
      )}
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
          ><tr>
            <th>{t("Imóvel")}</th><th>{t("Tipo")}</th><th
              >{t("Proprietário")}</th
            >
            <th class="num">{t("Quartos")}</th><th class="num">{t("Área")}</th>
            <th class="num">{t("Aluguel")}</th><th>{t("Estado")}</th>
          </tr></thead
        >
        <tbody>
          {#each properties as p (p.id)}
            <tr
              class:clickable={true}
              class:selected={selectedId === p.id}
              onclick={() => (selectedId = String(p.id))}
            >
              <td
                ><div class="cell-main">
                  {#if p.photo}<img
                      class="thumb"
                      src={String(p.photo)}
                      alt=""
                    />{:else}<div class="avatar-fallback">{p.code}</div>{/if}
                  <div>
                    <strong>{p.code} · {p.title}</strong><small
                      >{p.neighborhood}{p.city ? `, ${p.city}` : ""}</small
                    >
                  </div>
                </div></td
              >
              <td>{t(labelOf(PROPERTY_KINDS, p.kind))}</td>
              <td>{p.ownerName ?? "—"}</td>
              <td class="num">{p.bedrooms}</td>
              <td class="num">{p.areaM2} m²</td>
              <td class="num">{money(p.rentCents)}</td>
              <td
                ><span class="chip"
                  ><span class="dot {statusDot(String(p.status))}"></span>{t(
                    labelOf(PROPERTY_STATUS, p.status),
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
      placeholder={t("Buscar por nome, documento, e-mail…")}
      aria-label={t("Buscar por nome, documento, e-mail…")}
      bind:value={search}
    />
    <Select
      bind:value={roleFilter}
      options={[
        { value: "all", label: t("Todos os papéis") },
        ...PERSON_KINDS.map((o) => ({ ...o, label: t(o.label) })),
      ]}
      label={t("Papel")}
    />
    <span class="spacer"></span>
    <button type="button" class="btn" onclick={() => openPerson()}>
      <Plus size={14} aria-hidden="true" />{t("Nova pessoa")}
    </button>
  </div>
  {#if data.people.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma pessoa aqui ainda.")}</strong>{t(
        "Cadastrar proprietários e inquilinos com foto.",
      )}
      <div class="empty-action">
        <button
          type="button"
          class="btn btn-primary"
          onclick={() => openPerson()}
          ><Plus size={14} aria-hidden="true" />{t(
            "Cadastrar a primeira pessoa",
          )}</button
        >
      </div>
    </div>
  {:else if people.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma pessoa com esses filtros.")}</strong>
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
            ><th>{t("Pessoa")}</th><th>{t("Papel")}</th><th>{t("Documento")}</th
            ><th>{t("Contato")}</th><th>{t("Chave Pix")}</th></tr
          ></thead
        >
        <tbody>
          {#each people as person (person.id)}
            <tr
              class:clickable={true}
              class:selected={selectedId === person.id}
              onclick={() => (selectedId = String(person.id))}
            >
              <td
                ><div class="cell-main">
                  {#if person.photo}<img
                      class="avatar"
                      src={String(person.photo)}
                      alt=""
                    />{:else}<div class="avatar-fallback">
                      {initials(person.name)}
                    </div>{/if}
                  <div>
                    <strong>{person.name}</strong><small
                      >{person.email || "—"}</small
                    >
                  </div>
                </div></td
              >
              <td
                ><span class="chip"
                  ><span class="dot accent"></span>{t(
                    labelOf(PERSON_KINDS, person.kind),
                  )}</span
                ></td
              >
              <td>{person.document || "—"}</td>
              <td>{person.phone || "—"}</td>
              <td>{person.pixKey || "—"}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{/if}

{#if selectedProperty}
  <Drawer
    title={`${selectedProperty.code} · ${selectedProperty.title}`}
    subtitle={String(selectedProperty.address ?? "")}
    {t}
    onclose={() => (selectedId = null)}
  >
    {#if selectedProperty.photo}
      <img
        class="detail-photo"
        src={String(selectedProperty.photo)}
        alt={t("Foto do imóvel")}
      />
    {/if}
    <dl class="detail-grid">
      <div>
        <dt>{t("Proprietário")}</dt>
        <dd>{selectedProperty.ownerName ?? "—"}</dd>
      </div>
      <div>
        <dt>{t("Aluguel anunciado")}</dt>
        <dd>{money(selectedProperty.rentCents)}</dd>
      </div>
      <div>
        <dt>{t("Condomínio")}</dt>
        <dd>{money(selectedProperty.condoFeeCents)}</dd>
      </div>
      <div>
        <dt>{t("IPTU mensal")}</dt>
        <dd>{money(selectedProperty.iptuCents)}</dd>
      </div>
      <div>
        <dt>{t("Quartos / banhos / vagas")}</dt>
        <dd>
          {selectedProperty.bedrooms} / {selectedProperty.bathrooms} / {selectedProperty.parking}
        </dd>
      </div>
      <div>
        <dt>{t("Área")}</dt>
        <dd>{selectedProperty.areaM2} m²</dd>
      </div>
      <div>
        <dt>{t("Tipo")}</dt>
        <dd>{t(labelOf(PROPERTY_KINDS, selectedProperty.kind))}</dd>
      </div>
      <div>
        <dt>{t("CEP")}</dt>
        <dd>{selectedProperty.zip || "—"}</dd>
      </div>
      <div>
        <dt>{t("Cidade / UF")}</dt>
        <dd>
          {[selectedProperty.city, selectedProperty.state]
            .filter(Boolean)
            .join(" / ") || "—"}
        </dd>
      </div>
      <div>
        <dt>{t("Vago desde")}</dt>
        <dd>
          {selectedProperty.vacantSince
            ? dateBR(selectedProperty.vacantSince)
            : "—"}
        </dd>
      </div>
      <div>
        <dt>{t("Características")}</dt>
        <dd>{selectedProperty.features || "—"}</dd>
      </div>
      <div>
        <dt>{t("Descrição")}</dt>
        <dd>{selectedProperty.description || "—"}</dd>
      </div>
    </dl>
    {#if propertyContracts.length}
      <h4 class="history-title">{t("Contratos")}</h4>
      <ul class="history">
        {#each propertyContracts as contract (contract.id)}
          <li>
            <span
              >{dateBR(contract.startDate)} – {dateBR(contract.endDate)} ·
              {contract.tenantName}</span
            >
            <span class="chip"
              ><span class="dot {statusDot(String(contract.status))}"></span>{t(
                labelOf(CONTRACT_STATUS, contract.status),
              )}</span
            >
          </li>
        {/each}
      </ul>
    {/if}
    {#if propertyInspections.length}
      <h4 class="history-title">{t("Vistorias")}</h4>
      <ul class="history">
        {#each propertyInspections as inspection (inspection.id)}
          <li>
            <span
              >{dateBR(inspection.heldOn)} · {inspection.inspector || "—"}</span
            >
            <span class="muted">{inspection.items.length} {t("itens")}</span>
          </li>
        {/each}
      </ul>
    {/if}
    {#if propertyTickets.length}
      <h4 class="history-title">{t("Manutenção")}</h4>
      <ul class="history">
        {#each propertyTickets as ticket (ticket.id)}
          <li>
            <span>{ticket.title}</span>
            <span class="muted">{money(ticket.costCents)}</span>
          </li>
        {/each}
      </ul>
    {/if}
    <div class="detail-actions">
      {#if propertyContracts.length}
        <button
          type="button"
          class="btn"
          onclick={() => {
            selectedId = null;
            go("contracts");
          }}>{t("Ver contratos")}</button
        >
      {/if}
      <button
        type="button"
        class="btn"
        onclick={() => openProperty(selectedProperty ?? undefined)}
        >{t("Editar")}</button
      >
      <button
        type="button"
        class="btn btn-danger"
        onclick={() =>
          askDelete(
            t("Apagar esse imóvel? Registros em uso bloqueiam a exclusão."),
            async () => {
              await del(`/api/properties/${selectedId}`);
              await reload();
            },
          )}>{t("Apagar")}</button
      >
    </div>
  </Drawer>
{:else if selectedPerson}
  <Drawer
    title={String(selectedPerson.name)}
    subtitle={t(labelOf(PERSON_KINDS, selectedPerson.kind))}
    {t}
    onclose={() => (selectedId = null)}
  >
    {#if selectedPerson.photo}
      <img
        class="detail-photo small"
        src={String(selectedPerson.photo)}
        alt={String(selectedPerson.name)}
      />
    {/if}
    <dl class="detail-grid">
      <div>
        <dt>{t("Documento")}</dt>
        <dd>{selectedPerson.document || "—"}</dd>
      </div>
      <div>
        <dt>{t("E-mail")}</dt>
        <dd>
          {#if selectedPerson.email}
            <a href={`mailto:${selectedPerson.email}`}>{selectedPerson.email}</a
            >
          {:else}—{/if}
        </dd>
      </div>
      <div>
        <dt>{t("Telefone")}</dt>
        <dd>{selectedPerson.phone || "—"}</dd>
      </div>
      <div>
        <dt>{t("Chave Pix do repasse")}</dt>
        <dd>{selectedPerson.pixKey || "—"}</dd>
      </div>
      <div class="wide">
        <dt>{t("Observações")}</dt>
        <dd>{selectedPerson.notes || "—"}</dd>
      </div>
    </dl>
    {#if selectedPerson.phone}
      <div class="contact-row">
        <a
          class="btn"
          href={telHref(String(selectedPerson.phone))}
          aria-label={t("Ligar")}
        >
          <Phone size={14} aria-hidden="true" />{t("Ligar")}
        </a>
        <a
          class="btn"
          href={whatsappHref(String(selectedPerson.phone))}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("WhatsApp")}
        >
          <MessageCircle size={14} aria-hidden="true" />{t("WhatsApp")}
        </a>
      </div>
    {/if}
    {#if personProperties.length}
      <h4 class="history-title">{t("Imóveis do proprietário")}</h4>
      <ul class="history">
        {#each personProperties as property (property.id)}
          <li>
            <span>{property.code} · {property.title}</span>
            <span class="muted">{money(property.rentCents)}</span>
          </li>
        {/each}
      </ul>
    {/if}
    {#if personContracts.length}
      <h4 class="history-title">{t("Contratos")}</h4>
      <ul class="history">
        {#each personContracts as contract (contract.id)}
          <li>
            <span
              >{contract.propertyCode} · {contract.propertyTitle} · {dateBR(
                contract.startDate,
              )} – {dateBR(contract.endDate)}</span
            >
            <span class="chip"
              ><span class="dot {statusDot(String(contract.status))}"></span>{t(
                labelOf(CONTRACT_STATUS, contract.status),
              )}</span
            >
          </li>
        {/each}
      </ul>
    {/if}
    {#if personInspections.length}
      <h4 class="history-title">{t("Vistorias")}</h4>
      <ul class="history">
        {#each personInspections as inspection (inspection.id)}
          <li>
            <span
              >{dateBR(inspection.heldOn)} · {inspection.inspector || "—"}</span
            >
            <span class="muted">{inspection.items.length} {t("itens")}</span>
          </li>
        {/each}
      </ul>
    {/if}
    {#if personTickets.length}
      <h4 class="history-title">{t("Manutenção")}</h4>
      <ul class="history">
        {#each personTickets as ticket (ticket.id)}
          <li>
            <span>{ticket.title}</span>
            <span class="muted">{money(ticket.costCents)}</span>
          </li>
        {/each}
      </ul>
    {/if}
    <div class="detail-actions">
      {#if personContracts.length}
        <button
          type="button"
          class="btn"
          onclick={() => {
            selectedId = null;
            go("contracts");
          }}>{t("Ver contratos")}</button
        >
      {/if}
      <button
        type="button"
        class="btn"
        onclick={() => openPerson(selectedPerson ?? undefined)}
        >{t("Editar")}</button
      >
      <button
        type="button"
        class="btn btn-danger"
        onclick={() =>
          askDelete(
            t("Apagar essa pessoa? Registros em uso bloqueiam a exclusão."),
            async () => {
              await del(`/api/people/${selectedId}`);
              await reload();
            },
          )}>{t("Apagar")}</button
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
  .detail-photo.small {
    width: 96px;
    height: 96px;
    max-height: none;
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
  .contact-row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 10px;
  }
</style>
