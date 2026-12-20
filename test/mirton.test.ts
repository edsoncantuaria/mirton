import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import {
  dueBreakdown,
  occupancy,
  payoutCalc,
  readjustedRent,
  splitInstallments,
} from "../src/domain.js";
import type { Mailer } from "../src/mail.js";
import { pixCode, type FetchFn, type PaymentEnv } from "../src/payments.js";
import { signHmacHex } from "../src/util.js";

const noMail: Mailer = {
  configured: false,
  async send() {
    throw new Error("sem smtp");
  },
};
const sentMail: { to: string; text: string }[] = [];
const mailer: Mailer = {
  configured: true,
  async send(to, _subject, text) {
    sentMail.push({ to, text });
  },
};
const env: PaymentEnv = {
  pixKey: "imobiliaria@exemplo.com.br",
  pixCity: "SAO PAULO",
  stripeKey: "",
  mercadoPagoToken: "",
  appUrl: "http://localhost:4173",
};
const fetchFail: FetchFn = async () => {
  throw new Error("sem rede nos testes");
};

function makeApp(overrides: Partial<Parameters<typeof createApp>[0]> = {}) {
  return createApp({
    db: new Db(":memory:"),
    mailer,
    paymentEnv: env,
    fetchFn: fetchFail,
    ...overrides,
  });
}
async function register(
  app: ReturnType<typeof makeApp>,
  email = "eu@imobiliaria.com",
) {
  const res = await app.request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Edson",
      companyName: "Imobiliária Exemplo",
      email,
      password: "senha-forte-1",
    }),
  });
  expect(res.status).toBe(201);
  const cookie = res.headers.get("set-cookie") ?? "";
  return { cookie: cookie.split(";")[0] };
}
async function call(
  app: ReturnType<typeof makeApp>,
  cookie: string,
  path: string,
  method = "GET",
  payload?: unknown,
) {
  const res = await app.request(path, {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, never>;
  return { status: res.status, data };
}
const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";

async function seedContract(app: ReturnType<typeof makeApp>, cookie: string) {
  const owner = await call(app, cookie, "/api/people", "POST", {
    kind: "owner",
    name: "Helena Prado",
    document: "123.456.789-00",
    pixKey: "helena@exemplo.com",
    photo: PHOTO,
  });
  const tenant = await call(app, cookie, "/api/people", "POST", {
    kind: "tenant",
    name: "Marina Costa",
    photo: PHOTO,
  });
  const property = await call(app, cookie, "/api/properties", "POST", {
    code: "AP-101",
    title: "Apartamento 2 quartos",
    kind: "apartamento",
    neighborhood: "Vila Mariana",
    city: "São Paulo",
    state: "SP",
    bedrooms: 2,
    bathrooms: 1,
    parking: 1,
    areaM2: 68,
    rentCents: 320000,
    condoFeeCents: 45000,
    iptuCents: 12000,
    ownerId: (owner.data as { person: { id: string } }).person.id,
    photo: PHOTO,
    features: "portaria, varanda",
  });
  expect(property.status).toBe(201);
  const contract = await call(app, cookie, "/api/contracts", "POST", {
    propertyId: (property.data as { property: { id: string } }).property.id,
    ownerId: (owner.data as { person: { id: string } }).person.id,
    tenantId: (tenant.data as { person: { id: string } }).person.id,
    startDate: "2026-01-01",
    endDate: "2028-12-31",
    rentCents: 320000,
    dueDay: 10,
    indexKind: "igpm",
    readjustMonth: 1,
    adminFeeBp: 1000,
    guarantee: "seguro",
  });
  expect(contract.status).toBe(201);
  return {
    ownerId: (owner.data as { person: { id: string } }).person.id,
    tenantId: (tenant.data as { person: { id: string } }).person.id,
    propertyId: (property.data as { property: { id: string } }).property.id,
    contractId: (contract.data as { contract: { id: string } }).contract.id,
  };
}

describe("domínio", () => {
  it("reajuste determinístico por percentual informado", () => {
    expect(readjustedRent(320000, 450)).toBe(334400);
    expect(readjustedRent(100001, 333)).toBe(103331);
    expect(readjustedRent(320000, -200)).toBe(313600);
  });
  it("multa e juros pro-rata determinísticos", () => {
    const due = dueBreakdown(377000, "2026-12-10", "2026-12-20", {
      fineBp: 200,
      interestBp: 100,
    });
    expect(due.daysLate).toBe(10);
    expect(due.fineCents).toBe(7540);
    expect(due.interestCents).toBe(1257);
    expect(due.totalCents).toBe(385797);
    expect(
      dueBreakdown(377000, "2026-12-10", "2026-12-10", {
        fineBp: 200,
        interestBp: 100,
      }).totalCents,
    ).toBe(377000);
  });
  it("repasse desconta taxa e descontos", () => {
    expect(payoutCalc(320000, 1000, 15000)).toEqual({
      adminFeeCents: 32000,
      netCents: 273000,
    });
  });
  it("parcelas 1-12 somam o total", () => {
    expect(splitInstallments(100000, 3)).toEqual([33334, 33333, 33333]);
    expect(splitInstallments(50000, 12).reduce((a, b) => a + b, 0)).toBe(50000);
    expect(() => splitInstallments(50000, 13)).toThrow();
  });
  it("ocupação", () => {
    expect(occupancy(3, 4)).toBe(75);
    expect(occupancy(0, 0)).toBe(0);
  });
  it("pix copia-e-cola com CRC", () => {
    const code = pixCode(
      "a@b.com",
      "Imobiliária Exemplo",
      "SAO PAULO",
      123456,
      "chg1",
    );
    expect(code.startsWith("000201")).toBe(true);
    expect(code).toContain("1234.56");
    expect(code).toMatch(/6304[0-9A-F]{4}$/);
  });
});

describe("conta e isolamento", () => {
  it("registro, sessão e me", async () => {
    const app = makeApp();
    const { cookie } = await register(app);
    const me = await call(app, cookie, "/api/me");
    expect(me.status).toBe(200);
    expect((me.data as { company: { plan: string } }).company.plan).toBe(
      "essencial",
    );
    const anon = await app.request("/api/me");
    expect(anon.status).toBe(401);
  });
  it("outra imobiliária não vê os imóveis alheios", async () => {
    const app = makeApp();
    const a = await register(app, "a@imobiliaria.com");
    await seedContract(app, a.cookie);
    const b = await register(app, "b@imobiliaria.com");
    const list = await call(app, b.cookie, "/api/properties");
    expect((list.data as { properties: unknown[] }).properties).toHaveLength(0);
  });
  it("recuperação sem SMTP falha visível; com SMTP envia link", async () => {
    const appNoMail = makeApp({ mailer: noMail });
    await register(appNoMail, "sem@imobiliaria.com");
    const res = await appNoMail.request("/api/auth/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "sem@imobiliaria.com" }),
    });
    expect(res.status).toBe(503);
    const app = makeApp();
    await register(app, "com@imobiliaria.com");
    const ok = await app.request("/api/auth/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "com@imobiliaria.com" }),
    });
    expect(ok.status).toBe(200);
    expect(sentMail.at(-1)?.text).toContain("?reset=rst_");
  });
});

describe("locação completa", () => {
  it("contrato marca imóvel alugado e reajusta com histórico", async () => {
    const app = makeApp();
    const { cookie } = await register(app);
    const seed = await seedContract(app, cookie);
    const props = await call(app, cookie, "/api/properties");
    const property = (props.data as { properties: { status: string }[] })
      .properties[0];
    expect(property.status).toBe("rented");
    const adjusted = await call(
      app,
      cookie,
      `/api/contracts/${seed.contractId}/readjust`,
      "POST",
      { indexKind: "ipca", percentBp: 450, appliedOn: "2027-01-01" },
    );
    expect(adjusted.status).toBe(200);
    expect((adjusted.data as { newRentCents: number }).newRentCents).toBe(
      334400,
    );
    const history = await call(
      app,
      cookie,
      `/api/contracts/${seed.contractId}/adjustments`,
    );
    expect(
      (history.data as { adjustments: unknown[] }).adjustments,
    ).toHaveLength(1);
  });
  it("gera aluguel do mês uma vez, cobra parcial e repassa", async () => {
    const app = makeApp();
    const { cookie } = await register(app);
    await seedContract(app, cookie);
    const gen = await call(app, cookie, "/api/rent-charges/generate", "POST", {
      competence: "2026-12",
    });
    expect((gen.data as { created: number }).created).toBe(1);
    const again = await call(
      app,
      cookie,
      "/api/rent-charges/generate",
      "POST",
      {
        competence: "2026-12",
      },
    );
    expect((again.data as { created: number }).created).toBe(0);
    const list = await call(
      app,
      cookie,
      "/api/rent-charges?competence=2026-12&asOf=2026-12-20",
    );
    const rent = (
      list.data as { rentCharges: Record<string, number | string>[] }
    ).rentCharges[0];
    expect(rent.amountCents).toBe(377000);
    expect(rent.overdue).toBe(true);
    expect(rent.balanceCents).toBe(385797);
    // Pix parcial 1x
    const checkout = await call(
      app,
      cookie,
      `/api/rent-charges/${rent.id}/checkout`,
      "POST",
      {
        provider: "pix",
        amountCents: 100000,
        installments: 1,
      },
    );
    expect(checkout.status).toBe(201);
    expect(
      (checkout.data as { charge: { pixCode: string } }).charge.pixCode,
    ).toContain("1000.00");
    // Stripe sem provedor configurado = erro claro
    const stripe = await call(
      app,
      cookie,
      `/api/rent-charges/${rent.id}/checkout`,
      "POST",
      {
        provider: "stripe",
        amountCents: 100000,
        installments: 3,
      },
    );
    expect(stripe.status).toBe(503);
    // Recebimento manual parcial e depois o resto
    const pay1 = await call(
      app,
      cookie,
      `/api/rent-charges/${rent.id}/pay`,
      "POST",
      {
        amountCents: 200000,
        paidAt: "2026-12-20",
      },
    );
    expect(pay1.status).toBe(200);
    const pay2 = await call(
      app,
      cookie,
      `/api/rent-charges/${rent.id}/pay`,
      "POST",
      {
        amountCents: 185797,
        paidAt: "2026-12-20",
      },
    );
    expect(pay2.status).toBe(200);
    const after = await call(
      app,
      cookie,
      "/api/rent-charges?competence=2026-12&asOf=2026-12-20",
    );
    expect(
      (after.data as { rentCharges: { status: string }[] }).rentCharges[0]
        .status,
    ).toBe("paid");
    // Repasse: bruto limitado ao aluguel, taxa 10%
    const payouts = await call(app, cookie, "/api/payouts/generate", "POST", {
      competence: "2026-12",
    });
    expect((payouts.data as { created: number }).created).toBe(1);
    const payoutList = await call(
      app,
      cookie,
      "/api/payouts?competence=2026-12",
    );
    const payout = (
      payoutList.data as { payouts: Record<string, number | string>[] }
    ).payouts[0];
    expect(payout.grossCents).toBe(320000);
    expect(payout.adminFeeCents).toBe(32000);
    expect(payout.netCents).toBe(288000);
    const adjusted = await call(
      app,
      cookie,
      `/api/payouts/${payout.id}`,
      "PUT",
      {
        deductionsCents: 15000,
        notes: "Reparo do aquecedor",
      },
    );
    expect((adjusted.data as { netCents: number }).netCents).toBe(273000);
    const paid = await call(
      app,
      cookie,
      `/api/payouts/${payout.id}/pay`,
      "POST",
      {
        paidAt: "2026-12-22",
      },
    );
    expect(paid.status).toBe(200);
  });
  it("vistoria com itens, chamado e funil até contrato", async () => {
    const app = makeApp();
    const { cookie } = await register(app);
    const seed = await seedContract(app, cookie);
    const inspection = await call(app, cookie, "/api/inspections", "POST", {
      propertyId: seed.propertyId,
      contractId: seed.contractId,
      kind: "entry",
      heldOn: "2026-01-02",
      inspector: "Paulo",
      status: "done",
      photo: PHOTO,
    });
    expect(inspection.status).toBe(201);
    const inspectionId = (inspection.data as { inspection: { id: string } })
      .inspection.id;
    const item = await call(
      app,
      cookie,
      `/api/inspections/${inspectionId}/items`,
      "POST",
      {
        room: "Cozinha",
        item: "Fogão",
        condition: "worn",
        photo: PHOTO,
      },
    );
    expect(item.status).toBe(201);
    const ticket = await call(app, cookie, "/api/tickets", "POST", {
      propertyId: seed.propertyId,
      title: "Vazamento no banheiro",
      category: "hidráulica",
      priority: "high",
      responsible: "owner",
      costCents: 45000,
      photo: PHOTO,
    });
    expect(ticket.status).toBe(201);
    // Funil em imóvel disponível novo
    const property2 = await call(app, cookie, "/api/properties", "POST", {
      code: "AP-118",
      title: "Apartamento 1 quarto",
      ownerId: seed.ownerId,
      rentCents: 240000,
      photo: PHOTO,
    });
    const property2Id = (property2.data as { property: { id: string } })
      .property.id;
    const lead = await call(app, cookie, "/api/leads", "POST", {
      name: "Lucas Vieira",
      propertyId: property2Id,
      phone: "11999990000",
      source: "portal",
      photo: PHOTO,
    });
    const leadId = (lead.data as { lead: { id: string } }).lead.id;
    const visit = await call(app, cookie, "/api/visits", "POST", {
      leadId,
      propertyId: property2Id,
      visitOn: "2026-12-15",
      visitTime: "10:30",
    });
    expect(visit.status).toBe(201);
    const proposal = await call(app, cookie, "/api/proposals", "POST", {
      leadId,
      propertyId: property2Id,
      rentOfferCents: 235000,
      guarantee: "fiador",
      status: "sent",
    });
    const proposalId = (proposal.data as { proposal: { id: string } }).proposal
      .id;
    const early = await call(
      app,
      cookie,
      `/api/proposals/${proposalId}/convert`,
      "POST",
      {},
    );
    expect(early.status).toBe(409);
    await call(app, cookie, `/api/proposals/${proposalId}/status`, "PUT", {
      status: "accepted",
    });
    const converted = await call(
      app,
      cookie,
      `/api/proposals/${proposalId}/convert`,
      "POST",
      {
        startDate: "2027-01-05",
        endDate: "2029-01-04",
      },
    );
    expect(converted.status).toBe(201);
    const contracts = await call(app, cookie, "/api/contracts");
    expect((contracts.data as { contracts: unknown[] }).contracts).toHaveLength(
      2,
    );
  });
  it("relatório de carteira com ocupação e inadimplência", async () => {
    const app = makeApp();
    const { cookie } = await register(app);
    const seed = await seedContract(app, cookie);
    await call(app, cookie, "/api/properties", "POST", {
      code: "CS-204",
      title: "Casa 3 quartos",
      ownerId: seed.ownerId,
      rentCents: 650000,
      vacantSince: "2026-11-20",
    });
    await call(app, cookie, "/api/rent-charges/generate", "POST", {
      competence: "2026-12",
    });
    const report = await call(
      app,
      cookie,
      "/api/report?competence=2026-12&asOf=2026-12-20",
    );
    const data = report.data as {
      properties: {
        total: number;
        occupancyPct: number;
        avgVacancyDays: number;
      };
      rent: {
        expectedCents: number;
        overdueCount: number;
        overdueCents: number;
      };
    };
    expect(data.properties.total).toBe(2);
    expect(data.properties.occupancyPct).toBe(50);
    expect(data.properties.avgVacancyDays).toBe(30);
    expect(data.rent.expectedCents).toBe(377000);
    expect(data.rent.overdueCount).toBe(1);
    expect(data.rent.overdueCents).toBe(385797);
  });
  it("limite do plano essencial", async () => {
    const app = makeApp();
    const { cookie } = await register(app);
    for (let i = 0; i < 25; i++) {
      const res = await call(app, cookie, "/api/properties", "POST", {
        code: `IM-${i}`,
        title: `Imóvel ${i}`,
      });
      expect(res.status).toBe(201);
    }
    const over = await call(app, cookie, "/api/properties", "POST", {
      code: "IM-26",
      title: "Imóvel 26",
    });
    expect(over.status).toBe(403);
  });
  it("webhook Stripe assinado baixa o plano; assinatura inválida recusa", async () => {
    const stripeFetch: FetchFn = async () =>
      new Response(
        JSON.stringify({ id: "cs_1", url: "https://checkout.stripe.com/x" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    const app = makeApp({
      fetchFn: stripeFetch,
      paymentEnv: { ...env, stripeKey: "sk_test_x" },
      stripeWebhookSecret: "whsec_test",
    });
    const { cookie } = await register(app);
    const checkout = await call(
      app,
      cookie,
      "/api/plans/profissional/checkout",
      "POST",
      {
        provider: "stripe",
        amountCents: 17450,
        installments: 2,
      },
    );
    expect(checkout.status).toBe(201);
    const chargeId = (checkout.data as { charge: { id: string } }).charge.id;
    const payload = JSON.stringify({
      id: "evt_1",
      type: "checkout.session.completed",
      data: { object: { metadata: { charge_id: chargeId } } },
    });
    const bad = await app.request("/api/webhooks/stripe", {
      method: "POST",
      headers: { "stripe-signature": "t=1,v1=abc" },
      body: payload,
    });
    expect(bad.status).toBe(400);
    const ts = Math.floor(Date.now() / 1000);
    const signature = signHmacHex(`${ts}.${payload}`, "whsec_test");
    const ok = await app.request("/api/webhooks/stripe", {
      method: "POST",
      headers: { "stripe-signature": `t=${ts},v1=${signature}` },
      body: payload,
    });
    expect(ok.status).toBe(200);
    const me = await call(app, cookie, "/api/me");
    expect((me.data as { company: { plan: string } }).company.plan).toBe(
      "profissional",
    );
  });
});
