import { expect, test } from "@playwright/test";

const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";

test("fluxo completo da locação", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /administro a minha imobiliária/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Eu começo a minha carteira" })
    .click();
  await page.getByLabel("Meu nome").fill("Edson");
  await page
    .getByLabel("Nome da minha imobiliária")
    .fill("Imobiliária Horizonte");
  await page.getByLabel("Meu e-mail").fill("e2e@imobiliaria.com");
  await page.getByLabel("Minha senha").fill("senha-forte-1");
  await page
    .locator("form")
    .getByRole("button", { name: "Eu crio a minha conta" })
    .click();
  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible();

  const api = page.request;
  const owner = await (
    await api.post("/api/people", {
      data: {
        kind: "owner",
        name: "Helena Prado",
        pixKey: "helena@exemplo.com",
        photo: PHOTO,
      },
    })
  ).json();
  const tenant = await (
    await api.post("/api/people", {
      data: { kind: "tenant", name: "Marina Costa", photo: PHOTO },
    })
  ).json();

  // Imóvel pela interface
  await page.getByRole("button", { name: "Imóveis" }).first().click();
  await page.getByRole("button", { name: "Eu cadastro um imóvel" }).click();
  await page.getByLabel(/Código/).fill("AP-101");
  await page.getByLabel(/Título/).fill("Apartamento 2 quartos");
  await page.getByLabel(/Bairro/).fill("Vila Mariana");
  await page.getByLabel(/Aluguel anunciado/).fill("3.200,00");
  await page.getByRole("button", { name: "Eu salvo" }).click();
  await expect(page.getByText("AP-101 · Apartamento 2 quartos")).toBeVisible();

  const properties = await (await api.get("/api/properties")).json();
  const propertyId = properties.properties[0].id;
  await api.put(`/api/properties/${propertyId}`, {
    data: {
      code: "AP-101",
      title: "Apartamento 2 quartos",
      kind: "apartamento",
      neighborhood: "Vila Mariana",
      city: "São Paulo",
      state: "SP",
      bedrooms: 2,
      rentCents: 320000,
      condoFeeCents: 45000,
      iptuCents: 12000,
      ownerId: owner.person.id,
      photo: PHOTO,
    },
  });
  const contract = await (
    await api.post("/api/contracts", {
      data: {
        propertyId,
        ownerId: owner.person.id,
        tenantId: tenant.person.id,
        startDate: "2026-01-01",
        endDate: "2028-12-31",
        rentCents: 320000,
        dueDay: 10,
        indexKind: "igpm",
        adminFeeBp: 1000,
        guarantee: "seguro",
      },
    })
  ).json();
  expect(contract.contract.id).toBeTruthy();

  const competence = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
  await api.post("/api/rent-charges/generate", { data: { competence } });

  await page.reload();
  await page.getByRole("button", { name: "Aluguéis" }).first().click();
  await expect(page.getByText("Marina Costa")).toBeVisible();
  await page.getByText("AP-101 · Apartamento 2 quartos").click();
  await page
    .getByRole("button", { name: "Eu cobro por Pix ou cartão" })
    .click();
  await page.getByRole("button", { name: "Eu gero a cobrança" }).click();
  await expect(page.getByText(/copia-e-cola/)).toBeVisible();
  await page.getByRole("button", { name: "Eu fecho" }).click();

  const rents = await (
    await api.get(`/api/rent-charges?competence=${competence}`)
  ).json();
  const rentId = rents.rentCharges[0].id;
  const balance = rents.rentCharges[0].balanceCents;
  await api.post(`/api/rent-charges/${rentId}/pay`, {
    data: { amountCents: balance },
  });
  await api.post("/api/payouts/generate", { data: { competence } });

  await page.reload();
  await page.getByRole("button", { name: "Repasses" }).first().click();
  await expect(page.getByText("Helena Prado")).toBeVisible();
  await expect(page.getByText(/2\.880,00/)).toBeVisible();

  // Vistoria, chamado e funil
  const inspection = await (
    await api.post("/api/inspections", {
      data: {
        propertyId,
        kind: "entry",
        heldOn: "2026-01-02",
        inspector: "Paulo",
        status: "done",
        photo: PHOTO,
      },
    })
  ).json();
  await api.post(`/api/inspections/${inspection.inspection.id}/items`, {
    data: { room: "Cozinha", item: "Fogão", condition: "ok", photo: PHOTO },
  });
  await api.post("/api/tickets", {
    data: {
      propertyId,
      title: "Vazamento no banheiro",
      category: "hidráulica",
      priority: "high",
      photo: PHOTO,
    },
  });
  const lead = await (
    await api.post("/api/leads", {
      data: {
        name: "Lucas Vieira",
        propertyId,
        source: "portal",
        photo: PHOTO,
      },
    })
  ).json();
  await api.post("/api/visits", {
    data: {
      leadId: lead.lead.id,
      propertyId,
      visitOn: "2026-12-20",
      visitTime: "10:30",
    },
  });

  await page.reload();
  await expect(
    page.getByRole("button", { name: "Ver minha carteira" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mais" }).first().click();
  await page.getByRole("menuitem", { name: "Vistorias" }).click();
  await expect(page.getByText("Paulo")).toBeVisible();
  await page.getByRole("button", { name: "Mais" }).first().click();
  await page.getByRole("menuitem", { name: "Funil" }).click();
  await expect(page.getByText("Lucas Vieira").first()).toBeVisible();
  await page.getByRole("button", { name: "Mais" }).first().click();
  await page.getByRole("menuitem", { name: "Relatório" }).click();
  await expect(page.getByText("Relatório da carteira")).toBeVisible();
  await expect(page.getByText("100%").first()).toBeVisible();

  // Mobile sem overflow horizontal
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(page.getByRole("button", { name: "Mais" })).toBeVisible();
});
