import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const PORT = 4187;
const BASE = `http://127.0.0.1:${PORT}`;
const DB = "/tmp/mirton-shots.db";
for (const suffix of ["", "-wal", "-shm"]) rmSync(DB + suffix, { force: true });
mkdirSync("capturas", { recursive: true });

// Fotos reais embutidas no repositório (créditos e licença em
// web/src/assets/photos/CREDITOS.md), sem rede externa.
function photo(name) {
  const file = new URL(`../web/src/assets/photos/${name}`, import.meta.url);
  return `data:image/jpeg;base64,${readFileSync(file).toString("base64")}`;
}
const PHOTOS = [
  photo("imovel-fachada.jpg"),
  photo("casa.jpg"),
  photo("sala-comercial.jpg"),
  photo("galpao.jpg"),
  photo("apartamento-studio.jpg"),
  photo("apartamento-sala.jpg"),
];
const OWNER_PHOTOS = [photo("helena.jpg"), photo("roberto.jpg"), ""];
const TENANT_PHOTOS = [photo("marina.jpg"), photo("rafael.jpg"), "", ""];

const server = spawn("node", ["dist/main.js"], {
  env: {
    ...process.env,
    PORT: String(PORT),
    APP_URL: BASE,
    MIRTON_DB: DB,
    PIX_KEY: "imobiliaria@exemplo.com.br",
  },
  stdio: "inherit",
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      // servidor subindo
    }
    await sleep(500);
  }
  throw new Error("servidor não subiu");
}

let cookie = "";
async function api(path, method = "GET", payload) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path}: ${data.error ?? res.status}`);
  return data;
}

async function seed() {
  await api("/api/auth/register", "POST", {
    name: "Edson",
    companyName: "Imobiliária Horizonte",
    email: "capturas@imobiliaria.com",
    password: "senha-forte-1",
  });
  const owners = [];
  for (const [name, pix] of [
    ["Helena Prado", "helena@exemplo.com"],
    ["Roberto Salles", "roberto@exemplo.com"],
    ["Família Antunes", "antunes@exemplo.com"],
  ]) {
    const { person } = await api("/api/people", "POST", {
      kind: "owner",
      name,
      pixKey: pix,
      photo: OWNER_PHOTOS[owners.length],
    });
    owners.push(person.id);
  }
  const tenants = [];
  for (const name of [
    "Marina Costa",
    "Rafael Almeida",
    "Studio Prisma",
    "Logprime Transportes",
  ]) {
    const { person } = await api("/api/people", "POST", {
      kind: "tenant",
      name,
      photo: TENANT_PHOTOS[tenants.length],
    });
    tenants.push(person.id);
  }
  const specs = [
    [
      "AP-101",
      "Apartamento 2 quartos",
      "apartamento",
      "Vila Mariana",
      2,
      68,
      320000,
      45000,
      12000,
      0,
    ],
    ["CS-204", "Casa 3 quartos", "casa", "Moema", 3, 180, 650000, 0, 38000, 1],
    [
      "SL-310",
      "Sala comercial",
      "sala",
      "Paulista",
      0,
      92,
      480000,
      62000,
      21000,
      2,
    ],
    [
      "GL-052",
      "Galpão 800 m²",
      "galpao",
      "Guarulhos",
      0,
      800,
      1890000,
      0,
      95000,
      1,
    ],
    [
      "AP-118",
      "Apartamento 1 quarto",
      "apartamento",
      "Pinheiros",
      1,
      44,
      240000,
      38000,
      9000,
      0,
    ],
    [
      "AP-226",
      "Apartamento 3 quartos",
      "apartamento",
      "Perdizes",
      3,
      112,
      520000,
      78000,
      19000,
      2,
    ],
  ];
  const properties = [];
  for (const [i, s] of specs.entries()) {
    const { property } = await api("/api/properties", "POST", {
      code: s[0],
      title: s[1],
      kind: s[2],
      address: `Rua Exemplo, ${100 + i * 37}`,
      neighborhood: s[3],
      city: "São Paulo",
      state: "SP",
      bedrooms: s[4],
      bathrooms: 2,
      parking: 1,
      areaM2: s[5],
      rentCents: s[6],
      condoFeeCents: s[7],
      iptuCents: s[8],
      ownerId: owners[s[9]],
      photo: PHOTOS[i],
      features: "portaria, varanda, mobiliado",
      vacantSince: i >= 4 ? "2026-11-18" : "",
    });
    properties.push(property.id);
  }
  const competence = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
  for (let i = 0; i < 4; i++) {
    await api("/api/contracts", "POST", {
      propertyId: properties[i],
      ownerId: owners[specs[i][9]],
      tenantId: tenants[i],
      startDate: "2026-01-01",
      endDate: i === 0 ? "2027-01-31" : "2028-12-31",
      rentCents: specs[i][6],
      dueDay: 10,
      indexKind: i % 2 ? "ipca" : "igpm",
      readjustMonth: 1,
      adminFeeBp: 1000,
      guarantee: "seguro",
    });
  }
  await api("/api/rent-charges/generate", "POST", { competence });
  const { rentCharges } = await api(
    `/api/rent-charges?competence=${competence}`,
  );
  for (const [i, rent] of rentCharges.entries()) {
    if (i < 2)
      await api(`/api/rent-charges/${rent.id}/pay`, "POST", {
        amountCents: rent.balanceCents,
      });
    if (i === 3)
      await api(`/api/rent-charges/${rent.id}/pay`, "POST", {
        amountCents: Math.floor(rent.balanceCents / 2),
      });
  }
  await api("/api/payouts/generate", "POST", { competence });
  const { inspection } = await api("/api/inspections", "POST", {
    propertyId: properties[0],
    kind: "entry",
    heldOn: "2026-01-02",
    inspector: "Paulo Mendes",
    status: "done",
    photo: photo("apartamento-sala.jpg"),
  });
  for (const [room, item, condition] of [
    ["Sala", "Pintura", "ok"],
    ["Cozinha", "Fogão", "worn"],
    ["Banheiro", "Box", "ok"],
    ["Quarto", "Armário", "damaged"],
  ]) {
    await api(`/api/inspections/${inspection.id}/items`, "POST", {
      room,
      item,
      condition,
      photo: photo("cozinha.jpg"),
    });
  }
  await api("/api/inspections", "POST", {
    propertyId: properties[4],
    kind: "entry",
    heldOn: "2026-12-28",
    inspector: "Paulo Mendes",
    status: "scheduled",
    photo: photo("apartamento-studio.jpg"),
  });
  await api("/api/tickets", "POST", {
    propertyId: properties[0],
    title: "Vazamento no banheiro",
    category: "hidráulica",
    priority: "high",
    responsible: "owner",
    costCents: 45000,
    photo: photo("banheiro.jpg"),
  });
  await api("/api/tickets", "POST", {
    propertyId: properties[4],
    title: "Pintura da sala",
    category: "pintura",
    priority: "normal",
    responsible: "agency",
    costCents: 180000,
    photo: photo("apartamento-studio.jpg"),
  });
  for (const [name, propertyId, stage] of [
    ["Lucas Vieira", properties[4], "visit_scheduled"],
    ["Beatriz Ramos", properties[5], "proposal"],
    ["Thiago Nunes", properties[4], "new"],
  ]) {
    const { lead } = await api("/api/leads", "POST", {
      name,
      propertyId,
      source: "portal",
      stage,
      phone: "11999990000",
      photo: "",
    });
    if (stage === "visit_scheduled")
      await api("/api/visits", "POST", {
        leadId: lead.id,
        propertyId,
        visitOn: "2026-12-20",
        visitTime: "10:30",
      });
    if (stage === "proposal")
      await api("/api/proposals", "POST", {
        leadId: lead.id,
        propertyId,
        rentOfferCents: 505000,
        guarantee: "fiador",
        status: "sent",
      });
  }
}

try {
  await waitHealth();
  await seed();
  const browser = await chromium.launch();
  const MORE = ["Vistorias", "Manutenção", "Funil", "Relatório", "Plano"];
  async function navigate(page, nav, width) {
    if (width > 720) {
      if (MORE.includes(nav)) {
        await page.getByRole("button", { name: "Mais" }).first().click();
        await page.waitForTimeout(250);
        await page.getByRole("menuitem", { name: nav }).click();
      } else {
        await page.getByRole("button", { name: nav }).first().click();
      }
    } else if (["Início", "Imóveis", "Contratos"].includes(nav)) {
      await page.getByRole("button", { name: nav }).last().click();
    } else {
      await page.getByRole("button", { name: "Mais" }).last().click();
      await page.waitForTimeout(250);
      await page.getByRole("button", { name: nav }).last().click();
    }
    await page.waitForTimeout(500);
  }
  const scrollTo = async (page, id, extra = 0) => {
    await page.evaluate(
      ([target, delta]) => {
        const el = document.querySelector(target);
        window.scrollTo(
          0,
          el.getBoundingClientRect().top + scrollY - 80 + delta,
        );
      },
      [id, extra],
    );
  };
  const shots = [
    ["landing", 1440, 900, null, null],
    [
      "landing-quadro",
      1440,
      900,
      null,
      async (page) => {
        await scrollTo(page, "#percurso");
        await page.waitForTimeout(3600);
      },
    ],
    [
      "landing-prova",
      1440,
      900,
      null,
      async (page) => {
        await scrollTo(page, "#prova");
        await page.getByRole("tab", { name: /Contrato/ }).click();
        await page.waitForTimeout(900);
      },
    ],
    [
      "landing-galeria",
      1440,
      900,
      null,
      async (page) => {
        await scrollTo(page, ".gallery", -40);
        await page.waitForTimeout(1200);
      },
    ],
    [
      "login",
      1440,
      900,
      null,
      async (page) => {
        await page.getByRole("button", { name: "Entrar" }).click();
        await page.waitForTimeout(400);
      },
    ],
    ["inicio", 1440, 900, "Início", null],
    ["imoveis", 1440, 900, "Imóveis", null],
    [
      "contratos",
      1440,
      900,
      "Contratos",
      async (page) => {
        await page.locator("tbody tr").first().click();
        await page.waitForTimeout(500);
      },
    ],
    ["alugueis", 1440, 900, "Aluguéis", null],
    ["repasses", 1440, 900, "Repasses", null],
    [
      "vistorias",
      1440,
      900,
      "Vistorias",
      async (page) => {
        await page.locator("tbody tr").first().click();
        await page.waitForTimeout(500);
      },
    ],
    ["funil", 1440, 900, "Funil", null],
    ["relatorio", 1440, 900, "Relatório", null],
    ["landing", 390, 844, null, null],
    [
      "landing-prova",
      390,
      844,
      null,
      async (page) => {
        await scrollTo(page, "#prova");
        await page.waitForTimeout(900);
      },
    ],
    [
      "login",
      390,
      844,
      null,
      async (page) => {
        await page.getByRole("button", { name: "Entrar" }).click();
        await page.waitForTimeout(400);
      },
    ],
    ["inicio", 390, 844, "Início", null],
    ["imoveis", 390, 844, "Imóveis", null],
    ["alugueis", 390, 844, "Aluguéis", null],
    ["inicio", 1024, 768, "Início", null],
  ];
  for (const [name, width, height, nav, extra] of shots) {
    const context = await browser.newContext({ viewport: { width, height } });
    if (nav) {
      const [pair] = cookie.split("=");
      await context.addCookies([
        { name: pair, value: cookie.slice(pair.length + 1), url: BASE },
      ]);
    }
    const page = await context.newPage();
    await page.goto(BASE);
    await page.waitForTimeout(900);
    if (nav) await navigate(page, nav, width);
    if (extra) await extra(page);
    await page.screenshot({ path: `capturas/${name}-${width}.png` });
    process.stdout.write(`capturas/${name}-${width}.png\n`);
    await context.close();
  }
  await browser.close();
} finally {
  server.kill();
}
