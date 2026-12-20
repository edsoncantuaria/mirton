import { expect } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import type { Mailer } from "../src/mail.js";
import type { FetchFn, PaymentEnv } from "../src/payments.js";

const mailer: Mailer = { configured: true, async send() {} };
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
export const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";

export type TestApp = ReturnType<typeof createApp>;
export const makeApp = (): TestApp =>
  createApp({
    db: new Db(":memory:"),
    mailer,
    paymentEnv: env,
    fetchFn: fetchFail,
  });

export async function register(app: TestApp, email: string) {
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
  return (res.headers.get("set-cookie") ?? "").split(";")[0];
}
export async function login(app: TestApp, email: string) {
  const res = await app.request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "senha-forte-1" }),
  });
  expect(res.status).toBe(200);
  return (res.headers.get("set-cookie") ?? "").split(";")[0];
}
export async function raw(
  app: TestApp,
  cookie: string,
  path: string,
  method = "GET",
  payload?: unknown,
) {
  return app.request(path, {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function call<T = any>(
  app: TestApp,
  cookie: string,
  path: string,
  method = "GET",
  payload?: unknown,
) {
  const res = await raw(app, cookie, path, method, payload);
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}
