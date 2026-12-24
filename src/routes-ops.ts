import {
  body,
  deps,
  optionalInt,
  optionalText,
  ownRow,
  param,
  requireChoice,
  requireText,
  session,
  type App,
  type Ctx,
} from "./context.js";
import { HttpError, checkPhoto, id, isDate, nowIso, todaySP } from "./util.js";

export const INSPECTION_STATUS = ["scheduled", "draft", "done", "cancelled"];

export function opsRoutes(app: App): void {
  app.get("/api/inspections", (c: Ctx) => {
    const inspections = deps(c).db.all<Record<string, unknown>>(
      `SELECT i.id, i.property_id AS propertyId, i.contract_id AS contractId,
       i.kind, i.held_on AS heldOn, i.inspector, i.status, i.photo, i.notes,
       p.code AS propertyCode, p.title AS propertyTitle
       FROM inspections i JOIN properties p ON p.id = i.property_id
       WHERE i.company_id = ? ORDER BY i.held_on DESC`,
      session(c).companyId,
    );
    const items = deps(c).db.all(
      `SELECT id, inspection_id AS inspectionId, room, item, condition, photo, notes
       FROM inspection_items WHERE company_id = ? ORDER BY room, item`,
      session(c).companyId,
    ) as { inspectionId: string }[];
    return c.json({
      inspections: inspections.map((row) => ({
        ...row,
        items: items.filter((item) => item.inspectionId === row.id),
      })),
    });
  });
  app.post("/api/inspections", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const propertyId = optionalText(input.propertyId, 80);
    ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const contractId = optionalText(input.contractId, 80);
    if (contractId) ownRow(c, "contracts", "id", contractId, "esse contrato");
    const heldOn = optionalText(input.heldOn, 10) || todaySP();
    if (!isDate(heldOn)) throw new HttpError(400, "A data não fecha.");
    const inspectionId = id("vis");
    deps(c).db.run(
      `INSERT INTO inspections (id, company_id, property_id, contract_id, kind,
       held_on, inspector, status, photo, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      inspectionId,
      session(c).companyId,
      propertyId,
      contractId || null,
      requireChoice(input.kind ?? "entry", "o tipo de vistoria", [
        "entry",
        "exit",
        "periodic",
      ]),
      heldOn,
      optionalText(input.inspector, 120),
      requireChoice(input.status ?? "draft", "o estado", INSPECTION_STATUS),
      checkPhoto(input.photo),
      optionalText(input.notes, 1000),
      nowIso(),
    );
    return c.json({ inspection: { id: inspectionId } }, 201);
  });
  app.put("/api/inspections/:id", async (c: Ctx) => {
    const inspectionId = param(c, "id");
    ownRow(c, "inspections", "id", inspectionId, "essa vistoria");
    const input = await body<Record<string, unknown>>(c);
    const propertyId = optionalText(input.propertyId, 80);
    ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const contractId = optionalText(input.contractId, 80);
    if (contractId) ownRow(c, "contracts", "id", contractId, "esse contrato");
    const heldOn = optionalText(input.heldOn, 10) || todaySP();
    if (!isDate(heldOn)) throw new HttpError(400, "A data não fecha.");
    deps(c).db.run(
      `UPDATE inspections SET property_id = ?, contract_id = ?, kind = ?,
       held_on = ?, inspector = ?, status = ?, photo = ?, notes = ?
       WHERE id = ? AND company_id = ?`,
      propertyId,
      contractId || null,
      requireChoice(input.kind ?? "entry", "o tipo de vistoria", [
        "entry",
        "exit",
        "periodic",
      ]),
      heldOn,
      optionalText(input.inspector, 120),
      requireChoice(input.status ?? "draft", "o estado", INSPECTION_STATUS),
      checkPhoto(input.photo),
      optionalText(input.notes, 1000),
      inspectionId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
  app.post("/api/inspections/:id/items", async (c: Ctx) => {
    const inspectionId = param(c, "id");
    ownRow(c, "inspections", "id", inspectionId, "essa vistoria");
    const input = await body<Record<string, unknown>>(c);
    const itemId = id("itm");
    deps(c).db.run(
      `INSERT INTO inspection_items (id, company_id, inspection_id, room, item,
       condition, photo, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      itemId,
      session(c).companyId,
      inspectionId,
      requireText(input.room, "o cômodo", 80),
      requireText(input.item, "o item", 120),
      requireChoice(input.condition ?? "ok", "o estado do item", [
        "ok",
        "worn",
        "damaged",
      ]),
      checkPhoto(input.photo),
      optionalText(input.notes, 500),
      nowIso(),
    );
    return c.json({ item: { id: itemId } }, 201);
  });
  app.delete("/api/inspection-items/:id", (c: Ctx) => {
    const itemId = param(c, "id");
    ownRow(c, "inspection_items", "id", itemId, "esse item");
    deps(c).db.run(
      "DELETE FROM inspection_items WHERE id = ? AND company_id = ?",
      itemId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });

  app.get("/api/tickets", (c: Ctx) => {
    const tickets = deps(c).db.all(
      `SELECT t.id, t.property_id AS propertyId, t.title, t.category, t.priority,
       t.status, t.responsible, t.cost_cents AS costCents, t.photo, t.description,
       t.opened_on AS openedOn, t.done_on AS doneOn,
       p.code AS propertyCode, p.title AS propertyTitle
       FROM tickets t JOIN properties p ON p.id = t.property_id
       WHERE t.company_id = ? ORDER BY t.status, t.opened_on DESC`,
      session(c).companyId,
    );
    return c.json({ tickets });
  });
  const ticketInput = (c: Ctx, input: Record<string, unknown>) => {
    const propertyId = optionalText(input.propertyId, 80);
    ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const openedOn = optionalText(input.openedOn, 10) || todaySP();
    if (!isDate(openedOn)) throw new HttpError(400, "A data não fecha.");
    const status = requireChoice(input.status ?? "open", "o estado", [
      "open",
      "in_progress",
      "done",
      "cancelled",
    ]);
    return {
      propertyId,
      title: requireText(input.title, "o título do chamado"),
      category: optionalText(input.category, 60) || "geral",
      priority: requireChoice(input.priority ?? "normal", "a prioridade", [
        "low",
        "normal",
        "high",
        "urgent",
      ]),
      status,
      responsible: requireChoice(
        input.responsible ?? "agency",
        "o responsável",
        ["owner", "tenant", "agency"],
      ),
      costCents: optionalInt(input.costCents, 0, 0, 100_000_000),
      photo: checkPhoto(input.photo),
      description: optionalText(input.description, 2000),
      openedOn,
      doneOn:
        status === "done" ? optionalText(input.doneOn, 10) || todaySP() : "",
    };
  };
  app.post("/api/tickets", async (c: Ctx) => {
    const input = ticketInput(c, await body(c));
    const ticketId = id("cha");
    deps(c).db.run(
      `INSERT INTO tickets (id, company_id, property_id, title, category, priority,
       status, responsible, cost_cents, photo, description, opened_on, done_on,
       created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ticketId,
      session(c).companyId,
      input.propertyId,
      input.title,
      input.category,
      input.priority,
      input.status,
      input.responsible,
      input.costCents,
      input.photo,
      input.description,
      input.openedOn,
      input.doneOn,
      nowIso(),
    );
    return c.json({ ticket: { id: ticketId } }, 201);
  });
  app.put("/api/tickets/:id", async (c: Ctx) => {
    const ticketId = param(c, "id");
    ownRow(c, "tickets", "id", ticketId, "esse chamado");
    const input = ticketInput(c, await body(c));
    deps(c).db.run(
      `UPDATE tickets SET property_id = ?, title = ?, category = ?, priority = ?,
       status = ?, responsible = ?, cost_cents = ?, photo = ?, description = ?,
       opened_on = ?, done_on = ? WHERE id = ? AND company_id = ?`,
      input.propertyId,
      input.title,
      input.category,
      input.priority,
      input.status,
      input.responsible,
      input.costCents,
      input.photo,
      input.description,
      input.openedOn,
      input.doneOn,
      ticketId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
  app.delete("/api/tickets/:id", (c: Ctx) => {
    const ticketId = param(c, "id");
    ownRow(c, "tickets", "id", ticketId, "esse chamado");
    deps(c).db.run(
      "DELETE FROM tickets WHERE id = ? AND company_id = ?",
      ticketId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
}
