import { api } from "./api";
import {
  cepError,
  documentError,
  emailError,
  isValidDate,
  parseMoneyStrict,
  percentError,
  phoneError,
  timeError,
} from "./masks";
import type { FormStack } from "./form-stack.svelte";
import {
  CONTRACT_STATUS,
  GUARANTEES,
  INDEX_KINDS,
  PERSON_KINDS,
  PROPERTY_KINDS,
  PROPERTY_STATUS,
  opt,
} from "./labels";
import type { Data, Field, FormSpec, Row } from "./types";
import { moneyInput, plusYear, todayISO } from "./ui";

export interface FormCtx {
  t: (s: string) => string;
  getData: () => Data;
  reload: () => Promise<void>;
  notify: (
    msg: string,
    error?: boolean | "info" | "success" | "error",
    action?: { label: string; run: () => void },
  ) => void;
  stack: FormStack;
  go?: (section: string) => void;
}

const VISIT_STATUS = opt([
  ["scheduled", "Agendada"],
  ["done", "Realizada"],
  ["cancelled", "Cancelada"],
  ["no_show", "Não compareceu"],
]);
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
const PROPOSAL_STATUS = opt([
  ["sent", "Enviada"],
  ["accepted", "Aceita"],
  ["refused", "Recusada"],
]);
const STAGES = opt([
  ["new", "Novo"],
  ["visit_scheduled", "Visita marcada"],
  ["proposal", "Proposta"],
  ["approved", "Aprovado"],
  ["lost", "Perdido"],
]);

const propertiesIn = (ctx: FormCtx) =>
  ctx.getData().properties.map((p) => ({
    value: String(p.id),
    label: `${p.code} · ${p.title}`,
  }));
const peopleIn = (ctx: FormCtx, kind: string) =>
  ctx
    .getData()
    .people.filter((p) => p.kind === kind)
    .map((p) => ({ value: String(p.id), label: String(p.name) }));
const contractsIn = (ctx: FormCtx) =>
  ctx.getData().contracts.map((c) => ({
    value: String(c.id),
    label: `${c.propertyCode ?? ""} · ${c.tenantName ?? ""}`,
  }));

function provide(ctx: FormCtx, spec: FormSpec) {
  return () => ctx.stack.open(spec);
}

export function personSpec(ctx: FormCtx, kind = "owner", row?: Row): FormSpec {
  const fields: Field[] = [
    { key: "kind", label: "Papel", type: "select", options: PERSON_KINDS },
    { key: "name", label: "Nome", required: true },
    {
      key: "document",
      label: "CPF/CNPJ",
      mask: "document",
      validate: (value) => documentError(value),
    },
    { key: "email", label: "E-mail", validate: (value) => emailError(value) },
    {
      key: "phone",
      label: "Telefone",
      mask: "phone",
      validate: (value) => phoneError(value),
    },
    { key: "pixKey", label: "Chave Pix do repasse" },
    { key: "photo", label: "Foto", type: "photo" },
    { key: "notes", label: "Observações", type: "textarea" },
  ];
  return {
    title: row ? ctx.t("Editar a pessoa") : ctx.t("Cadastrar uma pessoa"),
    fields,
    initial: row ?? { kind },
    submit: async (values) => {
      const result = row
        ? await api<{ person: Row }>(`/api/people/${row.id}`, {
            method: "PUT",
            body: JSON.stringify(values),
          })
        : await api<{ person: Row }>("/api/people", {
            method: "POST",
            body: JSON.stringify(values),
          });
      ctx.notify(
        ctx.t("Pessoa salva."),
        "success",
        ctx.go
          ? { label: ctx.t("Ver contratos"), run: () => ctx.go?.("contracts") }
          : undefined,
      );
      await ctx.reload();
      return String(result.person.id);
    },
  };
}

export function propertySpec(ctx: FormCtx, row?: Row): FormSpec {
  const fields = (): Field[] => [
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
        { value: "", label: "Escolher depois" },
        ...peopleIn(ctx, "owner"),
      ],
      create: {
        label: "Novo proprietário",
        run: provide(ctx, personSpec(ctx, "owner")),
      },
    },
    { key: "address", label: "Endereço" },
    { key: "neighborhood", label: "Bairro" },
    { key: "city", label: "Cidade" },
    {
      key: "rentCents",
      label: "Aluguel anunciado (R$)",
      type: "money",
      validate: (value) => {
        if (!value.trim()) return "";
        const cents = parseMoneyStrict(value);
        if (cents === null) return "Valor inválido.";
        if (cents < 0) return "O valor não pode ser negativo.";
        return "";
      },
    },
    { key: "photo", label: "Foto do imóvel", type: "photo" },
    { key: "state", label: "UF", group: "Mais detalhes" },
    {
      key: "zip",
      label: "CEP",
      group: "Mais detalhes",
      mask: "cep",
      validate: (value) => cepError(value),
    },
    {
      key: "bedrooms",
      label: "Quartos",
      type: "int",
      min: 0,
      max: 30,
      group: "Mais detalhes",
    },
    {
      key: "bathrooms",
      label: "Banheiros",
      type: "int",
      min: 0,
      max: 30,
      group: "Mais detalhes",
    },
    {
      key: "parking",
      label: "Vagas",
      type: "int",
      min: 0,
      max: 30,
      group: "Mais detalhes",
    },
    {
      key: "areaM2",
      label: "Área (m²)",
      type: "int",
      min: 0,
      max: 100000,
      group: "Mais detalhes",
    },
    {
      key: "condoFeeCents",
      label: "Condomínio (R$)",
      type: "money",
      group: "Mais detalhes",
    },
    {
      key: "iptuCents",
      label: "IPTU mensal (R$)",
      type: "money",
      group: "Mais detalhes",
    },
    {
      key: "features",
      label: "Características",
      hint: "Separar por vírgula: portaria, varanda, mobiliado",
      group: "Mais detalhes",
    },
    {
      key: "description",
      label: "Descrição",
      type: "textarea",
      group: "Mais detalhes",
    },
  ];
  return {
    title: row ? ctx.t("Editar o imóvel") : ctx.t("Cadastrar um imóvel"),
    fields,
    initial: row ?? { kind: "apartamento", status: "available", ownerId: "" },
    submit: async (values) => {
      const result = row
        ? await apiFetch<{ property: Row }>(
            `/api/properties/${row.id}`,
            "PUT",
            values,
          )
        : await apiFetch<{ property: Row }>("/api/properties", "POST", values);
      ctx.notify(
        ctx.t("Imóvel salvo."),
        "success",
        ctx.go
          ? { label: ctx.t("Ver contratos"), run: () => ctx.go?.("contracts") }
          : undefined,
      );
      await ctx.reload();
      return String(result.property.id);
    },
  };
}

export function contractSpec(
  ctx: FormCtx,
  row?: Row,
  prefill?: {
    propertyId?: string;
    ownerId?: string;
    tenantId?: string;
    rentCents?: number;
  },
): FormSpec {
  const fields = (): Field[] => [
    {
      key: "propertyId",
      label: "Imóvel",
      type: "select",
      required: true,
      options: propertiesIn(ctx),
      placeholder: ctx.t("Selecionar…"),
      create: {
        label: "Novo imóvel",
        run: provide(ctx, propertySpec(ctx)),
      },
    },
    {
      key: "ownerId",
      label: "Proprietário",
      type: "select",
      required: true,
      options: peopleIn(ctx, "owner"),
      placeholder: ctx.t("Selecionar…"),
      create: {
        label: "Novo proprietário",
        run: provide(ctx, personSpec(ctx, "owner")),
      },
    },
    {
      key: "tenantId",
      label: "Inquilino",
      type: "select",
      required: true,
      options: peopleIn(ctx, "tenant"),
      placeholder: ctx.t("Selecionar…"),
      create: {
        label: "Novo inquilino",
        run: provide(ctx, personSpec(ctx, "tenant")),
      },
    },
    { key: "startDate", label: "Início", type: "date", required: true },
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
      key: "rentCents",
      label: "Aluguel (R$)",
      type: "money",
      required: true,
      validate: (value) => {
        if (!value.trim()) return "";
        const cents = parseMoneyStrict(value);
        if (cents === null) return "Valor inválido.";
        if (cents <= 0) return "O aluguel precisa ser maior que zero.";
        return "";
      },
    },
    {
      key: "dueDay",
      label: "Dia do vencimento",
      type: "int",
      min: 1,
      max: 31,
      group: "Mais detalhes",
    },
    {
      key: "indexKind",
      label: "Índice de reajuste",
      type: "select",
      options: INDEX_KINDS,
      group: "Mais detalhes",
    },
    {
      key: "readjustMonth",
      label: "Mês do reajuste (1-12)",
      type: "int",
      min: 1,
      max: 12,
      group: "Mais detalhes",
    },
    {
      key: "adminFeeBp",
      label: "Taxa de administração (%)",
      type: "percent",
      min: 0,
      max: 50,
      group: "Mais detalhes",
    },
    {
      key: "guarantee",
      label: "Garantia",
      type: "select",
      options: GUARANTEES,
      group: "Mais detalhes",
    },
    {
      key: "depositCents",
      label: "Caução (R$)",
      type: "money",
      group: "Mais detalhes",
    },
    {
      key: "status",
      label: "Estado",
      type: "select",
      options: CONTRACT_STATUS,
      group: "Mais detalhes",
    },
    {
      key: "notes",
      label: "Observações",
      type: "textarea",
      group: "Mais detalhes",
    },
  ];
  return {
    title: row ? ctx.t("Editar o contrato") : ctx.t("Assinar um contrato"),
    fields,
    initial: row ?? {
      propertyId: prefill?.propertyId ?? "",
      ownerId: prefill?.ownerId ?? "",
      tenantId: prefill?.tenantId ?? "",
      startDate: todayISO(),
      endDate: plusYear(todayISO()),
      rentCents: prefill?.rentCents ?? "",
      dueDay: 10,
      indexKind: "igpm",
      readjustMonth: 1,
      adminFeeBp: 1000,
      guarantee: "fiador",
      status: "active",
    },
    onchange: (key, value, set) => {
      if (key !== "propertyId") return;
      const property = ctx
        .getData()
        .properties.find((p) => String(p.id) === value);
      if (!property) return;
      if (property.ownerId) set("ownerId", String(property.ownerId));
      if (Number(property.rentCents) > 0)
        set("rentCents", moneyInput(Number(property.rentCents)));
    },
    submit: async (values) => {
      const result = row
        ? await apiFetch<{ contract: Row }>(
            `/api/contracts/${row.id}`,
            "PUT",
            values,
          )
        : await apiFetch<{ contract: Row }>("/api/contracts", "POST", values);
      ctx.notify(ctx.t("Contrato salvo."));
      await ctx.reload();
      return String(result.contract.id);
    },
  };
}

export function leadSpec(ctx: FormCtx, row?: Row, prefill?: Row): FormSpec {
  const fields = (): Field[] => [
    { key: "name", label: "Nome", required: true },
    {
      key: "propertyId",
      label: "Imóvel de interesse",
      type: "select",
      options: [{ value: "", label: "Escolher depois" }, ...propertiesIn(ctx)],
      create: {
        label: "Novo imóvel",
        run: provide(ctx, propertySpec(ctx)),
      },
    },
    {
      key: "phone",
      label: "Telefone",
      mask: "phone",
      validate: (v) => phoneError(v),
    },
    { key: "email", label: "E-mail", validate: (v) => emailError(v) },
    { key: "source", label: "Origem", hint: "Portal, indicação, placa…" },
    { key: "stage", label: "Etapa", type: "select", options: STAGES },
    { key: "photo", label: "Foto", type: "photo", group: "Mais detalhes" },
    {
      key: "notes",
      label: "Observações",
      type: "textarea",
      group: "Mais detalhes",
    },
  ];
  return {
    title: row
      ? ctx.t("Editar o interessado")
      : ctx.t("Registrar um interessado"),
    fields,
    initial: row ?? prefill ?? { stage: "new", propertyId: "" },
    submit: async (values) => {
      const result = row
        ? await apiFetch<{ lead: { id: string } }>(
            `/api/leads/${row.id}`,
            "PUT",
            values,
          )
        : await apiFetch<{ lead: { id: string } }>(
            "/api/leads",
            "POST",
            values,
          );
      ctx.notify(ctx.t(row ? "Interessado salvo." : "Interessado registrado."));
      await ctx.reload();
      return result.lead.id;
    },
  };
}

export function visitSpec(
  ctx: FormCtx,
  opts: { row?: Row; lead?: Row } = {},
): FormSpec {
  const { row, lead } = opts;
  const fields = (): Field[] => [
    {
      key: "leadId",
      label: "Interessado",
      type: "select",
      required: true,
      options: ctx.getData().leads.map((l) => ({
        value: String(l.id),
        label: String(l.name),
      })),
      placeholder: ctx.t("Selecionar…"),
      create: {
        label: "Novo interessado",
        run: provide(ctx, leadSpec(ctx)),
      },
    },
    {
      key: "propertyId",
      label: "Imóvel",
      type: "select",
      required: true,
      options: propertiesIn(ctx),
      placeholder: ctx.t("Selecionar…"),
      create: {
        label: "Novo imóvel",
        run: provide(ctx, propertySpec(ctx)),
      },
    },
    { key: "visitOn", label: "Data", type: "date", required: true },
    {
      key: "visitTime",
      label: "Hora (hh:mm)",
      mask: "time",
      placeholder: "14:30",
      validate: (value) => timeError(value),
    },
    {
      key: "status",
      label: "Estado",
      type: "select",
      options: VISIT_STATUS,
      group: "Mais detalhes",
    },
    {
      key: "notes",
      label: "Observações",
      type: "textarea",
      group: "Mais detalhes",
    },
  ];
  return {
    title: row ? ctx.t("Editar a visita") : ctx.t("Agendar uma visita"),
    fields,
    initial: row ?? {
      leadId: lead?.id ? String(lead.id) : "",
      propertyId: lead?.propertyId ? String(lead.propertyId) : "",
      visitOn: todayISO(),
      visitTime: "",
      status: "scheduled",
    },
    onchange: (key, value, set) => {
      if (key !== "leadId") return;
      const found = ctx.getData().leads.find((l) => String(l.id) === value);
      if (found?.propertyId) set("propertyId", String(found.propertyId));
    },
    submit: async (values) => {
      const result = row
        ? await apiFetch<{ visit: { id: string } }>(
            `/api/visits/${row.id}`,
            "PUT",
            values,
          )
        : await apiFetch<{ visit: { id: string } }>(
            "/api/visits",
            "POST",
            values,
          );
      ctx.notify(ctx.t(row ? "Visita salva." : "Visita agendada."));
      await ctx.reload();
      return result.visit.id;
    },
  };
}

export function proposalSpec(
  ctx: FormCtx,
  opts: { row?: Row; lead?: Row } = {},
): FormSpec {
  const { row, lead } = opts;
  const initialProperty = ctx
    .getData()
    .properties.find(
      (p) => String(p.id) === String(row?.propertyId ?? lead?.propertyId ?? ""),
    );
  return {
    title: row ? ctx.t("Editar a proposta") : ctx.t("Registrar uma proposta"),
    fields: (): Field[] => [
      {
        key: "leadId",
        label: "Interessado",
        type: "select",
        required: true,
        options: ctx.getData().leads.map((l) => ({
          value: String(l.id),
          label: String(l.name),
        })),
        placeholder: ctx.t("Selecionar…"),
        create: {
          label: "Novo interessado",
          run: provide(ctx, leadSpec(ctx)),
        },
      },
      {
        key: "propertyId",
        label: "Imóvel",
        type: "select",
        required: true,
        options: propertiesIn(ctx),
        placeholder: ctx.t("Selecionar…"),
        create: {
          label: "Novo imóvel",
          run: provide(ctx, propertySpec(ctx)),
        },
      },
      {
        key: "rentOfferCents",
        label: "Aluguel proposto (R$)",
        type: "money",
        required: true,
        validate: (value) => {
          if (!value.trim()) return "";
          const cents = parseMoneyStrict(value);
          if (cents === null) return "Valor inválido.";
          if (cents <= 0) return "O valor precisa ser maior que zero.";
          return "";
        },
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
      {
        key: "validUntil",
        label: "Válida até",
        type: "date",
        group: "Mais detalhes",
      },
      {
        key: "notes",
        label: "Observações",
        type: "textarea",
        group: "Mais detalhes",
      },
    ],
    initial: row ?? {
      leadId: lead?.id ? String(lead.id) : "",
      propertyId: lead?.propertyId ? String(lead.propertyId) : "",
      rentOfferCents:
        initialProperty && Number(initialProperty.rentCents) > 0
          ? moneyInput(Number(initialProperty.rentCents))
          : "",
      guarantee: "fiador",
      status: "sent",
    },
    onchange: (key, value, set) => {
      if (key !== "propertyId") return;
      const property = ctx
        .getData()
        .properties.find((p) => String(p.id) === value);
      if (property && Number(property.rentCents) > 0)
        set("rentOfferCents", moneyInput(Number(property.rentCents)));
    },
    submit: async (values) => {
      const result = row
        ? await apiFetch<{ proposal: { id: string } }>(
            `/api/proposals/${row.id}`,
            "PUT",
            values,
          )
        : await apiFetch<{ proposal: { id: string } }>(
            "/api/proposals",
            "POST",
            values,
          );
      ctx.notify(ctx.t(row ? "Proposta salva." : "Proposta registrada."));
      await ctx.reload();
      return result.proposal.id;
    },
  };
}

export function inspectionSpec(ctx: FormCtx, row?: Row): FormSpec {
  const fields = (): Field[] => [
    {
      key: "propertyId",
      label: "Imóvel",
      type: "select",
      required: true,
      options: propertiesIn(ctx),
      placeholder: ctx.t("Selecionar…"),
      create: {
        label: "Novo imóvel",
        run: provide(ctx, propertySpec(ctx)),
      },
    },
    {
      key: "contractId",
      label: "Contrato",
      type: "select",
      options: [{ value: "", label: "Sem contrato" }, ...contractsIn(ctx)],
      create: {
        label: "Novo contrato",
        run: provide(ctx, contractSpec(ctx)),
      },
    },
    { key: "kind", label: "Tipo", type: "select", options: INSPECTION_KINDS },
    { key: "heldOn", label: "Data", type: "date", required: true },
    { key: "inspector", label: "Vistoriador" },
    {
      key: "status",
      label: "Estado",
      type: "select",
      options: INSPECTION_STATUS,
      group: "Mais detalhes",
    },
    {
      key: "photo",
      label: "Foto geral",
      type: "photo",
      group: "Mais detalhes",
    },
    {
      key: "notes",
      label: "Observações",
      type: "textarea",
      group: "Mais detalhes",
    },
  ];
  return {
    title: row ? ctx.t("Editar a vistoria") : ctx.t("Fazer uma vistoria"),
    fields,
    initial: row ?? {
      propertyId: "",
      contractId: "",
      kind: "entry",
      heldOn: todayISO(),
      status: "scheduled",
    },
    onchange: (key, value, set) => {
      if (key === "contractId") {
        const contract = ctx
          .getData()
          .contracts.find((c) => String(c.id) === value);
        if (contract?.propertyId)
          set("propertyId", String(contract.propertyId));
      }
    },
    submit: async (values) => {
      if (row) await apiFetch(`/api/inspections/${row.id}`, "PUT", values);
      else await apiFetch("/api/inspections", "POST", values);
      ctx.notify(ctx.t("Vistoria salva."));
      await ctx.reload();
      return row ? String(row.id) : undefined;
    },
  };
}

export function ticketSpec(ctx: FormCtx, row?: Row): FormSpec {
  const fields = (): Field[] => [
    {
      key: "propertyId",
      label: "Imóvel",
      type: "select",
      required: true,
      options: propertiesIn(ctx),
      placeholder: ctx.t("Selecionar…"),
      create: {
        label: "Novo imóvel",
        run: provide(ctx, propertySpec(ctx)),
      },
    },
    { key: "title", label: "Título", required: true },
    {
      key: "category",
      label: "Categoria",
      hint: "Hidráulica, elétrica, pintura…",
    },
    { key: "costCents", label: "Custo (R$)", type: "money" },
    {
      key: "priority",
      label: "Prioridade",
      type: "select",
      options: PRIORITIES,
      group: "Mais detalhes",
    },
    {
      key: "status",
      label: "Estado",
      type: "select",
      options: TICKET_STATUS,
      group: "Mais detalhes",
    },
    {
      key: "responsible",
      label: "Quem paga",
      type: "select",
      options: RESPONSIBLE,
      group: "Mais detalhes",
    },
    {
      key: "openedOn",
      label: "Aberto em",
      type: "date",
      group: "Mais detalhes",
    },
    {
      key: "photo",
      label: "Foto do problema",
      type: "photo",
      group: "Mais detalhes",
    },
    {
      key: "description",
      label: "Descrição",
      type: "textarea",
      group: "Mais detalhes",
    },
  ];
  return {
    title: row ? ctx.t("Editar o chamado") : ctx.t("Abrir um chamado"),
    fields,
    initial: row ?? {
      propertyId: "",
      priority: "normal",
      status: "open",
      responsible: "agency",
      openedOn: todayISO(),
    },
    submit: async (values) => {
      if (row) await apiFetch(`/api/tickets/${row.id}`, "PUT", values);
      else await apiFetch("/api/tickets", "POST", values);
      ctx.notify(ctx.t("Chamado salvo."));
      await ctx.reload();
      return row ? String(row.id) : undefined;
    },
  };
}

/** fetch JSON com o mesmo contrato de erro de api.ts (usado pelas factories). */
async function apiFetch<T = unknown>(
  path: string,
  method: string,
  payload?: unknown,
): Promise<T> {
  return api<T>(path, {
    method,
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
}

/** Validação comum de percentual (exportada para os formulários das telas). */
export function validatePercent(value: string, min = 0, max = 100): string {
  return percentError(value, min, max);
}
