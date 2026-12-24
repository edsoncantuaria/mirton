import {
  body,
  deps,
  optionalInt,
  optionalText,
  ownRow,
  param,
  session,
  type App,
  type Ctx,
} from "./context.js";
import { payoutCalc } from "./domain.js";
import {
  HttpError,
  id,
  isCompetence,
  isDate,
  nowIso,
  todaySP,
} from "./util.js";

export function payoutRoutes(app: App): void {
  app.get("/api/payouts", (c: Ctx) => {
    const competence = c.req.query("competence") ?? "";
    const rows = deps(c).db.all(
      `SELECT po.id, po.contract_id AS contractId, po.owner_id AS ownerId,
       po.competence, po.gross_cents AS grossCents, po.admin_fee_bp AS adminFeeBp,
       po.admin_fee_cents AS adminFeeCents, po.deductions_cents AS deductionsCents,
       po.net_cents AS netCents, po.status, po.paid_at AS paidAt, po.notes,
       o.name AS ownerName, o.pix_key AS ownerPixKey, o.phone AS ownerPhone,
       p.code AS propertyCode,
       p.title AS propertyTitle
       FROM payouts po JOIN people o ON o.id = po.owner_id
       JOIN contracts ct ON ct.id = po.contract_id
       JOIN properties p ON p.id = ct.property_id
       WHERE po.company_id = ? ${competence ? "AND po.competence = ?" : ""}
       ORDER BY po.competence DESC, o.name`,
      ...(competence
        ? [session(c).companyId, competence]
        : [session(c).companyId]),
    );
    return c.json({ payouts: rows });
  });
  app.post("/api/payouts/generate", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const competence = optionalText(input.competence, 7);
    if (!isCompetence(competence))
      throw new HttpError(400, "A competência é ano-mês, tipo 2026-12.");
    const rows = deps(c).db.all<{
      contractId: string;
      ownerId: string;
      rentCents: number;
      paidCents: number;
      adminFeeBp: number;
    }>(
      `SELECT ct.id AS contractId, ct.owner_id AS ownerId,
       r.rent_cents AS rentCents, r.paid_cents AS paidCents,
       ct.admin_fee_bp AS adminFeeBp
       FROM rent_charges r JOIN contracts ct ON ct.id = r.contract_id
       WHERE r.company_id = ? AND r.competence = ? AND r.paid_cents > 0
       AND r.status != 'cancelled'`,
      session(c).companyId,
      competence,
    );
    let created = 0;
    deps(c).db.tx(() => {
      for (const row of rows) {
        if (
          deps(c).db.get(
            "SELECT id FROM payouts WHERE contract_id = ? AND competence = ?",
            row.contractId,
            competence,
          )
        )
          continue;
        const gross = Math.min(row.paidCents, row.rentCents);
        const calc = payoutCalc(gross, row.adminFeeBp, 0);
        deps(c).db.run(
          `INSERT INTO payouts (id, company_id, contract_id, owner_id, competence,
           gross_cents, admin_fee_bp, admin_fee_cents, deductions_cents,
           net_cents, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'pending', ?)`,
          id("rep"),
          session(c).companyId,
          row.contractId,
          row.ownerId,
          competence,
          gross,
          row.adminFeeBp,
          calc.adminFeeCents,
          calc.netCents,
          nowIso(),
        );
        created++;
      }
    });
    return c.json({ competence, created });
  });
  app.put("/api/payouts/:id", async (c: Ctx) => {
    const payoutId = param(c, "id");
    const payout = ownRow<{
      grossCents: number;
      adminFeeBp: number;
      status: string;
    }>(
      c,
      "payouts",
      "gross_cents AS grossCents, admin_fee_bp AS adminFeeBp, status",
      payoutId,
      "esse repasse",
    );
    if (payout.status === "paid")
      throw new HttpError(409, "Repasse já pago não pode ser alterado.");
    const input = await body<Record<string, unknown>>(c);
    const deductions = optionalInt(
      input.deductionsCents,
      0,
      0,
      payout.grossCents,
    );
    const calc = payoutCalc(payout.grossCents, payout.adminFeeBp, deductions);
    deps(c).db.run(
      `UPDATE payouts SET deductions_cents = ?, admin_fee_cents = ?,
       net_cents = ?, notes = ? WHERE id = ? AND company_id = ?`,
      deductions,
      calc.adminFeeCents,
      calc.netCents,
      optionalText(input.notes, 1000),
      payoutId,
      session(c).companyId,
    );
    return c.json({ ok: true, ...calc, deductionsCents: deductions });
  });
  app.post("/api/payouts/:id/pay", async (c: Ctx) => {
    const payoutId = param(c, "id");
    ownRow(c, "payouts", "id", payoutId, "esse repasse");
    const input = await body<Record<string, unknown>>(c).catch(
      () => ({}) as Record<string, unknown>,
    );
    const paidAt = optionalText(input.paidAt, 10) || todaySP();
    if (!isDate(paidAt)) throw new HttpError(400, "A data não fecha.");
    deps(c).db.run(
      `UPDATE payouts SET status = 'paid', paid_at = ?
       WHERE id = ? AND company_id = ? AND status = 'pending'`,
      paidAt,
      payoutId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
}
