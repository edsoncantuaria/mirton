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
  requireText,
  session,
  type App,
  type Ctx,
} from "./context.js";
import { dueBreakdown, occupancy } from "./domain.js";
import {
  HttpError,
  addDays,
  checkPhoto,
  diffDays,
  id,
  isCompetence,
  isDate,
  isTime,
  nowIso,
  todaySP,
} from "./util.js";

export function funnelRoutes(app: App): void {
  app.get("/api/funnel", (c: Ctx) => {
    const leads = deps(c).db.all(
      `SELECT l.id, l.property_id AS propertyId, l.name, l.email, l.phone, l.photo,
       l.source, l.stage, l.notes, p.code AS propertyCode, p.title AS propertyTitle
       FROM leads l LEFT JOIN properties p ON p.id = l.property_id
       WHERE l.company_id = ? ORDER BY l.created_at DESC`,
      session(c).companyId,
    );
    const visits = deps(c).db.all(
      `SELECT v.id, v.lead_id AS leadId, v.property_id AS propertyId,
       v.visit_on AS visitOn, v.visit_time AS visitTime, v.status, v.notes,
       l.name AS leadName, p.code AS propertyCode, p.title AS propertyTitle
       FROM visits v JOIN leads l ON l.id = v.lead_id
       JOIN properties p ON p.id = v.property_id
       WHERE v.company_id = ? ORDER BY v.visit_on, v.visit_time`,
      session(c).companyId,
    );
    const proposals = deps(c).db.all(
      `SELECT pr.id, pr.lead_id AS leadId, pr.property_id AS propertyId,
       pr.rent_offer_cents AS rentOfferCents, pr.guarantee, pr.status,
       pr.valid_until AS validUntil, pr.notes, l.name AS leadName,
       p.code AS propertyCode, p.title AS propertyTitle
       FROM proposals pr JOIN leads l ON l.id = pr.lead_id
       JOIN properties p ON p.id = pr.property_id
       WHERE pr.company_id = ? ORDER BY pr.created_at DESC`,
      session(c).companyId,
    );
    return c.json({ leads, visits, proposals });
  });
  app.post("/api/leads", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const propertyId = optionalText(input.propertyId, 80);
    if (propertyId) ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const leadId = id("int");
    deps(c).db.run(
      `INSERT INTO leads (id, company_id, property_id, name, email, phone, photo,
       source, stage, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      leadId,
      session(c).companyId,
      propertyId || null,
      requireText(input.name, "o nome do interessado"),
      optionalText(input.email, 200).toLowerCase(),
      optionalText(input.phone, 30),
      checkPhoto(input.photo),
      optionalText(input.source, 80),
      requireChoice(input.stage ?? "new", "a etapa", [
        "new",
        "visit_scheduled",
        "proposal",
        "approved",
        "lost",
      ]),
      optionalText(input.notes, 1000),
      nowIso(),
    );
    return c.json({ lead: { id: leadId } }, 201);
  });
  app.put("/api/leads/:id", async (c: Ctx) => {
    const leadId = param(c, "id");
    ownRow(c, "leads", "id", leadId, "esse interessado");
    const input = await body<Record<string, unknown>>(c);
    const propertyId = optionalText(input.propertyId, 80);
    if (propertyId) ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const email = optionalText(input.email, 200).toLowerCase();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      throw new HttpError(400, "E-mail não parece válido.");
    deps(c).db.run(
      `UPDATE leads SET property_id = ?, name = ?, email = ?, phone = ?,
       photo = ?, source = ?, stage = ?, notes = ?
       WHERE id = ? AND company_id = ?`,
      propertyId || null,
      requireText(input.name, "o nome do interessado"),
      email,
      optionalText(input.phone, 30),
      checkPhoto(input.photo),
      optionalText(input.source, 80),
      requireChoice(input.stage ?? "new", "a etapa", [
        "new",
        "visit_scheduled",
        "proposal",
        "approved",
        "lost",
      ]),
      optionalText(input.notes, 1000),
      leadId,
      session(c).companyId,
    );
    return c.json({ lead: { id: leadId } });
  });
  app.delete("/api/leads/:id", (c: Ctx) => {
    const leadId = param(c, "id");
    ownRow(c, "leads", "id", leadId, "esse interessado");
    const used = deps(c).db.get<{ n: number }>(
      `SELECT (SELECT COUNT(*) FROM visits WHERE lead_id = ?)
       + (SELECT COUNT(*) FROM proposals WHERE lead_id = ?) AS n`,
      leadId,
      leadId,
    );
    if (used && used.n > 0)
      throw new HttpError(
        409,
        "Interessado com visita ou proposta não pode ser apagado; mantenha o histórico.",
      );
    deps(c).db.run(
      "DELETE FROM leads WHERE id = ? AND company_id = ?",
      leadId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
  app.put("/api/leads/:id/stage", async (c: Ctx) => {
    const leadId = param(c, "id");
    ownRow(c, "leads", "id", leadId, "esse interessado");
    const input = await body<Record<string, unknown>>(c);
    deps(c).db.run(
      "UPDATE leads SET stage = ? WHERE id = ? AND company_id = ?",
      requireChoice(input.stage, "a etapa", [
        "new",
        "visit_scheduled",
        "proposal",
        "approved",
        "lost",
      ]),
      leadId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
  app.post("/api/visits", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const leadId = optionalText(input.leadId, 80);
    const propertyId = optionalText(input.propertyId, 80);
    ownRow(c, "leads", "id", leadId, "esse interessado");
    ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const visitOn = optionalText(input.visitOn, 10);
    if (!isDate(visitOn)) throw new HttpError(400, "A data não fecha.");
    const visitTime = optionalText(input.visitTime, 5);
    if (visitTime && !isTime(visitTime))
      throw new HttpError(400, "O horário da visita é hh:mm.");
    const visitId = id("vst");
    deps(c).db.tx(() => {
      deps(c).db.run(
        `INSERT INTO visits (id, company_id, lead_id, property_id, visit_on,
         visit_time, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        visitId,
        session(c).companyId,
        leadId,
        propertyId,
        visitOn,
        visitTime,
        requireChoice(input.status ?? "scheduled", "o estado", [
          "scheduled",
          "done",
          "cancelled",
          "no_show",
        ]),
        optionalText(input.notes, 500),
        nowIso(),
      );
      deps(c).db.run(
        `UPDATE leads SET stage = 'visit_scheduled'
         WHERE id = ? AND company_id = ? AND stage = 'new'`,
        leadId,
        session(c).companyId,
      );
    });
    return c.json({ visit: { id: visitId } }, 201);
  });
  app.put("/api/visits/:id", async (c: Ctx) => {
    const visitId = param(c, "id");
    ownRow(c, "visits", "id", visitId, "essa visita");
    const input = await body<Record<string, unknown>>(c);
    const leadId = optionalText(input.leadId, 80);
    const propertyId = optionalText(input.propertyId, 80);
    ownRow(c, "leads", "id", leadId, "esse interessado");
    ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const visitOn = optionalText(input.visitOn, 10);
    if (!isDate(visitOn)) throw new HttpError(400, "A data não fecha.");
    const visitTime = optionalText(input.visitTime, 5);
    if (visitTime && !isTime(visitTime))
      throw new HttpError(400, "O horário da visita é hh:mm.");
    deps(c).db.run(
      `UPDATE visits SET lead_id = ?, property_id = ?, visit_on = ?,
       visit_time = ?, status = ?, notes = ?
       WHERE id = ? AND company_id = ?`,
      leadId,
      propertyId,
      visitOn,
      visitTime,
      requireChoice(input.status ?? "scheduled", "o estado", [
        "scheduled",
        "done",
        "cancelled",
        "no_show",
      ]),
      optionalText(input.notes, 500),
      visitId,
      session(c).companyId,
    );
    return c.json({ visit: { id: visitId } });
  });
  app.delete("/api/visits/:id", (c: Ctx) => {
    const visitId = param(c, "id");
    ownRow(c, "visits", "id", visitId, "essa visita");
    deps(c).db.run(
      "DELETE FROM visits WHERE id = ? AND company_id = ?",
      visitId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
  app.put("/api/visits/:id/status", async (c: Ctx) => {
    const visitId = param(c, "id");
    ownRow(c, "visits", "id", visitId, "essa visita");
    const input = await body<Record<string, unknown>>(c);
    deps(c).db.run(
      "UPDATE visits SET status = ? WHERE id = ? AND company_id = ?",
      requireChoice(input.status, "o estado", [
        "scheduled",
        "done",
        "cancelled",
        "no_show",
      ]),
      visitId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
  app.post("/api/proposals", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const leadId = optionalText(input.leadId, 80);
    const propertyId = optionalText(input.propertyId, 80);
    ownRow(c, "leads", "id", leadId, "esse interessado");
    ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const validUntil = optionalText(input.validUntil, 10);
    if (validUntil && !isDate(validUntil))
      throw new HttpError(400, "A validade da proposta não fecha.");
    const proposalId = id("pro");
    deps(c).db.tx(() => {
      deps(c).db.run(
        `INSERT INTO proposals (id, company_id, lead_id, property_id,
         rent_offer_cents, guarantee, status, valid_until, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        proposalId,
        session(c).companyId,
        leadId,
        propertyId,
        requireInt(input.rentOfferCents, "o aluguel proposto", 1, 100_000_000),
        requireChoice(input.guarantee ?? "fiador", "a garantia", [
          "fiador",
          "seguro",
          "caucao",
          "titulo",
          "nenhuma",
        ]),
        requireChoice(input.status ?? "sent", "o estado", [
          "sent",
          "accepted",
          "refused",
        ]),
        validUntil,
        optionalText(input.notes, 1000),
        nowIso(),
      );
      deps(c).db.run(
        `UPDATE leads SET stage = 'proposal' WHERE id = ? AND company_id = ?
         AND stage IN ('new', 'visit_scheduled')`,
        leadId,
        session(c).companyId,
      );
    });
    return c.json({ proposal: { id: proposalId } }, 201);
  });
  app.put("/api/proposals/:id", async (c: Ctx) => {
    const proposalId = param(c, "id");
    ownRow(c, "proposals", "id", proposalId, "essa proposta");
    const input = await body<Record<string, unknown>>(c);
    const leadId = optionalText(input.leadId, 80);
    const propertyId = optionalText(input.propertyId, 80);
    ownRow(c, "leads", "id", leadId, "esse interessado");
    ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const validUntil = optionalText(input.validUntil, 10);
    if (validUntil && !isDate(validUntil))
      throw new HttpError(400, "A validade da proposta não fecha.");
    deps(c).db.run(
      `UPDATE proposals SET lead_id = ?, property_id = ?, rent_offer_cents = ?,
       guarantee = ?, status = ?, valid_until = ?, notes = ?
       WHERE id = ? AND company_id = ?`,
      leadId,
      propertyId,
      requireInt(input.rentOfferCents, "o aluguel proposto", 1, 100_000_000),
      requireChoice(input.guarantee ?? "fiador", "a garantia", [
        "fiador",
        "seguro",
        "caucao",
        "titulo",
        "nenhuma",
      ]),
      requireChoice(input.status ?? "sent", "o estado", [
        "sent",
        "accepted",
        "refused",
      ]),
      validUntil,
      optionalText(input.notes, 1000),
      proposalId,
      session(c).companyId,
    );
    return c.json({ proposal: { id: proposalId } });
  });
  app.delete("/api/proposals/:id", (c: Ctx) => {
    const proposalId = param(c, "id");
    const proposal = ownRow<{ status: string }>(
      c,
      "proposals",
      "status",
      proposalId,
      "essa proposta",
    );
    if (proposal.status === "accepted")
      throw new HttpError(
        409,
        "Proposta aceita faz parte do contrato; mantenha o histórico.",
      );
    deps(c).db.run(
      "DELETE FROM proposals WHERE id = ? AND company_id = ?",
      proposalId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
  app.put("/api/proposals/:id/status", async (c: Ctx) => {
    const proposalId = param(c, "id");
    const proposal = ownRow<{ leadId: string }>(
      c,
      "proposals",
      "lead_id AS leadId",
      proposalId,
      "essa proposta",
    );
    const input = await body<Record<string, unknown>>(c);
    const status = requireChoice(input.status, "o estado", [
      "sent",
      "accepted",
      "refused",
    ]);
    deps(c).db.tx(() => {
      deps(c).db.run(
        "UPDATE proposals SET status = ? WHERE id = ? AND company_id = ?",
        status,
        proposalId,
        session(c).companyId,
      );
      if (status === "accepted")
        deps(c).db.run(
          "UPDATE leads SET stage = 'approved' WHERE id = ? AND company_id = ?",
          proposal.leadId,
          session(c).companyId,
        );
    });
    return c.json({ ok: true });
  });
  app.post("/api/proposals/:id/convert", async (c: Ctx) => {
    const proposal = ownRow<{
      leadId: string;
      propertyId: string;
      rentOfferCents: number;
      guarantee: string;
      status: string;
    }>(
      c,
      "proposals",
      `lead_id AS leadId, property_id AS propertyId,
       rent_offer_cents AS rentOfferCents, guarantee, status`,
      param(c, "id"),
      "essa proposta",
    );
    if (proposal.status !== "accepted")
      throw new HttpError(409, "Só proposta aceita vira contrato.");
    const property = ownRow<{ ownerId: string | null }>(
      c,
      "properties",
      "owner_id AS ownerId",
      proposal.propertyId,
      "esse imóvel",
    );
    if (!property.ownerId)
      throw new HttpError(
        409,
        "Informe o proprietário no imóvel antes do contrato.",
      );
    const lead = ownRow<{
      name: string;
      email: string;
      phone: string;
      photo: string;
    }>(
      c,
      "leads",
      "name, email, phone, photo",
      proposal.leadId,
      "esse interessado",
    );
    const input = await body<Record<string, unknown>>(c);
    const startDate = optionalText(input.startDate, 10) || todaySP();
    const endDate = optionalText(input.endDate, 10) || addDays(startDate, 1095);
    if (!isDate(startDate) || !isDate(endDate) || endDate <= startDate)
      throw new HttpError(400, "As datas do contrato não fecham.");
    const tenantId = id("per");
    const contractId = id("ctr");
    deps(c).db.tx(() => {
      deps(c).db.run(
        `INSERT INTO people (id, company_id, kind, name, email, phone, photo, created_at)
         VALUES (?, ?, 'tenant', ?, ?, ?, ?, ?)`,
        tenantId,
        session(c).companyId,
        lead.name,
        lead.email,
        lead.phone,
        lead.photo,
        nowIso(),
      );
      deps(c).db.run(
        `INSERT INTO contracts (id, company_id, property_id, owner_id, tenant_id,
         start_date, end_date, rent_cents, due_day, index_kind, readjust_month,
         admin_fee_bp, guarantee, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'igpm', ?, ?, ?, 'active', ?)`,
        contractId,
        session(c).companyId,
        proposal.propertyId,
        property.ownerId,
        tenantId,
        startDate,
        endDate,
        proposal.rentOfferCents,
        optionalInt(input.dueDay, 10, 1, 31),
        Number(startDate.slice(5, 7)),
        companyRules(c).adminFeeBp,
        proposal.guarantee,
        nowIso(),
      );
      deps(c).db.run(
        "UPDATE properties SET status = 'rented', vacant_since = '' WHERE id = ? AND company_id = ?",
        proposal.propertyId,
        session(c).companyId,
      );
    });
    return c.json({ contractId, tenantId }, 201);
  });

  app.get("/api/report", (c: Ctx) => {
    const competence = c.req.query("competence") ?? todaySP().slice(0, 7);
    const asOf = c.req.query("asOf") ?? todaySP();
    if (!isCompetence(competence) || !isDate(asOf))
      throw new HttpError(400, "Competência ou data não fecha.");
    const companyId = session(c).companyId;
    const one = <T>(sql: string, ...p: (string | number)[]) =>
      deps(c).db.get<T>(sql, ...p) as T;
    const props = one<{ total: number; rented: number; available: number }>(
      `SELECT COUNT(*) AS total,
       SUM(status = 'rented') AS rented, SUM(status = 'available') AS available
       FROM properties WHERE company_id = ? AND status != 'inactive'`,
      companyId,
    );
    const vacant = deps(c).db.all<{ vacantSince: string }>(
      `SELECT vacant_since AS vacantSince FROM properties
       WHERE company_id = ? AND status = 'available' AND vacant_since != ''`,
      companyId,
    );
    const vacancyDays = vacant.map((v) =>
      Math.max(0, diffDays(v.vacantSince, asOf)),
    );
    const rent = one<{ expected: number; received: number }>(
      `SELECT COALESCE(SUM(amount_cents), 0) AS expected,
       COALESCE(SUM(paid_cents), 0) AS received FROM rent_charges
       WHERE company_id = ? AND competence = ? AND status != 'cancelled'`,
      companyId,
      competence,
    );
    const openRows = deps(c).db.all<{
      amountCents: number;
      paidCents: number;
      dueDate: string;
    }>(
      `SELECT amount_cents AS amountCents, paid_cents AS paidCents,
       due_date AS dueDate FROM rent_charges
       WHERE company_id = ? AND status = 'open'`,
      companyId,
    );
    const rules = companyRules(c);
    let overdueCents = 0;
    let overdueCount = 0;
    for (const row of openRows) {
      const due = dueBreakdown(row.amountCents, row.dueDate, asOf, rules);
      if (due.daysLate > 0 && row.paidCents < due.totalCents) {
        overdueCount++;
        overdueCents += due.totalCents - row.paidCents;
      }
    }
    const payouts = one<{
      pendingCents: number;
      paidCents: number;
      adminFeeCents: number;
    }>(
      `SELECT COALESCE(SUM(CASE WHEN status = 'pending' THEN net_cents END), 0) AS pendingCents,
       COALESCE(SUM(CASE WHEN status = 'paid' THEN net_cents END), 0) AS paidCents,
       COALESCE(SUM(admin_fee_cents), 0) AS adminFeeCents
       FROM payouts WHERE company_id = ? AND competence = ?`,
      companyId,
      competence,
    );
    const funnel = deps(c).db.all<{ stage: string; n: number }>(
      "SELECT stage, COUNT(*) AS n FROM leads WHERE company_id = ? GROUP BY stage",
      companyId,
    );
    const tickets = one<{ open: number; costCents: number }>(
      `SELECT SUM(status IN ('open', 'in_progress')) AS open,
       COALESCE(SUM(cost_cents), 0) AS costCents FROM tickets WHERE company_id = ?`,
      companyId,
    );
    const expiring = deps(c).db.all(
      `SELECT ct.id, ct.end_date AS endDate, p.code AS propertyCode,
       p.title AS propertyTitle, t.name AS tenantName
       FROM contracts ct JOIN properties p ON p.id = ct.property_id
       JOIN people t ON t.id = ct.tenant_id
       WHERE ct.company_id = ? AND ct.status = 'active'
       AND ct.end_date BETWEEN ? AND ? ORDER BY ct.end_date`,
      companyId,
      asOf,
      addDays(asOf, 90),
    );
    const upcomingVisits = deps(c).db.all(
      `SELECT v.id, v.visit_on AS visitOn, v.visit_time AS visitTime,
       l.name AS leadName, p.code AS propertyCode, p.title AS propertyTitle
       FROM visits v JOIN leads l ON l.id = v.lead_id
       JOIN properties p ON p.id = v.property_id
       WHERE v.company_id = ? AND v.status = 'scheduled' AND v.visit_on >= ?
       ORDER BY v.visit_on, v.visit_time LIMIT 8`,
      companyId,
      asOf,
    );
    return c.json({
      competence,
      asOf,
      properties: {
        total: props.total ?? 0,
        rented: props.rented ?? 0,
        available: props.available ?? 0,
        occupancyPct: occupancy(props.rented ?? 0, props.total ?? 0),
        avgVacancyDays: vacancyDays.length
          ? Math.round(
              vacancyDays.reduce((a, b) => a + b, 0) / vacancyDays.length,
            )
          : 0,
      },
      rent: {
        expectedCents: rent.expected,
        receivedCents: rent.received,
        overdueCents,
        overdueCount,
      },
      payouts,
      funnel,
      tickets: { open: tickets.open ?? 0, costCents: tickets.costCents },
      expiring,
      upcomingVisits,
    });
  });
}
