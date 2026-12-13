import {
  body,
  deps,
  optionalInt,
  optionalText,
  param,
  requireInt,
  requireText,
  session,
  type App,
  type Ctx,
} from "./context.js";
import { PLANS, planById } from "./domain.js";
import { createCharge } from "./payments.js";
import { HttpError, checkPhoto } from "./util.js";

export function accountRoutes(app: App): void {
  app.get("/api/plans", (c: Ctx) => {
    const usage = deps(c).db.get<{ properties: number; contracts: number }>(
      `SELECT (SELECT COUNT(*) FROM properties WHERE company_id = ? AND status != 'inactive') AS properties,
       (SELECT COUNT(*) FROM contracts WHERE company_id = ? AND status = 'active') AS contracts`,
      session(c).companyId,
      session(c).companyId,
    );
    return c.json({
      plans: PLANS,
      current: session(c).plan,
      usage: usage ?? { properties: 0, contracts: 0 },
    });
  });
  app.post("/api/plans/:id/checkout", async (c: Ctx) => {
    const plan = planById(param(c, "id"));
    if (plan.id === session(c).plan)
      throw new HttpError(409, "Eu já estou nesse plano.");
    const input = await body<Record<string, unknown>>(c);
    const charge = await createCharge(
      deps(c).db,
      {
        companyId: session(c).companyId,
        companyName: session(c).companyName,
        purpose: "plan",
        refId: plan.id,
        title: `Alvra ${plan.name} — minha imobiliária`,
        provider: optionalText(input.provider, 30),
        amountCents: requireInt(
          input.amountCents ?? plan.priceCents,
          "o valor",
          100,
          plan.priceCents,
        ),
        installments: requireInt(input.installments ?? 1, "as parcelas", 1, 12),
        maxCents: plan.priceCents,
      },
      deps(c).paymentEnv,
      deps(c).fetchFn,
    );
    return c.json({ charge }, 201);
  });
  app.put("/api/company", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    deps(c).db.run(
      `UPDATE companies SET name = ?, document = ?, phone = ?, address = ?,
       logo = ?, admin_fee_bp = ?, fine_bp = ?, interest_bp = ?
       WHERE id = ?`,
      requireText(input.name, "o nome da minha imobiliária"),
      optionalText(input.document, 30),
      optionalText(input.phone, 30),
      optionalText(input.address),
      checkPhoto(input.logo),
      optionalInt(input.adminFeeBp, 1000, 0, 5000),
      optionalInt(input.fineBp, 200, 0, 2000),
      optionalInt(input.interestBp, 100, 0, 2000),
      session(c).companyId,
    );
    const company = deps(c).db.get(
      `SELECT id, name, slug, logo, document, phone, address, plan,
       admin_fee_bp AS adminFeeBp, fine_bp AS fineBp, interest_bp AS interestBp
       FROM companies WHERE id = ?`,
      session(c).companyId,
    );
    return c.json({ company });
  });
  app.get("/api/charges", (c: Ctx) => {
    const charges = deps(c).db.all(
      `SELECT id, purpose, ref_id AS refId, provider, status,
       amount_cents AS amountCents, installments, checkout_url AS checkoutUrl,
       pix_code AS pixCode, created_at AS createdAt, paid_at AS paidAt
       FROM charges WHERE company_id = ? ORDER BY created_at DESC LIMIT 50`,
      session(c).companyId,
    );
    return c.json({ charges });
  });
}
