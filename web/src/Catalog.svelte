<script lang="ts">
  import { del, post, put } from "./api";
  import {
    PERSON_KINDS,
    PROPERTY_KINDS,
    PROPERTY_STATUS,
    labelOf,
    statusDot,
  } from "./labels";
  import type { Data, Field, Row } from "./types";
  import { dateBR, initials, money } from "./ui";
  import FormModal from "./ui/FormModal.svelte";
  import Select from "./ui/Select.svelte";

  let {
    section,
    data,
    t,
    reload,
    notify,
    go,
    confirmAction,
  }: {
    section: "properties" | "people";
    data: Data;
    t: (s: string) => string;
    reload: () => Promise<void>;
    notify: (
      msg: string,
      error?: boolean,
      action?: { label: string; run: () => void },
    ) => void;
    go: (section: string) => void;
    confirmAction: (msg: string, action: () => Promise<void>) => void;
  } = $props();

  let search = $state("");
  let statusFilter = $state("all");
  let selected = $state<Row | null>(null);
  let form = $state<{
    title: string;
    fields: Field[];
    initial: Row;
    submit: (v: Record<string, string | number>) => Promise<void>;
  } | null>(null);

  const owners = $derived(data.people.filter((p) => p.kind === "owner"));
  const properties = $derived(
    data.properties.filter(
      (p) =>
        (statusFilter === "all" || p.status === statusFilter) &&
        `${p.code} ${p.title} ${p.neighborhood} ${p.city} ${p.ownerName ?? ""}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    ),
  );
  const people = $derived(
    data.people.filter((p) =>
      `${p.name} ${p.document} ${p.email} ${p.phone}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ),
  );

  function propertyForm(row?: Row) {
    form = {
      title: row ? t("Eu edito o imóvel") : t("Eu cadastro um imóvel"),
      fields: [
        { key: "code", label: "Código", required: true },
        { key: "title", label: "Título", required: true },
        { key: "kind", label: "Tipo", type: "select", options: PROPERTY_KINDS },
        {
          key: "status",
          label: "Estado",
          type: "select",
          options: PROPERTY_STATUS,
        },
        {
          key: "ownerId",
          label: "Proprietário",
          type: "select",
          options: [
            { value: "", label: "Eu escolho depois" },
            ...owners.map((o) => ({
              value: String(o.id),
              label: String(o.name),
            })),
          ],
        },
        { key: "address", label: "Endereço" },
        { key: "neighborhood", label: "Bairro" },
        { key: "city", label: "Cidade" },
        { key: "state", label: "UF" },
        { key: "zip", label: "CEP" },
        { key: "bedrooms", label: "Quartos", type: "int" },
        { key: "bathrooms", label: "Banheiros", type: "int" },
        { key: "parking", label: "Vagas", type: "int" },
        { key: "areaM2", label: "Área (m²)", type: "int" },
        { key: "rentCents", label: "Aluguel anunciado (R$)", type: "money" },
        { key: "condoFeeCents", label: "Condomínio (R$)", type: "money" },
        { key: "iptuCents", label: "IPTU mensal (R$)", type: "money" },
        {
          key: "features",
          label: "Características",
          hint: "Eu separo por vírgula: portaria, varanda, mobiliado",
        },
        { key: "photo", label: "Foto do imóvel", type: "photo" },
        { key: "description", label: "Descrição", type: "textarea" },
      ],
      initial: row ?? { kind: "apartamento", status: "available", ownerId: "" },
      submit: async (values) => {
        if (row) await put(`/api/properties/${row.id}`, values);
        else await post("/api/properties", values);
        notify(t("Imóvel salvo."), false, {
          label: t("Ver contratos"),
          run: () => go("contracts"),
        });
        await reload();
      },
    };
  }
  function personForm(row?: Row) {
    form = {
      title: row ? t("Eu edito a pessoa") : t("Eu cadastro uma pessoa"),
      fields: [
        { key: "kind", label: "Papel", type: "select", options: PERSON_KINDS },
        { key: "name", label: "Nome", required: true },
        { key: "document", label: "CPF/CNPJ" },
        { key: "email", label: "E-mail" },
        { key: "phone", label: "Telefone" },
        { key: "pixKey", label: "Chave Pix do repasse" },
        { key: "photo", label: "Foto", type: "photo" },
        { key: "notes", label: "Observações", type: "textarea" },
      ],
      initial: row ?? { kind: "owner" },
      submit: async (values) => {
        if (row) await put(`/api/people/${row.id}`, values);
        else await post("/api/people", values);
        notify(t("Pessoa salva."), false, {
          label: t("Ver contratos"),
          run: () => go("contracts"),
        });
        await reload();
      },
    };
  }
</script>

{#if section === "properties"}
  <div class="toolbar">
    <input
      class="input search"
      placeholder={t("Eu busco por código, título, bairro…")}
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
    <button class="btn btn-primary" onclick={() => propertyForm()}
      >{t("Eu cadastro um imóvel")}</button
    >
  </div>
  {#if properties.length === 0}
    <div class="empty">
      <strong>{t("Nenhum imóvel aqui ainda.")}</strong>{t(
        "Eu cadastro o primeiro imóvel da minha carteira.",
      )}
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
              class:selected={selected?.id === p.id}
              onclick={() => (selected = p)}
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
  {#if selected && section === "properties"}
    <section class="detail">
      <div class="detail-head">
        <div>
          <h3>{selected.code} · {selected.title}</h3>
          <span class="muted">{selected.address}</span>
        </div>
        <button
          class="icon-btn"
          aria-label={t("Fechar")}
          onclick={() => (selected = null)}>×</button
        >
      </div>
      <dl class="detail-grid">
        <div>
          <dt>{t("Proprietário")}</dt>
          <dd>{selected.ownerName ?? "—"}</dd>
        </div>
        <div>
          <dt>{t("Aluguel anunciado")}</dt>
          <dd>{money(selected.rentCents)}</dd>
        </div>
        <div>
          <dt>{t("Condomínio")}</dt>
          <dd>{money(selected.condoFeeCents)}</dd>
        </div>
        <div>
          <dt>{t("IPTU mensal")}</dt>
          <dd>{money(selected.iptuCents)}</dd>
        </div>
        <div>
          <dt>{t("Quartos / banhos / vagas")}</dt>
          <dd>
            {selected.bedrooms} / {selected.bathrooms} / {selected.parking}
          </dd>
        </div>
        <div>
          <dt>{t("Vago desde")}</dt>
          <dd>{selected.vacantSince ? dateBR(selected.vacantSince) : "—"}</dd>
        </div>
        <div>
          <dt>{t("Características")}</dt>
          <dd>{selected.features || "—"}</dd>
        </div>
        <div>
          <dt>{t("Descrição")}</dt>
          <dd>{selected.description || "—"}</dd>
        </div>
      </dl>
      <div class="detail-actions">
        <button class="btn" onclick={() => propertyForm(selected ?? undefined)}
          >{t("Eu edito")}</button
        >
        <button
          class="btn"
          onclick={() =>
            confirmAction(t("Eu apago esse imóvel?"), async () => {
              await del(`/api/properties/${selected?.id}`);
              selected = null;
              await reload();
            })}>{t("Eu apago")}</button
        >
      </div>
    </section>
  {/if}
{:else}
  <div class="toolbar">
    <input
      class="input search"
      placeholder={t("Eu busco por nome, documento, e-mail…")}
      bind:value={search}
    />
    <span class="spacer"></span>
    <button class="btn btn-primary" onclick={() => personForm()}
      >{t("Eu cadastro uma pessoa")}</button
    >
  </div>
  {#if people.length === 0}
    <div class="empty">
      <strong>{t("Nenhuma pessoa aqui ainda.")}</strong>{t(
        "Eu cadastro proprietários e inquilinos com foto.",
      )}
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
              class:selected={selected?.id === person.id}
              onclick={() => (selected = person)}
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
  {#if selected && section === "people"}
    <section class="detail">
      <div class="detail-head">
        <div>
          <h3>{selected.name}</h3>
          <span class="muted">{t(labelOf(PERSON_KINDS, selected.kind))}</span>
        </div>
        <button
          class="icon-btn"
          aria-label={t("Fechar")}
          onclick={() => (selected = null)}>×</button
        >
      </div>
      <dl class="detail-grid">
        <div>
          <dt>{t("Documento")}</dt>
          <dd>{selected.document || "—"}</dd>
        </div>
        <div>
          <dt>{t("E-mail")}</dt>
          <dd>{selected.email || "—"}</dd>
        </div>
        <div>
          <dt>{t("Telefone")}</dt>
          <dd>{selected.phone || "—"}</dd>
        </div>
        <div>
          <dt>{t("Chave Pix do repasse")}</dt>
          <dd>{selected.pixKey || "—"}</dd>
        </div>
        <div>
          <dt>{t("Observações")}</dt>
          <dd>{selected.notes || "—"}</dd>
        </div>
      </dl>
      <div class="detail-actions">
        <button class="btn" onclick={() => personForm(selected ?? undefined)}
          >{t("Eu edito")}</button
        >
        <button
          class="btn"
          onclick={() =>
            confirmAction(t("Eu apago essa pessoa?"), async () => {
              await del(`/api/people/${selected?.id}`);
              selected = null;
              await reload();
            })}>{t("Eu apago")}</button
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
