import { describe, expect, it } from "vitest";
import { PHOTO, call, makeApp, raw, register } from "./helpers.js";

async function seedFunnel(app: ReturnType<typeof makeApp>, cookie: string) {
  const person = await call(app, cookie, "/api/people", "POST", {
    kind: "owner",
    name: "Helena Prado",
    phone: "(11) 98765-4321",
    pixKey: "helena@exemplo.com",
  });
  const tenant = await call(app, cookie, "/api/people", "POST", {
    kind: "tenant",
    name: "Marina Costa",
  });
  const property = await call(app, cookie, "/api/properties", "POST", {
    code: "AP-101",
    title: "Apartamento 2 quartos",
    rentCents: 320000,
    ownerId: person.data.person.id,
  });
  const propertyId = property.data.property.id;
  const lead = await call(app, cookie, "/api/leads", "POST", {
    name: "Lucas Vieira",
    propertyId,
    phone: "(11) 91234-5678",
  });
  const leadId = lead.data.lead.id;
  return {
    ownerId: person.data.person.id,
    tenantId: tenant.data.person.id,
    propertyId,
    leadId,
  };
}

describe("auditoria: rotas de fechamento do produto", () => {
  it("edita e exclui interessado, visita e proposta com integridade", async () => {
    const app = makeApp();
    const cookie = await register(app, "audit@imobiliaria.com");
    const seed = await seedFunnel(app, cookie);

    const editedLead = await call(
      app,
      cookie,
      `/api/leads/${seed.leadId}`,
      "PUT",
      { name: "Lucas V. Souza", phone: "(11) 91234-5678", stage: "new" },
    );
    expect(editedLead.status).toBe(200);

    const visit = await call(app, cookie, "/api/visits", "POST", {
      leadId: seed.leadId,
      propertyId: seed.propertyId,
      visitOn: "2026-12-20",
      visitTime: "10:30",
    });
    expect(visit.status).toBe(201);
    const badTime = await call(app, cookie, "/api/visits", "POST", {
      leadId: seed.leadId,
      propertyId: seed.propertyId,
      visitOn: "2026-12-20",
      visitTime: "25:99",
    });
    expect(badTime.status).toBe(400);
    const visitId = visit.data.visit.id;
    const editVisit = await call(app, cookie, `/api/visits/${visitId}`, "PUT", {
      leadId: seed.leadId,
      propertyId: seed.propertyId,
      visitOn: "2026-12-21",
      visitTime: "14:00",
      status: "scheduled",
    });
    expect(editVisit.status).toBe(200);

    const blockedLead = await call(
      app,
      cookie,
      `/api/leads/${seed.leadId}`,
      "DELETE",
    );
    expect(blockedLead.status).toBe(409);

    const proposal = await call(app, cookie, "/api/proposals", "POST", {
      leadId: seed.leadId,
      propertyId: seed.propertyId,
      rentOfferCents: 310000,
      validUntil: "2027-01-15",
    });
    expect(proposal.status).toBe(201);
    const proposalId = proposal.data.proposal.id;
    const badValid = await call(
      app,
      cookie,
      `/api/proposals/${proposalId}`,
      "PUT",
      {
        leadId: seed.leadId,
        propertyId: seed.propertyId,
        rentOfferCents: 310000,
        validUntil: "2027-02-31",
      },
    );
    expect(badValid.status).toBe(400);
    const editProposal = await call(
      app,
      cookie,
      `/api/proposals/${proposalId}`,
      "PUT",
      {
        leadId: seed.leadId,
        propertyId: seed.propertyId,
        rentOfferCents: 315000,
        validUntil: "2027-01-20",
        status: "sent",
      },
    );
    expect(editProposal.status).toBe(200);
    await call(app, cookie, `/api/proposals/${proposalId}/status`, "PUT", {
      status: "accepted",
    });
    expect(
      (await call(app, cookie, `/api/proposals/${proposalId}`, "DELETE"))
        .status,
    ).toBe(409);
    const converted = await call(
      app,
      cookie,
      `/api/proposals/${proposalId}/convert`,
      "POST",
      { startDate: "2027-01-05", endDate: "2029-01-04", dueDay: 5 },
    );
    expect(converted.status).toBe(201);
    const contractId = converted.data.contractId as string;

    const deletedVisit = await call(
      app,
      cookie,
      `/api/visits/${visitId}`,
      "DELETE",
    );
    expect(deletedVisit.status).toBe(200);
    const deletedLead = await call(
      app,
      cookie,
      `/api/leads/${seed.leadId}`,
      "DELETE",
    );
    expect(deletedLead.status).toBe(409); // proposta aceita ainda usa o interessado

    const inspection = await call(app, cookie, "/api/inspections", "POST", {
      propertyId: seed.propertyId,
      contractId,
      kind: "entry",
      heldOn: "2026-02-31",
    });
    expect(inspection.status).toBe(400);
    const okInspection = await call(app, cookie, "/api/inspections", "POST", {
      propertyId: seed.propertyId,
      contractId,
      kind: "entry",
      heldOn: "2027-01-05",
      inspector: "Paulo",
      status: "done",
    });
    expect(okInspection.status).toBe(201);
    const inspectionId = okInspection.data.inspection.id;
    const updated = await call(
      app,
      cookie,
      `/api/inspections/${inspectionId}`,
      "PUT",
      {
        propertyId: seed.propertyId,
        contractId: "",
        kind: "entry",
        heldOn: "2027-01-06",
        inspector: "Paulo",
        status: "draft",
      },
    );
    expect(updated.status).toBe(200);
    await call(app, cookie, `/api/inspections/${inspectionId}/items`, "POST", {
      room: "Sala",
      item: "Piso",
      condition: "ok",
    });
    await call(app, cookie, `/api/rent-charges/generate`, "POST", {
      competence: "2027-01",
    });
    const rents = await call(
      app,
      cookie,
      "/api/rent-charges?competence=2027-01&asOf=2027-01-20",
    );
    const rentId = rents.data.rentCharges[0].id as string;
    const pay = await call(
      app,
      cookie,
      `/api/rent-charges/${rentId}/pay`,
      "POST",
      {
        amountCents: 320000,
        paidAt: "2027-01-10",
      },
    );
    expect(pay.status).toBe(200);
    await call(app, cookie, "/api/payouts/generate", "POST", {
      competence: "2027-01",
    });
    const payouts = await call(app, cookie, "/api/payouts?competence=2027-01");
    const payoutId = payouts.data.payouts[0].id as string;

    const laudo = await raw(
      app,
      cookie,
      `/api/inspections/${inspectionId}/report`,
    );
    expect(laudo.status).toBe(200);
    const laudoHtml = await laudo.text();
    expect(laudoHtml).toContain("Laudo de vistoria");
    expect(laudoHtml).toContain("Imobiliária Exemplo");
    expect(laudoHtml).toContain("Piso");
    const extrato = await raw(
      app,
      cookie,
      `/api/payouts/${payoutId}/statement`,
    );
    expect(extrato.status).toBe(200);
    const extratoHtml = await extrato.text();
    expect(extratoHtml).toContain("Extrato de repasse");
    expect(extratoHtml).toContain("Helena Prado");

    const csv = await raw(app, cookie, "/api/export/inspections");
    expect(csv.status).toBe(200);
    expect(await csv.text()).toContain("AP-101;entry;2027-01-06;Paulo");
    const filtered = await raw(
      app,
      cookie,
      "/api/export/rent-charges?competence=2027-01",
    );
    expect(filtered.status).toBe(200);
    expect(await filtered.text()).toContain("2027-01");
    expect(
      (await raw(app, cookie, "/api/export/rent-charges?competence=xx")).status,
    ).toBe(400);

    const other = await register(app, "outra@imobiliaria.com");
    expect(
      (await raw(app, other, `/api/inspections/${inspectionId}/report`)).status,
    ).toBe(404);
    expect(
      (await raw(app, other, `/api/payouts/${payoutId}/statement`)).status,
    ).toBe(404);
    expect(
      (await raw(app, "", `/api/payouts/${payoutId}/statement`)).status,
    ).toBe(401);
    const phonePayout = payouts.data.payouts[0].ownerPhone;
    expect(phonePayout).toBe("(11) 98765-4321");
    void PHOTO;
  });
});
