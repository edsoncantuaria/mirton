import { deps, param, session, type App, type Ctx } from "./context.js";
import { HttpError, isCompetence, todaySP } from "./util.js";

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const br = (iso: string) => iso.split("-").reverse().join("/");

const COMPANY_TABLES = [
  "people",
  "properties",
  "contracts",
  "contract_adjustments",
  "rent_charges",
  "rent_payments",
  "payouts",
  "inspections",
  "inspection_items",
  "tickets",
  "leads",
  "visits",
  "proposals",
  "charges",
] as const;

interface CsvKind {
  header: string[];
  sql: string;
}
const CSV_KINDS: Record<string, CsvKind> = {
  properties: {
    header: [
      "codigo",
      "titulo",
      "tipo",
      "bairro",
      "cidade",
      "aluguel",
      "estado",
    ],
    sql: `SELECT code, title, kind, neighborhood, city, rent_cents / 100.0, status
          FROM properties WHERE company_id = ? ORDER BY code`,
  },
  people: {
    header: ["tipo", "nome", "documento", "email", "telefone", "pix"],
    sql: `SELECT kind, name, document, email, phone, pix_key
          FROM people WHERE company_id = ? ORDER BY name`,
  },
  contracts: {
    header: [
      "imovel",
      "inquilino",
      "inicio",
      "fim",
      "aluguel",
      "indice",
      "estado",
    ],
    sql: `SELECT p.code, t.name, ct.start_date, ct.end_date, ct.rent_cents / 100.0,
          ct.index_kind, ct.status FROM contracts ct
          JOIN properties p ON p.id = ct.property_id JOIN people t ON t.id = ct.tenant_id
          WHERE ct.company_id = ? ORDER BY ct.end_date`,
  },
  "rent-charges": {
    header: [
      "competencia",
      "imovel",
      "inquilino",
      "vencimento",
      "valor",
      "pago",
      "estado",
    ],
    sql: `SELECT r.competence, p.code, t.name, r.due_date, r.amount_cents / 100.0,
          r.paid_cents / 100.0, r.status FROM rent_charges r
          JOIN contracts ct ON ct.id = r.contract_id
          JOIN properties p ON p.id = ct.property_id JOIN people t ON t.id = ct.tenant_id
          WHERE r.company_id = ? /*COMP:r*/ ORDER BY r.competence DESC, p.code`,
  },
  payouts: {
    header: [
      "competencia",
      "proprietario",
      "bruto",
      "taxa",
      "descontos",
      "liquido",
      "estado",
    ],
    sql: `SELECT y.competence, o.name, y.gross_cents / 100.0, y.admin_fee_cents / 100.0,
          y.deductions_cents / 100.0, y.net_cents / 100.0, y.status FROM payouts y
          JOIN people o ON o.id = y.owner_id
          WHERE y.company_id = ? /*COMP:y*/ ORDER BY y.competence DESC, o.name`,
  },
  inspections: {
    header: [
      "imovel",
      "tipo",
      "data",
      "vistoriador",
      "itens",
      "estado",
      "observacoes",
    ],
    sql: `SELECT p.code, i.kind, i.held_on, i.inspector,
          (SELECT COUNT(*) FROM inspection_items it WHERE it.inspection_id = i.id),
          i.status, i.notes FROM inspections i
          JOIN properties p ON p.id = i.property_id
          WHERE i.company_id = ? ORDER BY i.held_on DESC`,
  },
  tickets: {
    header: [
      "imovel",
      "titulo",
      "categoria",
      "prioridade",
      "responsavel",
      "custo",
      "aberto",
      "concluido",
      "estado",
    ],
    sql: `SELECT p.code, t.title, t.category, t.priority, t.responsible,
          t.cost_cents / 100.0, t.opened_on, t.done_on, t.status FROM tickets t
          JOIN properties p ON p.id = t.property_id
          WHERE t.company_id = ? ORDER BY t.opened_on DESC`,
  },
  leads: {
    header: [
      "nome",
      "imovel",
      "email",
      "telefone",
      "origem",
      "etapa",
      "observacoes",
    ],
    sql: `SELECT l.name, p.code, l.email, l.phone, l.source, l.stage, l.notes
          FROM leads l LEFT JOIN properties p ON p.id = l.property_id
          WHERE l.company_id = ? ORDER BY l.created_at DESC`,
  },
  visits: {
    header: ["data", "hora", "interessado", "imovel", "estado", "observacoes"],
    sql: `SELECT v.visit_on, v.visit_time, l.name, p.code, v.status, v.notes
          FROM visits v JOIN leads l ON l.id = v.lead_id
          JOIN properties p ON p.id = v.property_id
          WHERE v.company_id = ? ORDER BY v.visit_on, v.visit_time`,
  },
  proposals: {
    header: [
      "interessado",
      "imovel",
      "aluguel_proposto",
      "garantia",
      "validade",
      "estado",
      "observacoes",
    ],
    sql: `SELECT l.name, p.code, pr.rent_offer_cents / 100.0, pr.guarantee,
          pr.valid_until, pr.status, pr.notes FROM proposals pr
          JOIN leads l ON l.id = pr.lead_id
          JOIN properties p ON p.id = pr.property_id
          WHERE pr.company_id = ? ORDER BY pr.created_at DESC`,
  },
};

/** Campo CSV com ; (Excel pt-BR) e proteção contra fórmula (=, +, -, @). */
function csvField(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value === "number") text = value.toFixed(2).replace(".", ",");
  else if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function exportRoutes(app: App): void {
  app.get("/api/export/:kind", (c: Ctx) => {
    const kindName = param(c, "kind");
    const kind = CSV_KINDS[kindName];
    if (!kind) throw new HttpError(404, "Essa exportação não existe.");
    const competence = (c.req.query("competence") ?? "").trim();
    if (competence && !isCompetence(competence))
      throw new HttpError(400, "A competência é ano-mês, tipo 2026-12.");
    const hasCompetence = kind.sql.includes("/*COMP:");
    const sql = kind.sql.replace(
      /\/\*COMP:(\w)\*\//g,
      competence ? `AND $1.competence = ?` : "",
    );
    const params: (string | number)[] = [session(c).companyId];
    if (hasCompetence && competence) params.push(competence);
    const rows = deps(c)
      .db.all<Record<string, unknown>>(sql, ...params)
      .map((row) => Object.values(row));
    const csv = [kind.header, ...rows]
      .map((line) => line.map(csvField).join(";"))
      .join("\r\n");
    return c.body(`\uFEFF${csv}\r\n`, 200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mirton-${kindName}-${todaySP()}.csv"`,
    });
  });

  app.get("/api/backup", (c: Ctx) => {
    const companyId = session(c).companyId;
    const data: Record<string, unknown[]> = {};
    for (const table of COMPANY_TABLES)
      data[table] = deps(c).db.all(
        `SELECT * FROM ${table} WHERE company_id = ?`,
        companyId,
      );
    const company = deps(c).db.get(
      `SELECT id, name, slug, document, phone, address, plan, admin_fee_bp,
       fine_bp, interest_bp FROM companies WHERE id = ?`,
      companyId,
    );
    return c.body(
      JSON.stringify({ app: "mirton", exportedAt: todaySP(), company, data }),
      200,
      {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="mirton-backup-${todaySP()}.json"`,
      },
    );
  });

  app.get("/api/rent-charges/:id/receipt", (c: Ctx) => {
    const companyId = session(c).companyId;
    const rent = deps(c).db.get<{
      id: string;
      competence: string;
      amountCents: number;
      paidCents: number;
      status: string;
      code: string;
      title: string;
      tenant: string;
      company: string;
      document: string;
    }>(
      `SELECT r.id, r.competence, r.amount_cents AS amountCents, r.paid_cents AS paidCents,
       r.status, p.code, p.title, t.name AS tenant, co.name AS company, co.document
       FROM rent_charges r JOIN contracts ct ON ct.id = r.contract_id
       JOIN properties p ON p.id = ct.property_id JOIN people t ON t.id = ct.tenant_id
       JOIN companies co ON co.id = r.company_id
       WHERE r.id = ? AND r.company_id = ?`,
      param(c, "id"),
      companyId,
    );
    if (!rent) throw new HttpError(404, "Esse aluguel não foi encontrado.");
    const payments = deps(c).db.all<{
      amountCents: number;
      method: string;
      paidAt: string;
    }>(
      `SELECT amount_cents AS amountCents, method, paid_at AS paidAt
       FROM rent_payments WHERE rent_charge_id = ? AND company_id = ? ORDER BY paid_at`,
      rent.id,
      companyId,
    );
    if (payments.length === 0)
      throw new HttpError(409, "Ainda não há recebimento para esse aluguel.");
    const lines = payments
      .map(
        (p) =>
          `<tr><td>${esc(br(p.paidAt))}</td><td>${esc(p.method)}</td><td class="n">${esc(brl(p.amountCents))}</td></tr>`,
      )
      .join("");
    const saldo = Math.max(0, rent.amountCents - rent.paidCents);
    return c.html(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<title>Recibo ${esc(rent.code)} ${esc(rent.competence)}</title>
<style>body{font:14px/1.5 "Public Sans",system-ui,sans-serif;color:#211a16;max-width:640px;margin:40px auto;padding:0 20px}
h1{font-weight:500;letter-spacing:-.02em;font-size:28px;margin:0 0 4px}small{color:#6b5f55}
table{width:100%;border-collapse:collapse;margin:20px 0}td,th{border-bottom:1px solid #e3dad0;padding:8px 4px;text-align:left}
.n{text-align:right;font-variant-numeric:tabular-nums}.t{border-top:2px solid #211a16;margin-top:8px;padding-top:8px;display:flex;justify-content:space-between;font-weight:600}
.print-btn{font:inherit;padding:8px 14px;border:1px solid #b75928;background:#b75928;color:#fff;border-radius:2px;cursor:pointer}
@page{margin:18mm}@media print{body{margin:0}.print-btn{display:none}}</style>
<button class="print-btn" onclick="window.print()">Imprimir</button>
<h1>Recibo de aluguel</h1><small>${esc(rent.company)} ${esc(rent.document)}</small>
<p>Recebido de <b>${esc(rent.tenant)}</b> referente ao imóvel <b>${esc(rent.code)} · ${esc(rent.title)}</b>, competência ${esc(rent.competence)}.</p>
<table><thead><tr><th>Data</th><th>Forma</th><th class="n">Valor</th></tr></thead><tbody>${lines}</tbody></table>
<div class="t"><span>Total recebido</span><span>${esc(brl(rent.paidCents))}</span></div>
${saldo > 0 ? `<p><small>Saldo em aberto: ${esc(brl(saldo))}</small></p>` : ""}
</html>`);
  });

  app.get("/api/inspections/:id/report", (c: Ctx) => {
    const companyId = session(c).companyId;
    const inspection = deps(c).db.get<{
      id: string;
      kind: string;
      heldOn: string;
      inspector: string;
      status: string;
      notes: string;
      propertyCode: string;
      propertyTitle: string;
      address: string;
      neighborhood: string;
      city: string;
      state: string;
      company: string;
      document: string;
      contractId: string | null;
    }>(
      `SELECT i.id, i.kind, i.held_on AS heldOn, i.inspector, i.status, i.notes,
       p.code AS propertyCode, p.title AS propertyTitle, p.address, p.neighborhood,
       p.city, p.state, co.name AS company, co.document, i.contract_id AS contractId
       FROM inspections i JOIN properties p ON p.id = i.property_id
       JOIN companies co ON co.id = i.company_id
       WHERE i.id = ? AND i.company_id = ?`,
      param(c, "id"),
      companyId,
    );
    if (!inspection)
      throw new HttpError(404, "Essa vistoria não foi encontrada.");
    const items = deps(c).db.all<{
      room: string;
      item: string;
      condition: string;
      photo: string;
      notes: string;
    }>(
      `SELECT room, item, condition, photo, notes FROM inspection_items
       WHERE inspection_id = ? AND company_id = ? ORDER BY room, item`,
      inspection.id,
      companyId,
    );
    const kinds: Record<string, string> = {
      entry: "Entrada",
      exit: "Saída",
      periodic: "Periódica",
    };
    const states: Record<string, string> = {
      scheduled: "Agendada",
      draft: "Rascunho",
      done: "Concluída",
      cancelled: "Cancelada",
    };
    const conditions: Record<string, string> = {
      ok: "Bom",
      worn: "Desgastado",
      damaged: "Danificado",
    };
    const rowsHtml = items.length
      ? items
          .map(
            (item) =>
              `<tr><td>${esc(item.room)}</td><td>${esc(item.item)}</td><td>${esc(conditions[item.condition] ?? item.condition)}</td><td>${esc(item.notes)}</td><td class="n">${item.photo ? `<img src="${esc(item.photo)}" alt="">` : "—"}</td></tr>`,
          )
          .join("")
      : `<tr><td colspan="5">Nenhum item registrado.</td></tr>`;
    const address = [
      inspection.address,
      inspection.neighborhood,
      inspection.city,
      inspection.state,
    ]
      .filter(Boolean)
      .join(" · ");
    return c.html(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<title>Laudo de vistoria ${esc(inspection.propertyCode)} ${esc(br(inspection.heldOn))}</title>
<style>body{font:14px/1.5 "Public Sans",system-ui,sans-serif;color:#211a16;max-width:760px;margin:40px auto;padding:0 20px}
h1{font-weight:500;letter-spacing:-.02em;font-size:28px;margin:0 0 4px}small{color:#6b5f55}
table{width:100%;border-collapse:collapse;margin:20px 0}td,th{border-bottom:1px solid #e3dad0;padding:8px 4px;text-align:left;vertical-align:top}
.n{text-align:right;font-variant-numeric:tabular-nums}img{width:80px;height:60px;object-fit:cover;border:1px solid #e3dad0}
.print-btn{font:inherit;padding:8px 14px;border:1px solid #b75928;background:#b75928;color:#fff;border-radius:2px;cursor:pointer}
@page{margin:18mm}@media print{body{margin:0}.print-btn{display:none}}</style>
<button class="print-btn" onclick="window.print()">Imprimir</button>
<h1>Laudo de vistoria</h1><small>${esc(inspection.company)} ${esc(inspection.document)}</small>
<p><b>${esc(inspection.propertyCode)} · ${esc(inspection.propertyTitle)}</b><br>${esc(address)}</p>
<p>Tipo: <b>${esc(kinds[inspection.kind] ?? inspection.kind)}</b> · Data: <b>${esc(br(inspection.heldOn))}</b> · Vistoriador: <b>${esc(inspection.inspector || "—")}</b> · Estado: <b>${esc(states[inspection.status] ?? inspection.status)}</b></p>
${inspection.notes ? `<p>${esc(inspection.notes)}</p>` : ""}
<table><thead><tr><th>Cômodo</th><th>Item</th><th>Estado</th><th>Observações</th><th class="n">Foto</th></tr></thead><tbody>${rowsHtml}</tbody></table>
<p><small>Itens registrados: ${items.length}</small></p>
</html>`);
  });

  app.get("/api/payouts/:id/statement", (c: Ctx) => {
    const companyId = session(c).companyId;
    const payout = deps(c).db.get<{
      id: string;
      competence: string;
      grossCents: number;
      adminFeeBp: number;
      adminFeeCents: number;
      deductionsCents: number;
      netCents: number;
      status: string;
      paidAt: string;
      notes: string;
      ownerName: string;
      ownerDocument: string;
      ownerPixKey: string;
      propertyCode: string;
      propertyTitle: string;
      company: string;
      document: string;
    }>(
      `SELECT po.id, po.competence, po.gross_cents AS grossCents,
       po.admin_fee_bp AS adminFeeBp, po.admin_fee_cents AS adminFeeCents,
       po.deductions_cents AS deductionsCents, po.net_cents AS netCents,
       po.status, po.paid_at AS paidAt, po.notes, o.name AS ownerName,
       o.document AS ownerDocument, o.pix_key AS ownerPixKey,
       p.code AS propertyCode, p.title AS propertyTitle,
       co.name AS company, co.document
       FROM payouts po JOIN people o ON o.id = po.owner_id
       JOIN contracts ct ON ct.id = po.contract_id
       JOIN properties p ON p.id = ct.property_id
       JOIN companies co ON co.id = po.company_id
       WHERE po.id = ? AND po.company_id = ?`,
      param(c, "id"),
      companyId,
    );
    if (!payout) throw new HttpError(404, "Esse repasse não foi encontrado.");
    const pct = (payout.adminFeeBp / 100).toLocaleString("pt-BR");
    return c.html(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<title>Extrato de repasse ${esc(payout.propertyCode)} ${esc(payout.competence)}</title>
<style>body{font:14px/1.5 "Public Sans",system-ui,sans-serif;color:#211a16;max-width:640px;margin:40px auto;padding:0 20px}
h1{font-weight:500;letter-spacing:-.02em;font-size:28px;margin:0 0 4px}small{color:#6b5f55}
table{width:100%;border-collapse:collapse;margin:20px 0}td{padding:8px 4px;border-bottom:1px solid #e3dad0}
td:last-child{text-align:right;font-variant-numeric:tabular-nums}.t td{border-top:2px solid #211a16;font-weight:600}
.print-btn{font:inherit;padding:8px 14px;border:1px solid #b75928;background:#b75928;color:#fff;border-radius:2px;cursor:pointer}
@page{margin:18mm}@media print{body{margin:0}.print-btn{display:none}}</style>
<button class="print-btn" onclick="window.print()">Imprimir</button>
<h1>Extrato de repasse</h1><small>${esc(payout.company)} ${esc(payout.document)}</small>
<p>Proprietário: <b>${esc(payout.ownerName)}</b> ${esc(payout.ownerDocument)}<br>
Imóvel: <b>${esc(payout.propertyCode)} · ${esc(payout.propertyTitle)}</b> · Competência: <b>${esc(payout.competence)}</b></p>
<table><tbody>
<tr><td>Aluguel recebido (bruto)</td><td>${esc(brl(payout.grossCents))}</td></tr>
<tr><td>Taxa de administração (${esc(pct)}%)</td><td>− ${esc(brl(payout.adminFeeCents))}</td></tr>
<tr><td>Descontos</td><td>− ${esc(brl(payout.deductionsCents))}</td></tr>
<tr class="t"><td>Líquido ao proprietário</td><td>${esc(brl(payout.netCents))}</td></tr>
</tbody></table>
<p>Chave Pix do proprietário: <b>${esc(payout.ownerPixKey || "—")}</b><br>
Estado: <b>${esc(payout.status === "paid" ? `Pago em ${br(payout.paidAt)}` : "Pendente")}</b></p>
${payout.notes ? `<p><small>${esc(payout.notes)}</small></p>` : ""}
</html>`);
  });
}
