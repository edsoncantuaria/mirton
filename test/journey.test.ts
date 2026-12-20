import { describe, expect, it } from "vitest";
import { PHOTO, call, login, makeApp, raw, register } from "./helpers.js";

describe("jornada: as telas conversam", () => {
  it("imóvel + pessoas criados no fluxo alimentam contrato, aluguel, repasse, vistoria e chamado", async () => {
    const app = makeApp();
    const cookie = await register(app, "a@imobiliaria.com");

    const owner = await call(app, cookie, "/api/people", "POST", {
      kind: "owner",
      name: "Helena Prado",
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
      rentCents: 320000,
      ownerId: owner.data.person.id,
      photo: PHOTO,
    });
    expect(property.status).toBe(201);
    const propertyId = property.data.property.id as string;

    // contrato: criar -> imóvel passa a alugado
    const contract = await call(app, cookie, "/api/contracts", "POST", {
      propertyId,
      ownerId: owner.data.person.id,
      tenantId: tenant.data.person.id,
      startDate: "2026-01-01",
      endDate: "2027-06-30",
      rentCents: 320000,
      dueDay: 10,
      adminFeeBp: 1000,
    });
    const contractId = contract.data.contract.id as string;
    let props = await call(app, cookie, "/api/properties");
    expect(props.data.properties[0].status).toBe("rented");

    // aluguel: gera duas competências; recibo só depois de pagar
    for (const competence of ["2027-01", "2027-02"])
      await call(app, cookie, "/api/rent-charges/generate", "POST", {
        competence,
      });
    const jan = await call(
      app,
      cookie,
      "/api/rent-charges?competence=2027-01&asOf=2027-01-05",
    );
    const janId = jan.data.rentCharges[0].id as string;
    expect(jan.data.rentCharges[0].tenantName).toBe("Marina Costa");
    expect(
      (await raw(app, cookie, `/api/rent-charges/${janId}/receipt`)).status,
    ).toBe(409);

    // inadimplência reflete após o vencimento; parcial reduz o saldo
    const late = await call(
      app,
      cookie,
      "/api/rent-charges?competence=2027-01&asOf=2027-01-20",
    );
    expect(late.data.rentCharges[0].overdue).toBeTruthy();
    const partial = await call(
      app,
      cookie,
      `/api/rent-charges/${janId}/pay`,
      "POST",
      {
        amountCents: 100000,
        paidAt: "2027-01-08",
      },
    );
    expect(partial.status).toBe(200);
    const receipt = await raw(
      app,
      cookie,
      `/api/rent-charges/${janId}/receipt`,
    );
    expect(receipt.status).toBe(200);
    const html = await receipt.text();
    expect(html).toContain("Marina Costa");
    expect(html).toContain("AP-101");
    expect(html).toContain("Saldo em aberto");

    // cancelar cobrança de fevereiro
    const feb = await call(
      app,
      cookie,
      "/api/rent-charges?competence=2027-02&asOf=2027-02-01",
    );
    await call(
      app,
      cookie,
      `/api/rent-charges/${feb.data.rentCharges[0].id}/cancel`,
      "POST",
      {},
    );
    const febAfter = await call(
      app,
      cookie,
      "/api/rent-charges?competence=2027-02&asOf=2027-02-01",
    );
    expect(febAfter.data.rentCharges[0].status).toBe("cancelled");

    // repasse reflete o recebido menos a taxa
    await call(app, cookie, `/api/rent-charges/${janId}/pay`, "POST", {
      amountCents: 220000,
      paidAt: "2027-01-08",
    });
    await call(app, cookie, "/api/payouts/generate", "POST", {
      competence: "2027-01",
    });
    const payouts = await call(app, cookie, "/api/payouts?competence=2027-01");
    expect(payouts.data.payouts[0].ownerName).toBe("Helena Prado");
    expect(payouts.data.payouts[0].netCents).toBe(288000);

    // contrato: renovar com reajuste, histórico, depois encerrar e cancelar
    const renew = await call(
      app,
      cookie,
      `/api/contracts/${contractId}/renew`,
      "POST",
      {
        endDate: "2027-12-31",
        percentBp: 500,
        indexKind: "igpm",
      },
    );
    expect(renew.status).toBe(200);
    expect(renew.data.contract.rentCents).toBe(336000);
    const adjustments = await call(
      app,
      cookie,
      `/api/contracts/${contractId}/adjustments`,
    );
    expect(adjustments.data.adjustments).toHaveLength(1);
    const badRenew = await call(
      app,
      cookie,
      `/api/contracts/${contractId}/renew`,
      "POST",
      {
        endDate: "2027-06-01",
      },
    );
    expect(badRenew.status).toBe(400);

    const ended = await call(
      app,
      cookie,
      `/api/contracts/${contractId}/close`,
      "POST",
      {
        status: "ended",
      },
    );
    expect(ended.status).toBe(200);
    props = await call(app, cookie, "/api/properties");
    expect(props.data.properties[0].status).toBe("available");
    const again = await call(
      app,
      cookie,
      `/api/contracts/${contractId}/close`,
      "POST",
      {
        status: "cancelled",
      },
    );
    expect(again.status).toBe(409);
    await call(app, cookie, `/api/contracts/${contractId}/renew`, "POST", {
      endDate: "2028-12-31",
    });
    props = await call(app, cookie, "/api/properties");
    expect(props.data.properties[0].status).toBe("rented");
    const cancelled = await call(
      app,
      cookie,
      `/api/contracts/${contractId}/close`,
      "POST",
      {
        status: "cancelled",
      },
    );
    expect(cancelled.data.status).toBe("cancelled");

    // vistoria: agendar -> remarcar -> concluir exige itens -> cancelar outra
    const inspection = await call(app, cookie, "/api/inspections", "POST", {
      propertyId,
      kind: "exit",
      heldOn: "2027-03-01",
      status: "scheduled",
    });
    const inspectionId = inspection.data.inspection.id as string;
    const moved = await call(
      app,
      cookie,
      `/api/inspections/${inspectionId}/status`,
      "POST",
      {
        status: "scheduled",
        heldOn: "2027-03-08",
      },
    );
    expect(moved.status).toBe(200);
    const noItems = await call(
      app,
      cookie,
      `/api/inspections/${inspectionId}/status`,
      "POST",
      {
        status: "done",
      },
    );
    expect(noItems.status).toBe(409);
    await call(app, cookie, `/api/inspections/${inspectionId}/items`, "POST", {
      room: "Sala",
      item: "Piso",
      condition: "worn",
      photo: PHOTO,
    });
    const done = await call(
      app,
      cookie,
      `/api/inspections/${inspectionId}/status`,
      "POST",
      {
        status: "done",
      },
    );
    expect(done.status).toBe(200);
    const list = await call(app, cookie, "/api/inspections");
    expect(list.data.inspections[0].heldOn).toBe("2027-03-08");
    expect(list.data.inspections[0].status).toBe("done");
    expect(list.data.inspections[0].items).toHaveLength(1);

    // manutenção: abrir -> concluir (data) / cancelar
    const ticket = await call(app, cookie, "/api/tickets", "POST", {
      propertyId,
      title: "Vazamento",
    });
    const ticketId = ticket.data.ticket.id as string;
    await call(app, cookie, `/api/tickets/${ticketId}/status`, "POST", {
      status: "done",
    });
    const tickets = await call(app, cookie, "/api/tickets");
    expect(tickets.data.tickets[0].status).toBe("done");
    expect(tickets.data.tickets[0].doneOn).not.toBe("");
    const bad = await call(
      app,
      cookie,
      `/api/tickets/${ticketId}/status`,
      "POST",
      { status: "x" },
    );
    expect(bad.status).toBe(400);

    // exportação e backup
    const csv = await raw(app, cookie, "/api/export/contracts");
    const bytes = new Uint8Array(await csv.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csvText = new TextDecoder().decode(bytes);
    expect(csvText).toContain("imovel;inquilino");
    expect(csvText).toContain("AP-101;Marina Costa");
    expect((await raw(app, cookie, "/api/export/nada")).status).toBe(404);
    const backup = await call(app, cookie, "/api/backup");
    expect(backup.data.data.contracts).toHaveLength(1);
    expect(backup.data.data.rent_payments.length).toBeGreaterThan(1);

    // relogar persiste; outra conta não enxerga nada
    const second = await login(app, "a@imobiliaria.com");
    const persisted = await call(app, second, "/api/properties");
    expect(persisted.data.properties).toHaveLength(1);
    const other = await register(app, "b@imobiliaria.com");
    expect(
      (await call(app, other, "/api/properties")).data.properties,
    ).toHaveLength(0);
    expect(
      (await raw(app, other, `/api/rent-charges/${janId}/receipt`)).status,
    ).toBe(404);
    expect(
      (
        await call(app, other, `/api/contracts/${contractId}/renew`, "POST", {
          endDate: "2030-01-01",
        })
      ).status,
    ).toBe(404);
    expect(
      (await call(app, other, "/api/backup")).data.data.contracts,
    ).toHaveLength(0);
    expect((await raw(app, "", "/api/backup")).status).toBe(401);
  });

  it("cancelar contrato cancela cobranças futuras sem pagamento", async () => {
    const app = makeApp();
    const cookie = await register(app, "c@imobiliaria.com");
    const owner = await call(app, cookie, "/api/people", "POST", {
      kind: "owner",
      name: "O",
    });
    const tenant = await call(app, cookie, "/api/people", "POST", {
      kind: "tenant",
      name: "T",
    });
    const property = await call(app, cookie, "/api/properties", "POST", {
      code: "X-1",
      title: "Casa",
      rentCents: 100000,
    });
    const contract = await call(app, cookie, "/api/contracts", "POST", {
      propertyId: property.data.property.id,
      ownerId: owner.data.person.id,
      tenantId: tenant.data.person.id,
      startDate: "2030-01-01",
      endDate: "2031-01-01",
      rentCents: 100000,
    });
    await call(app, cookie, "/api/rent-charges/generate", "POST", {
      competence: "2030-02",
    });
    const result = await call(
      app,
      cookie,
      `/api/contracts/${contract.data.contract.id}/close`,
      "POST",
      {
        status: "cancelled",
      },
    );
    expect(result.data.cancelledCharges).toBe(1);
    const rents = await call(
      app,
      cookie,
      "/api/rent-charges?competence=2030-02",
    );
    expect(rents.data.rentCharges[0].status).toBe("cancelled");
  });
});
