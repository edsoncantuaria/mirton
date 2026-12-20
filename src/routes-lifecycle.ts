import {
  body,
  deps,
  optionalText,
  ownRow,
  param,
  requireChoice,
  requireInt,
  session,
  type App,
  type Ctx,
} from "./context.js";
import { planById, readjustedRent } from "./domain.js";
import {
  getContract,
  recordReadjustment,
  syncPropertyStatus,
} from "./routes-contracts.js";
import { INSPECTION_STATUS } from "./routes-ops.js";
import { HttpError, isDate, todaySP } from "./util.js";

/** Renovar, encerrar e cancelar contrato; estados de vistoria e chamado. */
export function lifecycleRoutes(app: App): void {
  app.post("/api/contracts/:id/renew", async (c: Ctx) => {
    const contract = getContract(c, param(c, "id"));
    const input = await body<Record<string, unknown>>(c);
    const current = ownRow<{ endDate: string }>(
      c,
      "contracts",
      "end_date AS endDate",
      contract.id,
      "esse contrato",
    );
    const endDate = optionalText(input.endDate, 10);
    if (!isDate(endDate) || endDate <= current.endDate)
      throw new HttpError(400, "O novo fim precisa ser depois do fim atual.");
    const percentBp = requireInt(
      input.percentBp ?? 0,
      "o percentual",
      -5000,
      10000,
    );
    const indexKind = requireChoice(
      input.indexKind ?? contract.indexKind,
      "o índice",
      ["igpm", "ipca", "fixed", "none"],
    );
    if (contract.status !== "active") {
      const plan = planById(session(c).plan);
      const count = deps(c).db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM contracts WHERE company_id = ? AND status = 'active'",
        session(c).companyId,
      );
      if (count && count.n >= plan.maxContracts)
        throw new HttpError(
          403,
          `O plano ${plan.name} guarda até ${plan.maxContracts} contratos ativos. Suba de plano para renovar.`,
        );
    }
    deps(c).db.tx(() => {
      if (percentBp !== 0)
        recordReadjustment(
          c,
          contract,
          indexKind,
          percentBp,
          readjustedRent(contract.rentCents, percentBp),
          todaySP(),
        );
      deps(c).db.run(
        "UPDATE contracts SET end_date = ?, status = 'active' WHERE id = ? AND company_id = ?",
        endDate,
        contract.id,
        session(c).companyId,
      );
      syncPropertyStatus(c, contract.propertyId);
    });
    const renewed = getContract(c, contract.id);
    return c.json({ contract: { ...renewed, endDate } });
  });

  app.post("/api/contracts/:id/close", async (c: Ctx) => {
    const contract = getContract(c, param(c, "id"));
    const input = await body<Record<string, unknown>>(c);
    const status = requireChoice(input.status, "o estado", [
      "ended",
      "cancelled",
    ]);
    if (contract.status !== "active")
      throw new HttpError(409, "Só contrato vigente pode ser encerrado.");
    let cancelledCharges = 0;
    deps(c).db.tx(() => {
      deps(c).db.run(
        "UPDATE contracts SET status = ? WHERE id = ? AND company_id = ?",
        status,
        contract.id,
        session(c).companyId,
      );
      if (status === "cancelled") {
        const open = deps(c).db.all<{ id: string }>(
          `SELECT id FROM rent_charges WHERE contract_id = ? AND company_id = ?
           AND status = 'open' AND paid_cents = 0 AND due_date >= ?`,
          contract.id,
          session(c).companyId,
          todaySP(),
        );
        cancelledCharges = open.length;
        for (const row of open)
          deps(c).db.run(
            "UPDATE rent_charges SET status = 'cancelled' WHERE id = ? AND company_id = ?",
            row.id,
            session(c).companyId,
          );
      }
      syncPropertyStatus(c, contract.propertyId);
    });
    return c.json({ ok: true, status, cancelledCharges });
  });

  app.post("/api/inspections/:id/status", async (c: Ctx) => {
    const inspectionId = param(c, "id");
    ownRow(c, "inspections", "id", inspectionId, "essa vistoria");
    const input = await body<Record<string, unknown>>(c);
    const status = requireChoice(input.status, "o estado", INSPECTION_STATUS);
    const heldOn = optionalText(input.heldOn, 10);
    if (heldOn && !isDate(heldOn))
      throw new HttpError(400, "A data não fecha.");
    if (status === "done") {
      const items = deps(c).db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM inspection_items WHERE inspection_id = ? AND company_id = ?",
        inspectionId,
        session(c).companyId,
      );
      if (!items || items.n === 0)
        throw new HttpError(
          409,
          "Registre ao menos um item antes de concluir a vistoria.",
        );
    }
    deps(c).db.run(
      `UPDATE inspections SET status = ?, held_on = CASE WHEN ? != '' THEN ? ELSE held_on END
       WHERE id = ? AND company_id = ?`,
      status,
      heldOn,
      heldOn,
      inspectionId,
      session(c).companyId,
    );
    return c.json({ ok: true, status });
  });

  app.post("/api/tickets/:id/status", async (c: Ctx) => {
    const ticketId = param(c, "id");
    ownRow(c, "tickets", "id", ticketId, "esse chamado");
    const input = await body<Record<string, unknown>>(c);
    const status = requireChoice(input.status, "o estado", [
      "open",
      "in_progress",
      "done",
      "cancelled",
    ]);
    deps(c).db.run(
      "UPDATE tickets SET status = ?, done_on = ? WHERE id = ? AND company_id = ?",
      status,
      status === "done" ? todaySP() : "",
      ticketId,
      session(c).companyId,
    );
    return c.json({ ok: true, status });
  });
}
