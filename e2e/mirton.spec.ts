import { expect, test } from "@playwright/test";

const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";

test("fluxo completo da locação", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Imobiliária sem planilha/ }),
  ).toBeVisible();
  // Prova demonstrativa rotulada usa a mesma regra do sistema
  await expect(page.getByText("Dados de demonstração").first()).toBeVisible();
  await page.getByRole("tab", { name: /Repasse/ }).click();
  await expect(page.getByText(/Repasse ao proprietário/).first()).toBeVisible();
  await page
    .getByRole("button", { name: "Abrir carteira de imóveis" })
    .first()
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson");
  await page.getByLabel("Nome da imobiliária").fill("Imobiliária Horizonte");
  await page.getByLabel("E-mail").fill("e2e@imobiliaria.com");
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page
    .locator("form")
    .getByRole("button", { name: "Criar conta" })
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
  await page.getByRole("button", { name: "Cadastrar um imóvel" }).click();
  await page.getByLabel(/Código/).fill("AP-101");
  await page.getByLabel(/Título/).fill("Apartamento 2 quartos");
  await page.getByLabel(/Bairro/).fill("Vila Mariana");
  await page.getByLabel(/Aluguel anunciado/).fill("3.200,00");
  await page.getByRole("button", { name: "Salvar" }).click();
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
  await page.getByRole("button", { name: "Cobrar por Pix ou cartão" }).click();
  await page.getByRole("button", { name: "Gerar cobrança" }).click();
  await expect(page.getByText(/copia-e-cola/)).toBeVisible();
  await page.locator("button.btn-primary", { hasText: "Fechar" }).click();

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
    page.getByRole("button", { name: "Ver carteira" }),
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

test("landing galeria em 1440 e 390 sem erro ou overflow", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("401 (Unauthorized)")) {
      errors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Abrir carteira de imóveis" }).first(),
  ).toBeVisible();
  // quadro split-flap chega ao estado final
  await page.locator("#percurso").scrollIntoViewIfNeeded();
  await expect(page.getByRole("img", { name: "ASSINADO" })).toBeVisible();
  await expect(page.getByRole("img", { name: "LIQUIDADO" })).toBeVisible({
    timeout: 8000,
  });
  // prova interativa: valor muda pela regra real (3.200,00 +4,50% = 3.344,00)
  await page.locator("#prova").scrollIntoViewIfNeeded();
  await page.getByRole("tab", { name: /Contrato/ }).click();
  await expect(page.getByText(/3\.344,00/).first()).toBeVisible();
  await page.getByLabel("Aluguel do imóvel (R$)").fill("4.000,00");
  await expect(page.getByText(/4\.180,00/).first()).toBeVisible();
  await page.getByRole("tab", { name: /Repasse/ }).click();
  await expect(page.getByText(/Repasse ao proprietário/).first()).toBeVisible();

  const overflow1440 = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow1440).toBeLessThanOrEqual(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Imobiliária sem planilha/ }),
  ).toBeVisible();
  await page.locator("#prova").scrollIntoViewIfNeeded();
  await expect(page.getByRole("tab", { name: /Aluguel/ })).toBeVisible();
  const overflow390 = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow390).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("telas conversam: renovar, encerrar, vistoria e exportação pela interface", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("button", { name: "Ainda sem conta" }).click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson");
  await page.getByLabel("Nome da imobiliária").fill("Imobiliária Cais");
  await page.getByLabel("E-mail").fill("ciclo@imobiliaria.com");
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page
    .locator("form")
    .getByRole("button", { name: "Criar conta" })
    .click();
  // vazio guiado antes de qualquer dado
  await expect(page.getByText("Primeiros passos")).toBeVisible();

  const api = page.request;
  const owner = await (
    await api.post("/api/people", { data: { kind: "owner", name: "Ana Dono" } })
  ).json();
  const tenant = await (
    await api.post("/api/people", {
      data: { kind: "tenant", name: "Beto Inquilino" },
    })
  ).json();
  const property = await (
    await api.post("/api/properties", {
      data: { code: "CS-9", title: "Casa do Cais", rentCents: 200000 },
    })
  ).json();
  await api.post("/api/contracts", {
    data: {
      propertyId: property.property.id,
      ownerId: owner.person.id,
      tenantId: tenant.person.id,
      startDate: "2026-01-01",
      endDate: "2027-01-01",
      rentCents: 200000,
      dueDay: 5,
    },
  });
  await page.reload();
  await page.getByRole("button", { name: "Contratos" }).first().click();
  await page.getByText("CS-9 · Casa do Cais").click();
  await page.getByRole("button", { name: "Renovar" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Contrato renovado.")).toBeVisible();
  const contracts = await (await api.get("/api/contracts")).json();
  expect(contracts.contracts[0].endDate).toBe("2028-01-01");

  await page.getByText("CS-9 · Casa do Cais").click();
  await page.getByRole("button", { name: "Encerrar", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirmar" })
    .click();
  await expect(page.getByText("Encerrado").first()).toBeVisible();
  const props = await (await api.get("/api/properties")).json();
  expect(props.properties[0].status).toBe("available");

  // vistoria: agendada -> concluir sem itens é barrado com mensagem clara
  await api.post("/api/inspections", {
    data: {
      propertyId: property.property.id,
      kind: "exit",
      heldOn: "2027-02-01",
      status: "scheduled",
    },
  });
  await page.reload();
  await page.getByRole("button", { name: "Mais" }).first().click();
  await page.getByRole("menuitem", { name: "Vistorias" }).click();
  await page.locator("tbody tr").first().click();
  await page.getByRole("button", { name: "Concluir a vistoria" }).click();
  await expect(page.getByText(/ao menos um item/)).toBeVisible();

  // exportação respondendo CSV
  const csv = await api.get("/api/export/properties");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain("CS-9");
});
