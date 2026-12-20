import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { chromium } from "@playwright/test";

const PORT = 4187;
const BASE = `http://127.0.0.1:${PORT}`;
const DB = "/tmp/mirton-shots.db";
for (const suffix of ["", "-wal", "-shm"]) rmSync(DB + suffix, { force: true });
mkdirSync("capturas", { recursive: true });

// Foto ilustrativa gerada localmente (gradiente + janelas), sem rede externa.
function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of buf) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function photo(top, bottom, seed = 1) {
  const w = 640;
  const h = 420;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    const mix = y / h;
    for (let x = 0; x < w; x++) {
      let r = top[0] + (bottom[0] - top[0]) * mix;
      let g = top[1] + (bottom[1] - top[1]) * mix;
      let b = top[2] + (bottom[2] - top[2]) * mix;
      const building = x > 90 + seed * 30 && x < 550 - seed * 20 && y > 70;
      const windowCell =
        building && (x - 110) % 72 < 40 && (y - 95) % 64 < 34 && y > 95;
      if (building) {
        r *= 0.82;
        g *= 0.84;
        b *= 0.86;
      }
      if (windowCell) {
        r = 226;
        g = 232;
        b = 235;
      }
      if (y > h - 46) {
        r = 96;
        g = 108;
        b = 100;
      }
      const i = row + 1 + x * 3;
      raw[i] = Math.round(r);
      raw[i + 1] = Math.round(g);
      raw[i + 2] = Math.round(b);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString("base64")}`;
}
const PHOTOS = [
  photo([148, 178, 190], [86, 112, 118], 1),
  photo([190, 176, 150], [118, 104, 84], 2),
  photo([150, 164, 196], [92, 104, 132], 3),
  photo([168, 192, 168], [100, 124, 102], 4),
  photo([196, 168, 158], [130, 102, 94], 5),
  photo([158, 182, 204], [96, 118, 140], 6),
];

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
      photo: PHOTOS[owners.length],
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
      photo: PHOTOS[tenants.length + 2],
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
    photo: PHOTOS[0],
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
      photo: PHOTOS[1],
    });
  }
  await api("/api/tickets", "POST", {
    propertyId: properties[0],
    title: "Vazamento no banheiro",
    category: "hidráulica",
    priority: "high",
    responsible: "owner",
    costCents: 45000,
    photo: PHOTOS[2],
  });
  await api("/api/tickets", "POST", {
    propertyId: properties[4],
    title: "Pintura da sala",
    category: "pintura",
    priority: "normal",
    responsible: "agency",
    costCents: 180000,
    photo: PHOTOS[4],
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
      photo: PHOTOS[3],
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
  const shots = [
    ["landing", 1440, 900, null],
    ["inicio", 1440, 900, "Início"],
    ["imoveis", 1440, 900, "Imóveis"],
    ["contratos", 1440, 900, "Contratos"],
    ["alugueis", 1440, 900, "Aluguéis"],
    ["repasses", 1440, 900, "Repasses"],
    ["vistorias", 1440, 900, "Vistorias"],
    ["funil", 1440, 900, "Funil"],
    ["relatorio", 1440, 900, "Relatório"],
    ["landing", 390, 844, null],
    ["inicio", 390, 844, "Início"],
    ["imoveis", 390, 844, "Imóveis"],
    ["alugueis", 390, 844, "Aluguéis"],
    ["inicio", 768, 1024, "Início"],
    ["inicio", 1366, 768, "Início"],
  ];
  for (const [name, width, height, nav] of shots) {
    const context = await browser.newContext({ viewport: { width, height } });
    if (nav) {
      const [pair] = cookie.split("=");
      await context.addCookies([
        { name: pair, value: cookie.slice(pair.length + 1), url: BASE },
      ]);
    }
    const page = await context.newPage();
    await page.goto(BASE);
    await page.waitForTimeout(700);
    if (nav && width > 720) {
      if (
        ["Vistorias", "Manutenção", "Funil", "Relatório", "Plano"].includes(nav)
      ) {
        await page.getByRole("button", { name: "Mais" }).first().click();
        await page.waitForTimeout(300);
        await page.getByRole("menuitem", { name: nav }).click();
      } else {
        await page.getByRole("button", { name: nav }).first().click();
      }
      await page.waitForTimeout(500);
    } else if (nav && ["Início", "Imóveis", "Aluguéis"].includes(nav)) {
      const label = nav === "Aluguéis" ? "Contratos" : nav;
      await page.getByRole("button", { name: label }).last().click();
      await page.waitForTimeout(500);
      if (nav === "Aluguéis") {
        await page.getByRole("button", { name: "Mais" }).click();
        await page.waitForTimeout(300);
        await page.getByRole("button", { name: "Aluguéis" }).last().click();
        await page.waitForTimeout(500);
      }
    }
    await page.screenshot({ path: `capturas/${name}-${width}.png` });
    process.stdout.write(`capturas/${name}-${width}.png\n`);
    await context.close();
  }
  await browser.close();
} finally {
  server.kill();
}
