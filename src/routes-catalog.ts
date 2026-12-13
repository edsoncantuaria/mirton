import {
  body,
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
import { planById } from "./domain.js";
import { HttpError, checkPhoto, id, nowIso, todaySP } from "./util.js";

export const PERSON_COLS = `id, kind, name, document, email, phone, photo,
  pix_key AS pixKey, notes, created_at AS createdAt`;
export const PROPERTY_COLS = `p.id, p.code, p.title, p.kind, p.address,
  p.neighborhood, p.city, p.state, p.zip, p.bedrooms, p.bathrooms, p.parking,
  p.area_m2 AS areaM2, p.rent_cents AS rentCents,
  p.condo_fee_cents AS condoFeeCents, p.iptu_cents AS iptuCents, p.status,
  p.owner_id AS ownerId, p.photo, p.features, p.description,
  p.vacant_since AS vacantSince, p.created_at AS createdAt,
  o.name AS ownerName`;
const PROPERTY_KINDS = [
  "apartamento",
  "casa",
  "comercial",
  "sala",
  "galpao",
  "terreno",
];
const PROPERTY_STATUS = ["available", "rented", "maintenance", "inactive"];

function propertyInput(c: Ctx, input: Record<string, unknown>) {
  const ownerId = optionalText(input.ownerId, 80);
  if (ownerId) ownRow(c, "people", "id", ownerId, "esse proprietário");
  const status = requireChoice(
    input.status ?? "available",
    "o estado",
    PROPERTY_STATUS,
  );
  return {
    code: requireText(input.code, "o código do imóvel", 40),
    title: requireText(input.title, "o título do imóvel"),
    kind: requireChoice(input.kind ?? "apartamento", "o tipo", PROPERTY_KINDS),
    address: optionalText(input.address),
    neighborhood: optionalText(input.neighborhood, 120),
    city: optionalText(input.city, 120),
    state: optionalText(input.state, 2).toUpperCase(),
    zip: optionalText(input.zip, 12),
    bedrooms: optionalInt(input.bedrooms, 0, 0, 30),
    bathrooms: optionalInt(input.bathrooms, 0, 0, 30),
    parking: optionalInt(input.parking, 0, 0, 30),
    areaM2: optionalInt(input.areaM2, 0, 0, 100000),
    rentCents: requireInt(
      input.rentCents ?? 0,
      "o aluguel anunciado",
      0,
      100_000_000,
    ),
    condoFeeCents: optionalInt(input.condoFeeCents, 0, 0, 100_000_000),
    iptuCents: optionalInt(input.iptuCents, 0, 0, 100_000_000),
    status,
    ownerId: ownerId || null,
    photo: checkPhoto(input.photo),
    features: optionalText(input.features, 1000),
    description: optionalText(input.description, 2000),
    vacantSince:
      status === "available"
        ? optionalText(input.vacantSince, 10) || todaySP()
        : "",
  };
}

export function catalogRoutes(app: App): void {
  app.get("/api/people", (c: Ctx) => {
    const kind = c.req.query("kind") ?? "";
    const rows = deps(c).db.all(
      `SELECT ${PERSON_COLS} FROM people WHERE company_id = ?
       ${kind ? "AND kind = ?" : ""} ORDER BY kind, name`,
      ...(kind ? [session(c).companyId, kind] : [session(c).companyId]),
    );
    return c.json({ people: rows });
  });
  app.post("/api/people", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const personId = id("per");
    deps(c).db.run(
      `INSERT INTO people (id, company_id, kind, name, document, email, phone,
       photo, pix_key, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      personId,
      session(c).companyId,
      requireChoice(input.kind, "o papel", ["owner", "tenant", "prospect"]),
      requireText(input.name, "o nome"),
      optionalText(input.document, 30),
      optionalText(input.email, 200).toLowerCase(),
      optionalText(input.phone, 30),
      checkPhoto(input.photo),
      optionalText(input.pixKey, 120),
      optionalText(input.notes, 1000),
      nowIso(),
    );
    return c.json(
      {
        person: ownRow(c, "people", PERSON_COLS, personId, "essa pessoa"),
      },
      201,
    );
  });
  app.put("/api/people/:id", async (c: Ctx) => {
    const personId = param(c, "id");
    ownRow(c, "people", "id", personId, "essa pessoa");
    const input = await body<Record<string, unknown>>(c);
    deps(c).db.run(
      `UPDATE people SET kind = ?, name = ?, document = ?, email = ?, phone = ?,
       photo = ?, pix_key = ?, notes = ? WHERE id = ? AND company_id = ?`,
      requireChoice(input.kind, "o papel", ["owner", "tenant", "prospect"]),
      requireText(input.name, "o nome"),
      optionalText(input.document, 30),
      optionalText(input.email, 200).toLowerCase(),
      optionalText(input.phone, 30),
      checkPhoto(input.photo),
      optionalText(input.pixKey, 120),
      optionalText(input.notes, 1000),
      personId,
      session(c).companyId,
    );
    return c.json({
      person: ownRow(c, "people", PERSON_COLS, personId, "essa pessoa"),
    });
  });
  app.delete("/api/people/:id", (c: Ctx) => {
    const personId = param(c, "id");
    ownRow(c, "people", "id", personId, "essa pessoa");
    const used = deps(c).db.get<{ n: number }>(
      `SELECT (SELECT COUNT(*) FROM contracts WHERE owner_id = ? OR tenant_id = ?)
       + (SELECT COUNT(*) FROM properties WHERE owner_id = ?) AS n`,
      personId,
      personId,
      personId,
    );
    if (used && used.n > 0)
      throw new HttpError(
        409,
        "Quem está em contrato ou imóvel não pode ser apagado; corrija o cadastro.",
      );
    deps(c).db.run(
      "DELETE FROM people WHERE id = ? AND company_id = ?",
      personId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });

  app.get("/api/properties", (c: Ctx) => {
    const status = c.req.query("status") ?? "";
    const rows = deps(c).db.all(
      `SELECT ${PROPERTY_COLS} FROM properties p
       LEFT JOIN people o ON o.id = p.owner_id
       WHERE p.company_id = ? ${status ? "AND p.status = ?" : ""}
       ORDER BY p.code`,
      ...(status ? [session(c).companyId, status] : [session(c).companyId]),
    );
    return c.json({ properties: rows });
  });
  app.post("/api/properties", async (c: Ctx) => {
    const plan = planById(session(c).plan);
    const count = deps(c).db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM properties WHERE company_id = ? AND status != 'inactive'",
      session(c).companyId,
    );
    if (count && count.n >= plan.maxProperties)
      throw new HttpError(
        403,
        `O plano ${plan.name} guarda até ${plan.maxProperties} imóveis. Suba de plano para cadastrar mais.`,
      );
    const input = propertyInput(c, await body(c));
    if (
      deps(c).db.get(
        "SELECT id FROM properties WHERE company_id = ? AND code = ?",
        session(c).companyId,
        input.code,
      )
    )
      throw new HttpError(409, "Esse código já está em uso em outro imóvel.");
    const propertyId = id("imo");
    deps(c).db.run(
      `INSERT INTO properties (id, company_id, code, title, kind, address,
       neighborhood, city, state, zip, bedrooms, bathrooms, parking, area_m2,
       rent_cents, condo_fee_cents, iptu_cents, status, owner_id, photo,
       features, description, vacant_since, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      propertyId,
      session(c).companyId,
      input.code,
      input.title,
      input.kind,
      input.address,
      input.neighborhood,
      input.city,
      input.state,
      input.zip,
      input.bedrooms,
      input.bathrooms,
      input.parking,
      input.areaM2,
      input.rentCents,
      input.condoFeeCents,
      input.iptuCents,
      input.status,
      input.ownerId,
      input.photo,
      input.features,
      input.description,
      input.vacantSince,
      nowIso(),
    );
    return c.json({ property: getProperty(c, propertyId) }, 201);
  });
  app.put("/api/properties/:id", async (c: Ctx) => {
    const propertyId = param(c, "id");
    ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const input = propertyInput(c, await body(c));
    const clash = deps(c).db.get<{ id: string }>(
      "SELECT id FROM properties WHERE company_id = ? AND code = ? AND id != ?",
      session(c).companyId,
      input.code,
      propertyId,
    );
    if (clash)
      throw new HttpError(409, "Esse código já está em uso em outro imóvel.");
    deps(c).db.run(
      `UPDATE properties SET code = ?, title = ?, kind = ?, address = ?,
       neighborhood = ?, city = ?, state = ?, zip = ?, bedrooms = ?,
       bathrooms = ?, parking = ?, area_m2 = ?, rent_cents = ?,
       condo_fee_cents = ?, iptu_cents = ?, status = ?, owner_id = ?,
       photo = ?, features = ?, description = ?, vacant_since = ?
       WHERE id = ? AND company_id = ?`,
      input.code,
      input.title,
      input.kind,
      input.address,
      input.neighborhood,
      input.city,
      input.state,
      input.zip,
      input.bedrooms,
      input.bathrooms,
      input.parking,
      input.areaM2,
      input.rentCents,
      input.condoFeeCents,
      input.iptuCents,
      input.status,
      input.ownerId,
      input.photo,
      input.features,
      input.description,
      input.vacantSince,
      propertyId,
      session(c).companyId,
    );
    return c.json({ property: getProperty(c, propertyId) });
  });
  app.delete("/api/properties/:id", (c: Ctx) => {
    const propertyId = param(c, "id");
    ownRow(c, "properties", "id", propertyId, "esse imóvel");
    const used = deps(c).db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM contracts WHERE property_id = ?",
      propertyId,
    );
    if (used && used.n > 0)
      throw new HttpError(
        409,
        "Imóvel com contrato não pode ser apagado; marque como inativo.",
      );
    deps(c).db.run(
      "DELETE FROM properties WHERE id = ? AND company_id = ?",
      propertyId,
      session(c).companyId,
    );
    return c.json({ ok: true });
  });
}

export function getProperty(c: Ctx, propertyId: string) {
  const row = deps(c).db.get(
    `SELECT ${PROPERTY_COLS} FROM properties p
     LEFT JOIN people o ON o.id = p.owner_id
     WHERE p.id = ? AND p.company_id = ?`,
    propertyId,
    session(c).companyId,
  );
  if (!row) throw new HttpError(404, "Imóvel não encontrado.");
  return row;
}
