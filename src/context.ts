import type { Context, Hono } from "hono";
import type { Db } from "./db.js";
import type { Mailer } from "./mail.js";
import type { FetchFn, PaymentEnv } from "./payments.js";
import { HttpError } from "./util.js";

export interface AppDeps {
  db: Db;
  mailer: Mailer;
  paymentEnv: PaymentEnv;
  fetchFn: FetchFn;
  staticDir?: string;
  stripeWebhookSecret?: string;
  mpWebhookSecret?: string;
}
export interface SessionUser {
  userId: string;
  companyId: string;
  name: string;
  email: string;
  companyName: string;
  plan: string;
}
export type App = Hono<{
  Variables: { deps: AppDeps; session: SessionUser };
}>;
export type Ctx = Context<{
  Variables: { deps: AppDeps; session: SessionUser };
}>;
export const deps = (c: Ctx): AppDeps => c.get("deps");
export const session = (c: Ctx): SessionUser => c.get("session");

export function param(c: Ctx, name: string): string {
  return c.req.param(name) ?? "";
}
export async function body<T>(c: Ctx): Promise<T> {
  try {
    return (await c.req.json()) as T;
  } catch {
    throw new HttpError(400, "Eu não entendi os dados enviados.");
  }
}
export function requireText(value: unknown, label: string, max = 200): string {
  if (typeof value !== "string" || value.trim().length === 0)
    throw new HttpError(400, `Eu preciso de ${label}.`);
  return value.trim().slice(0, max);
}
export function optionalText(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
export function requireInt(
  value: unknown,
  label: string,
  min: number,
  max: number,
): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  )
    throw new HttpError(400, `Eu preciso de ${label} entre ${min} e ${max}.`);
  return value;
}
export function optionalInt(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || value === null || value === "") return fallback;
  return requireInt(value, "um número válido", min, max);
}
export function requireChoice(
  value: unknown,
  label: string,
  choices: string[],
): string {
  if (typeof value !== "string" || !choices.includes(value))
    throw new HttpError(400, `Eu preciso de ${label} válido.`);
  return value;
}
export function companyRules(c: Ctx): {
  fineBp: number;
  interestBp: number;
  adminFeeBp: number;
} {
  const row = deps(c).db.get<{
    fineBp: number;
    interestBp: number;
    adminFeeBp: number;
  }>(
    `SELECT fine_bp AS fineBp, interest_bp AS interestBp,
     admin_fee_bp AS adminFeeBp FROM companies WHERE id = ?`,
    session(c).companyId,
  );
  return row ?? { fineBp: 200, interestBp: 100, adminFeeBp: 1000 };
}
export function ownRow<T>(
  c: Ctx,
  table: string,
  cols: string,
  rowId: string,
  label: string,
): T {
  const row = deps(c).db.get<T>(
    `SELECT ${cols} FROM ${table} WHERE id = ? AND company_id = ?`,
    rowId,
    session(c).companyId,
  );
  if (!row) throw new HttpError(404, `Eu não encontrei ${label}.`);
  return row;
}
