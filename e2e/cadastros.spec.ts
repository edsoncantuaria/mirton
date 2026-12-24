import { expect, test, type Page } from "@playwright/test";

async function register(page: Page, email: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Entrar" }).first().click();
  await page.getByRole("button", { name: "Ainda sem conta" }).click();
  await page.getByLabel("Nome", { exact: true }).fill("Auditor");
  await page.getByLabel("Nome da imobiliária").fill("Imobiliária Auditoria");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page
    .locator("form")
    .getByRole("button", { name: "Criar conta" })
    .click();
  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible();
}

async function goDesktop(page: Page, label: string) {
  const direct = page.locator(".dest").getByRole("button", { name: label });
  if (await direct.count()) {
    await direct.first().click();
    return;
  }
  await page.locator(".dest").getByRole("button", { name: "Mais" }).click();
  await page.getByRole("menuitem", { name: label }).click();
}

async function seedOwnerAndProperty(page: Page) {
  const owner = await (
    await page.request.post("/api/people", {
      data: { kind: "owner", name: "Helena Prado" },
    })
  ).json();
  const tenant = await (
    await page.request.post("/api/people", {
      data: { kind: "tenant", name: "Marina Costa" },
    })
  ).json();
  const property = await (
    await page.request.post("/api/properties", {
      data: {
        code: "AP-101",
        title: "Apartamento 2 quartos",
        rentCents: 320000,
        ownerId: owner.person.id,
      },
    })
  ).json();
  return { ownerId: owner.person.id, tenantId: tenant.person.id, property };
}

test("CTA de lista vazia abre o cadastro por cima e já seleciona o item criado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await register(page, "cad1@imobiliaria.com");
  await goDesktop(page, "Contratos");
  await page.getByRole("button", { name: "Novo contrato" }).click();

  let top = page.getByRole("dialog").last();
  await expect(top).toHaveAttribute("aria-label", "Assinar um contrato");
  await expect(top.getByRole("button", { name: "Novo imóvel" })).toBeVisible();
  await expect(
    top.getByRole("button", { name: "Novo proprietário" }),
  ).toBeVisible();
  await expect(
    top.getByRole("button", { name: "Novo inquilino" }),
  ).toBeVisible();

  // contrato -> imóvel -> proprietário (três camadas)
  await top.getByRole("button", { name: "Novo imóvel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(2);
  top = page.getByRole("dialog").last();
  await top.getByRole("button", { name: "Novo proprietário" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(3);
  top = page.getByRole("dialog").last();
  await top.getByLabel(/Nome/).fill("Helena Prado");
  await top.getByLabel(/Telefone/).fill("11987654321");
  await expect(top.getByLabel(/Telefone/)).toHaveValue("(11) 98765-4321");
  await top.getByRole("button", { name: "Salvar" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(2);
  top = page.getByRole("dialog").last();
  await expect(top).toHaveAttribute("aria-label", "Cadastrar um imóvel");
  await expect(top.getByRole("button", { name: "Proprietário" })).toContainText(
    "Helena Prado",
  );
  await top.getByLabel(/Código/).fill("AP-101");
  await top.getByLabel(/Título/).fill("Apartamento 2 quadros");
  await top.getByLabel(/Aluguel anunciado/).fill("3200,00");
  await top.getByRole("button", { name: "Salvar" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(1);
  top = page.getByRole("dialog").last();
  await expect(top).toHaveAttribute("aria-label", "Assinar um contrato");
  await expect(top.getByRole("button", { name: "Imóvel" })).toContainText(
    "AP-101",
  );
  await expect(top.getByRole("button", { name: "Proprietário" })).toContainText(
    "Helena Prado",
  );
  await expect(top.getByLabel(/Aluguel \(R\$\)/)).toHaveValue("3.200,00");

  await top.getByRole("button", { name: "Novo inquilino" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(2);
  top = page.getByRole("dialog").last();
  await top.getByLabel(/Nome/).fill("Marina Costa");
  await top.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  top = page.getByRole("dialog").last();
  await expect(top.getByRole("button", { name: "Inquilino" })).toContainText(
    "Marina Costa",
  );
  await top.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("AP-101 · Apartamento 2 quadros")).toBeVisible();
});

test("Esc fecha somente a camada do topo", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await register(page, "cad2@imobiliaria.com");
  await goDesktop(page, "Imóveis");
  await page.getByRole("button", { name: "Novo imóvel" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Tipo" }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Novo imóvel" })).toBeFocused();

  await goDesktop(page, "Contratos");
  await page.getByRole("button", { name: "Novo contrato" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page
    .getByRole("dialog")
    .last()
    .getByRole("button", { name: "Novo imóvel" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(page.getByRole("dialog").last()).toHaveAttribute(
    "aria-label",
    "Assinar um contrato",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("botão claro no topo abre modal e não há formulário de cadastro no rodapé", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await register(page, "cad3@imobiliaria.com");
  const checks: [string, string, "modal" | "action"][] = [
    ["Imóveis", "Novo imóvel", "modal"],
    ["Pessoas", "Nova pessoa", "modal"],
    ["Contratos", "Novo contrato", "modal"],
    ["Aluguéis", "Gerar as cobranças do mês", "action"],
    ["Repasses", "Gerar repasses do mês", "action"],
    ["Vistorias", "Nova vistoria", "modal"],
    ["Manutenção", "Novo chamado", "modal"],
  ];
  for (const [section, button, kind] of checks) {
    await goDesktop(page, section);
    await expect(page.getByRole("button", { name: button })).toBeVisible();
    await expect(page.locator("main.content form")).toHaveCount(0);
    if (kind === "modal") {
      await page.getByRole("button", { name: button }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  }
  await goDesktop(page, "Funil");
  for (const [tab, button] of [
    ["Interessados", "Novo interessado"],
    ["Visitas", "Nova visita"],
    ["Propostas", "Nova proposta"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByRole("button", { name: button })).toBeVisible();
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("main.content form")).toHaveCount(0);
  }
});

test("no celular 390 os menus abrem dentro da tela e acima da barra inferior", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await register(page, "cad4@imobiliaria.com");
  await seedOwnerAndProperty(page);
  await page.reload();
  await expect(page.locator(".bottom-bar")).toBeVisible();
  await page
    .locator(".bottom-bar")
    .getByRole("button", { name: "Contratos" })
    .click();
  await page.getByRole("button", { name: "Novo contrato" }).click();
  const top = page.getByRole("dialog").last();
  await top.getByRole("button", { name: "Imóvel", exact: true }).click();
  const menu = page.locator(".menu").first();
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390.5);
  expect(box.y + box.height).toBeLessThanOrEqual(844.5);
  const aboveBar = await page.evaluate(
    ({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return !!el?.closest(".menu");
    },
    { x: box.x + box.width / 2, y: Math.min(box.y + box.height - 4, 840) },
  );
  expect(aboveBar).toBe(true);
  await menu.getByRole("option", { name: /AP-101/ }).click();
  await expect(
    top.getByRole("button", { name: "Imóvel", exact: true }),
  ).toContainText("AP-101");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .locator(".bottom-bar")
    .getByRole("button", { name: "Mais" })
    .click();
  await expect(page.getByRole("dialog", { name: "Mais" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".bottom-bar")).toBeVisible();
});

test("falha de rede não desloga; 401 de sessão leva ao login", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await register(page, "cad5@imobiliaria.com");
  await goDesktop(page, "Aluguéis");
  await page.route("**/api/report*", (route) => route.abort());
  await page.getByRole("button", { name: "›", exact: true }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Não foi possível atualizar os dados." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Tentar de novo" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toHaveCount(0);
  await page.unroute("**/api/report*");
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Não foi possível atualizar os dados." }),
  ).toHaveCount(0);
  await expect(page.locator(".masthead")).toBeVisible();

  await page.route("**/api/report*", (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "Entre na conta para continuar." }),
    }),
  );
  await page.getByRole("button", { name: "›", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Entrar na imobiliária" }),
  ).toBeVisible();
  await page.unroute("**/api/report*");
});

test("sem scroll vertical aninhado no conteúdo principal nem no corpo de modal longo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await register(page, "cad6@imobiliaria.com");
  await seedOwnerAndProperty(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible();
  const gutter = await page.evaluate(
    () => getComputedStyle(document.documentElement).scrollbarGutter,
  );
  expect(gutter).toBe("stable");
  const innerScroll = await page.evaluate(() => {
    const main = document.querySelector("main.content");
    if (!main) return ["sem main"];
    const bad: string[] = [];
    for (const el of Array.from(main.querySelectorAll<HTMLElement>("*"))) {
      const style = getComputedStyle(el);
      const vertical =
        (style.overflowY === "auto" || style.overflowY === "scroll") &&
        el.scrollHeight > el.clientHeight + 1;
      if (vertical && el.clientWidth > 0) {
        bad.push(el.className || el.tagName);
      }
    }
    return bad;
  });
  expect(innerScroll).toEqual([]);

  await page.setViewportSize({ width: 1280, height: 500 });
  await goDesktop(page, "Imóveis");
  await page.getByRole("button", { name: "Novo imóvel" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Mais detalhes" }).click();
  const layout = await page.evaluate(() => {
    const modal = document.querySelector<HTMLElement>('[role="dialog"]');
    const body = modal?.querySelector<HTMLElement>(".modal-body");
    const overlay = modal?.closest<HTMLElement>(".overlay");
    const info = (el: HTMLElement | null | undefined) => {
      if (!el) return null;
      const style = getComputedStyle(el);
      return {
        overflowY: style.overflowY,
        scrollable: el.scrollHeight > el.clientHeight + 1,
      };
    };
    const scrollableAncestors: string[] = [];
    let cursor = body?.parentElement ?? null;
    while (cursor && cursor !== document.body) {
      const style = getComputedStyle(cursor);
      if (
        (style.overflowY === "auto" || style.overflowY === "scroll") &&
        cursor.scrollHeight > cursor.clientHeight + 1
      )
        scrollableAncestors.push(cursor.className);
      cursor = cursor.parentElement;
    }
    return {
      body: info(body),
      modal: info(modal),
      overlay: info(overlay),
      scrollableAncestors,
      locked: document.documentElement.classList.contains("scroll-locked"),
    };
  });
  expect(layout.modal).toEqual({ overflowY: "hidden", scrollable: false });
  expect(layout.overlay).toEqual({ overflowY: "hidden", scrollable: false });
  expect(layout.body?.overflowY).toBe("auto");
  expect(layout.body?.scrollable).toBe(true);
  expect(layout.scrollableAncestors).toEqual([]);
  expect(layout.locked).toBe(true);
});
