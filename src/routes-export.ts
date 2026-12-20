import { deps, param, session, type App, type Ctx } from "./context.js";
import { HttpError, todaySP } from "./util.js";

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
          WHERE r.company_id = ? ORDER BY r.competence DESC, p.code`,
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
          WHERE y.company_id = ? ORDER BY y.competence DESC, o.name`,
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
    const kind = CSV_KINDS[param(c, "kind")];
    if (!kind) throw new HttpError(404, "Essa exportação não existe.");
    const rows = deps(c)
      .db.all<Record<string, unknown>>(kind.sql, session(c).companyId)
      .map((row) => Object.values(row));
    const csv = [kind.header, ...rows]
      .map((line) => line.map(csvField).join(";"))
      .join("\r\n");
    return c.body(`\uFEFF${csv}\r\n`, 200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mirton-${param(c, "kind")}-${todaySP()}.csv"`,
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
@media print{body{margin:0}}</style>
<h1>Recibo de aluguel</h1><small>${esc(rent.company)} ${esc(rent.document)}</small>
<p>Recebido de <b>${esc(rent.tenant)}</b> referente ao imóvel <b>${esc(rent.code)} · ${esc(rent.title)}</b>, competência ${esc(rent.competence)}.</p>
<table><thead><tr><th>Data</th><th>Forma</th><th class="n">Valor</th></tr></thead><tbody>${lines}</tbody></table>
<div class="t"><span>Total recebido</span><span>${esc(brl(rent.paidCents))}</span></div>
${saldo > 0 ? `<p><small>Saldo em aberto: ${esc(brl(saldo))}</small></p>` : ""}
</html>`);
  });
}
