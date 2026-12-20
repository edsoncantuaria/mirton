import {
  body,
  companyRules,
  deps,
  optionalInt,
  optionalText,
  ownRow,
  param,
  requireChoice,
  requireInt,
  session,
  type App,
  type Ctx,
} from "./context.js";
import {
  dueBreakdown,
  dueDateFor,
  planById,
  readjustedRent,
} from "./domain.js";
import { applyRentPayment, createCharge } from "./payments.js";
import {
  HttpError,
  id,
  isCompetence,
  isDate,
  nowIso,
  todaySP,
} from "./util.js";

const CONTRACT_COLS = `ct.id, ct.property_id AS propertyId, ct.owner_id AS ownerId,
  ct.tenant_id AS tenantId, ct.start_date AS startDate, ct.end_date AS endDate,
  ct.rent_cents AS rentCents, ct.due_day AS dueDay, ct.index_kind AS indexKind,
  ct.readjust_month AS readjustMonth, ct.admin_fee_bp AS adminFeeBp,
  ct.guarantee, ct.deposit_cents AS depositCents, ct.status, ct.notes,
  ct.created_at AS createdAt, p.code AS propertyCode, p.title AS propertyTitle,
  p.photo AS propertyPhoto, o.name AS ownerName, t.name AS tenantName`;
const CONTRACT_FROM = `FROM contracts ct
  JOIN properties p ON p.id = ct.property_id
  JOIN people o ON o.id = ct.owner_id
  JOIN people t ON t.id = ct.tenant_id`;
const RENT_COLS = `r.id, r.contract_id AS contractId, r.competence,
  r.rent_cents AS rentCents, r.condo_fee_cents AS condoFeeCents,
  r.iptu_cents AS iptuCents, r.amount_cents AS amountCents,
  r.due_date AS dueDate, r.status, r.paid_cents AS paidCents,
  r.paid_at AS paidAt, p.code AS propertyCode, p.title AS propertyTitle,
  t.name AS tenantName, o.name AS ownerName`;
const RENT_FROM = `FROM rent_charges r
  JOIN contracts ct ON ct.id = r.contract_id
  JOIN properties p ON p.id = ct.property_id
  JOIN people t ON t.id = ct.tenant_id
  JOIN people o ON o.id = ct.owner_id`;

export interface ContractRow {
  id: string;
  propertyId: string;
  ownerId: string;
  tenantId: string;
  rentCents: number;
  dueDay: number;
  indexKind: string;
  adminFeeBp: number;
  status: string;
}
export function getContract(c: Ctx, contractId: string): ContractRow {
  return ownRow<ContractRow>(
    c,
    "contracts",
    `id, property_id AS propertyId, owner_id AS ownerId, tenant_id AS tenantId,
     rent_cents AS rentCents, due_day AS dueDay, index_kind AS indexKind,
     admin_fee_bp AS adminFeeBp, status`,
    contractId,
    "esse contrato",
  );
}
function contractInput(c: Ctx, input: Record<string, unknown>) {
  const propertyId = optionalText(input.propertyId, 80);
  const ownerId = optionalText(input.ownerId, 80);
  const tenantId = optionalText(input.tenantId, 80);
  ownRow(c, "properties", "id", propertyId, "esse imóvel");
  ownRow(c, "people", "id", ownerId, "esse proprietário");
  ownRow(c, "people", "id", tenantId, "esse inquilino");
  const startDate = optionalText(input.startDate, 10);
  const endDate = optionalText(input.endDate, 10);
  if (!isDate(startDate) || !isDate(endDate) || endDate <= startDate)
    throw new HttpError(400, "As datas do contrato não fecham.");
  return {
    propertyId,
    ownerId,
    tenantId,
    startDate,
    endDate,
    rentCents: requireInt(input.rentCents, "o aluguel", 1, 100_000_000),
    dueDay: optionalInt(input.dueDay, 10, 1, 31),
    indexKind: requireChoice(input.indexKind ?? "igpm", "o índice", [
      "igpm",
      "ipca",
      "fixed",
      "none",
    ]),
    readjustMonth: optionalInt(input.readjustMonth, 1, 1, 12),
    adminFeeBp: optionalInt(
      input.adminFeeBp,
      companyRules(c).adminFeeBp,
      0,
      5000,
    ),
    guarantee: requireChoice(input.guarantee ?? "fiador", "a garantia", [
      "fiador",
      "seguro",
      "caucao",
      "titulo",
      "nenhuma",
    ]),
    depositCents: optionalInt(input.depositCents, 0, 0, 100_000_000),
    status: requireChoice(input.status ?? "active", "o estado", [
      "active",
      "ended",
      "renewed",
      "cancelled",
    ]),
    notes: optionalText(input.notes, 1000),
  };
}
export function syncPropertyStatus(c: Ctx, propertyId: string): void {
  const active = deps(c).db.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM contracts WHERE property_id = ? AND status = 'active'",
    propertyId,
  );
  if (active && active.n > 0)
    deps(c).db.run(
      "UPDATE properties SET status = 'rented', vacant_since = '' WHERE id = ? AND company_id = ?",
      propertyId,
      session(c).companyId,
    );
  else
    deps(c).db.run(
      `UPDATE properties SET status = 'available',
       vacant_since = CASE WHEN vacant_since = '' THEN ? ELSE vacant_since END
       WHERE id = ? AND company_id = ? AND status = 'rented'`,
      todaySP(),
      propertyId,
      session(c).companyId,
    );
}

export function recordReadjustment(
  c: Ctx,
  contract: ContractRow,
  indexKind: string,
  percentBp: number,
  newRent: number,
  appliedOn: string,
): void {
  deps(c).db.run(
    `INSERT INTO contract_adjustments (id, company_id, contract_id, index_kind,
     percent_bp, old_rent_cents, new_rent_cents, applied_on, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id("adj"),
    session(c).companyId,
    contract.id,
    indexKind,
    percentBp,
    contract.rentCents,
    newRent,
    appliedOn,
    nowIso(),
  );
  deps(c).db.run(
    "UPDATE contracts SET rent_cents = ? WHERE id = ? AND company_id = ?",
    newRent,
    contract.id,
    session(c).companyId,
  );
}

export function contractRoutes(app: App): void {
  app.get("/api/contracts", (c: Ctx) => {
    const rows = deps(c).db.all(
      `SELECT ${CONTRACT_COLS} ${CONTRACT_FROM}
       WHERE ct.company_id = ? ORDER BY ct.status, ct.end_date`,
      session(c).companyId,
    );
    return c.json({ contracts: rows });
  });
  app.post("/api/contracts", async (c: Ctx) => {
    const plan = planById(session(c).plan);
    const count = deps(c).db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM contracts WHERE company_id = ? AND status = 'active'",
      session(c).companyId,
    );
    if (count && count.n >= plan.maxContracts)
      throw new HttpError(
        403,
        `O plano ${plan.name} guarda até ${plan.maxContracts} contratos ativos. Suba de plano para assinar mais.`,
      );
    const input = contractInput(c, await body(c));
    const contractId = id("ctr");
    deps(c).db.tx(() => {
      deps(c).db.run(
        `INSERT INTO contracts (id, company_id, property_id, owner_id, tenant_id,
         start_date, end_date, rent_cents, due_day, index_kind, readjust_month,
         admin_fee_bp, guarantee, deposit_cents, status, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        contractId,
        session(c).companyId,
        input.propertyId,
        input.ownerId,
        input.tenantId,
        input.startDate,
        input.endDate,
        input.rentCents,
        input.dueDay,
        input.indexKind,
        input.readjustMonth,
        input.adminFeeBp,
        input.guarantee,
        input.depositCents,
        input.status,
        input.notes,
        nowIso(),
      );
      syncPropertyStatus(c, input.propertyId);
    });
    return c.json({ contract: getContract(c, contractId) }, 201);
  });
  app.put("/api/contracts/:id", async (c: Ctx) => {
    const contractId = param(c, "id");
    const before = getContract(c, contractId);
    const input = contractInput(c, await body(c));
    deps(c).db.tx(() => {
      deps(c).db.run(
        `UPDATE contracts SET property_id = ?, owner_id = ?, tenant_id = ?,
         start_date = ?, end_date = ?, rent_cents = ?, due_day = ?,
         index_kind = ?, readjust_month = ?, admin_fee_bp = ?, guarantee = ?,
         deposit_cents = ?, status = ?, notes = ?
         WHERE id = ? AND company_id = ?`,
        input.propertyId,
        input.ownerId,
        input.tenantId,
        input.startDate,
        input.endDate,
        input.rentCents,
        input.dueDay,
        input.indexKind,
        input.readjustMonth,
        input.adminFeeBp,
        input.guarantee,
        input.depositCents,
        input.status,
        input.notes,
        contractId,
        session(c).companyId,
      );
      syncPropertyStatus(c, before.propertyId);
      syncPropertyStatus(c, input.propertyId);
    });
    return c.json({ contract: getContract(c, contractId) });
  });
  app.post("/api/contracts/:id/readjust", async (c: Ctx) => {
    const contract = getContract(c, param(c, "id"));
    const input = await body<Record<string, unknown>>(c);
    const percentBp = requireInt(input.percentBp, "o percentual", -5000, 10000);
    const indexKind = requireChoice(
      input.indexKind ?? contract.indexKind,
      "o índice",
      ["igpm", "ipca", "fixed"],
    );
    const appliedOn = optionalText(input.appliedOn, 10) || todaySP();
    if (!isDate(appliedOn))
      throw new HttpError(400, "A data de reajuste não fecha.");
    const newRent = readjustedRent(contract.rentCents, percentBp);
    deps(c).db.tx(() =>
      recordReadjustment(c, contract, indexKind, percentBp, newRent, appliedOn),
    );
    return c.json({
      contractId: contract.id,
      indexKind,
      percentBp,
      oldRentCents: contract.rentCents,
      newRentCents: newRent,
      appliedOn,
    });
  });
  app.get("/api/contracts/:id/adjustments", (c: Ctx) => {
    const contract = getContract(c, param(c, "id"));
    const rows = deps(c).db.all(
      `SELECT id, index_kind AS indexKind, percent_bp AS percentBp,
       old_rent_cents AS oldRentCents, new_rent_cents AS newRentCents,
       applied_on AS appliedOn FROM contract_adjustments
       WHERE contract_id = ? AND company_id = ? ORDER BY applied_on DESC`,
      contract.id,
      session(c).companyId,
    );
    return c.json({ adjustments: rows });
  });

  app.get("/api/rent-charges", (c: Ctx) => {
    const competence = c.req.query("competence") ?? "";
    const asOf = c.req.query("asOf") ?? todaySP();
    if (competence && !isCompetence(competence))
      throw new HttpError(400, "A competência é ano-mês, tipo 2026-12.");
    if (!isDate(asOf)) throw new HttpError(400, "A data não fecha.");
    const rules = companyRules(c);
    const rows = deps(c).db.all<Record<string, unknown>>(
      `SELECT ${RENT_COLS} ${RENT_FROM} WHERE r.company_id = ?
       ${competence ? "AND r.competence = ?" : ""}
       ORDER BY r.due_date DESC, p.code`,
      ...(competence
        ? [session(c).companyId, competence]
        : [session(c).companyId]),
    );
    const rentCharges = rows.map((row) => {
      const due = dueBreakdown(
        Number(row.amountCents),
        String(row.dueDate),
        asOf,
        rules,
      );
      const paid = Number(row.paidCents);
      return {
        ...row,
        fineCents: row.status === "paid" ? 0 : due.fineCents,
        interestCents: row.status === "paid" ? 0 : due.interestCents,
        daysLate: row.status === "paid" ? 0 : due.daysLate,
        totalCents: row.status === "paid" ? paid : due.totalCents,
        balanceCents:
          row.status === "paid" ? 0 : Math.max(0, due.totalCents - paid),
        overdue:
          row.status === "open" && due.daysLate > 0 && paid < due.totalCents,
      };
    });
    return c.json({ rentCharges, asOf });
  });
  app.post("/api/rent-charges/generate", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const competence = optionalText(input.competence, 7);
    if (!isCompetence(competence))
      throw new HttpError(400, "A competência é ano-mês, tipo 2026-12.");
    const contracts = deps(c).db.all<{
      id: string;
      rentCents: number;
      dueDay: number;
      condoFeeCents: number;
      iptuCents: number;
    }>(
      `SELECT ct.id, ct.rent_cents AS rentCents, ct.due_day AS dueDay,
       p.condo_fee_cents AS condoFeeCents, p.iptu_cents AS iptuCents
       FROM contracts ct JOIN properties p ON p.id = ct.property_id
       WHERE ct.company_id = ? AND ct.status = 'active'
       AND ct.start_date <= ? AND ct.end_date >= ?`,
      session(c).companyId,
      `${competence}-31`,
      `${competence}-01`,
    );
    let created = 0;
    deps(c).db.tx(() => {
      for (const ct of contracts) {
        const exists = deps(c).db.get(
          "SELECT id FROM rent_charges WHERE contract_id = ? AND competence = ?",
          ct.id,
          competence,
        );
        if (exists) continue;
        deps(c).db.run(
          `INSERT INTO rent_charges (id, company_id, contract_id, competence,
           rent_cents, condo_fee_cents, iptu_cents, amount_cents, due_date,
           status, paid_cents, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 0, ?)`,
          id("alu"),
          session(c).companyId,
          ct.id,
          competence,
          ct.rentCents,
          ct.condoFeeCents,
          ct.iptuCents,
          ct.rentCents + ct.condoFeeCents + ct.iptuCents,
          dueDateFor(competence, ct.dueDay),
          nowIso(),
        );
        created++;
      }
    });
    return c.json({ competence, created, contracts: contracts.length });
  });
  app.post("/api/rent-charges/:id/pay", async (c: Ctx) => {
    const rentId = param(c, "id");
    const rent = ownRow<{
      amountCents: number;
      paidCents: number;
      dueDate: string;
      status: string;
    }>(
      c,
      "rent_charges",
      "amount_cents AS amountCents, paid_cents AS paidCents, due_date AS dueDate, status",
      rentId,
      "esse aluguel",
    );
    if (rent.status !== "open")
      throw new HttpError(409, "Esse aluguel não está aberto.");
    const input = await body<Record<string, unknown>>(c);
    const paidAt = optionalText(input.paidAt, 10) || todaySP();
    if (!isDate(paidAt)) throw new HttpError(400, "A data não fecha.");
    const due = dueBreakdown(
      rent.amountCents,
      rent.dueDate,
      paidAt,
      companyRules(c),
    );
    const balance = due.totalCents - rent.paidCents;
    const amountCents = requireInt(
      input.amountCents,
      "o valor recebido",
      1,
      balance,
    );
    deps(c).db.tx(() =>
      applyRentPayment(deps(c).db, rentId, amountCents, "manual", paidAt),
    );
    return c.json({ ok: true, balanceCents: balance - amountCents });
  });
  app.post("/api/rent-charges/:id/checkout", async (c: Ctx) => {
    const rentId = param(c, "id");
    const rent = ownRow<{
      amountCents: number;
      paidCents: number;
      dueDate: string;
      status: string;
      competence: string;
    }>(
      c,
      "rent_charges",
      "amount_cents AS amountCents, paid_cents AS paidCents, due_date AS dueDate, status, competence",
      rentId,
      "esse aluguel",
    );
    if (rent.status !== "open")
      throw new HttpError(409, "Esse aluguel não está aberto.");
    const input = await body<Record<string, unknown>>(c);
    const due = dueBreakdown(
      rent.amountCents,
      rent.dueDate,
      todaySP(),
      companyRules(c),
    );
    const balance = due.totalCents - rent.paidCents;
    const charge = await createCharge(
      deps(c).db,
      {
        companyId: session(c).companyId,
        companyName: session(c).companyName,
        purpose: "rent",
        refId: rentId,
        title: `Aluguel ${rent.competence} — ${session(c).companyName}`,
        provider: optionalText(input.provider, 30),
        amountCents: requireInt(input.amountCents, "o valor", 100, balance),
        installments: requireInt(input.installments ?? 1, "as parcelas", 1, 12),
        maxCents: balance,
      },
      deps(c).paymentEnv,
      deps(c).fetchFn,
    );
    return c.json({ charge }, 201);
  });
  app.post("/api/rent-charges/:id/cancel", (c: Ctx) => {
    const rentId = param(c, "id");
    ownRow(c, "rent_charges", "id", rentId, "esse aluguel");
    deps(c).db.run(
      "UPDATE rent_charges SET status = 'cancelled' WHERE id = ? AND company_id = ? AND status = 'open'",
      rentId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
}
