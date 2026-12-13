import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL, avatar TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'pt-BR', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
  logo TEXT NOT NULL DEFAULT '', document TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'essencial',
  admin_fee_bp INTEGER NOT NULL DEFAULT 1000,
  fine_bp INTEGER NOT NULL DEFAULT 200, interest_bp INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, company_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, used_at TEXT);
CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, kind TEXT NOT NULL,
  name TEXT NOT NULL, document TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  photo TEXT NOT NULL DEFAULT '', pix_key TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, code TEXT NOT NULL,
  title TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'apartamento',
  address TEXT NOT NULL DEFAULT '', neighborhood TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT '',
  zip TEXT NOT NULL DEFAULT '', bedrooms INTEGER NOT NULL DEFAULT 0,
  bathrooms INTEGER NOT NULL DEFAULT 0, parking INTEGER NOT NULL DEFAULT 0,
  area_m2 INTEGER NOT NULL DEFAULT 0, rent_cents INTEGER NOT NULL DEFAULT 0,
  condo_fee_cents INTEGER NOT NULL DEFAULT 0, iptu_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'available', owner_id TEXT,
  photo TEXT NOT NULL DEFAULT '', features TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '', vacant_since TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, UNIQUE(company_id, code));
CREATE TABLE IF NOT EXISTS contracts (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, property_id TEXT NOT NULL,
  owner_id TEXT NOT NULL, tenant_id TEXT NOT NULL,
  start_date TEXT NOT NULL, end_date TEXT NOT NULL,
  rent_cents INTEGER NOT NULL, due_day INTEGER NOT NULL DEFAULT 10,
  index_kind TEXT NOT NULL DEFAULT 'igpm', readjust_month INTEGER NOT NULL DEFAULT 1,
  admin_fee_bp INTEGER NOT NULL DEFAULT 1000,
  guarantee TEXT NOT NULL DEFAULT 'fiador', deposit_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active', notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS contract_adjustments (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, contract_id TEXT NOT NULL,
  index_kind TEXT NOT NULL, percent_bp INTEGER NOT NULL,
  old_rent_cents INTEGER NOT NULL, new_rent_cents INTEGER NOT NULL,
  applied_on TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rent_charges (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, contract_id TEXT NOT NULL,
  competence TEXT NOT NULL, rent_cents INTEGER NOT NULL,
  condo_fee_cents INTEGER NOT NULL DEFAULT 0, iptu_cents INTEGER NOT NULL DEFAULT 0,
  amount_cents INTEGER NOT NULL, due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', paid_cents INTEGER NOT NULL DEFAULT 0,
  paid_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
  UNIQUE(contract_id, competence));
CREATE TABLE IF NOT EXISTS rent_payments (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, rent_charge_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL, method TEXT NOT NULL DEFAULT 'manual',
  paid_at TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS payouts (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, contract_id TEXT NOT NULL,
  owner_id TEXT NOT NULL, competence TEXT NOT NULL,
  gross_cents INTEGER NOT NULL, admin_fee_bp INTEGER NOT NULL,
  admin_fee_cents INTEGER NOT NULL, deductions_cents INTEGER NOT NULL DEFAULT 0,
  net_cents INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  paid_at TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, UNIQUE(contract_id, competence));
CREATE TABLE IF NOT EXISTS inspections (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, property_id TEXT NOT NULL,
  contract_id TEXT, kind TEXT NOT NULL DEFAULT 'entry',
  held_on TEXT NOT NULL, inspector TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft', photo TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS inspection_items (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, inspection_id TEXT NOT NULL,
  room TEXT NOT NULL, item TEXT NOT NULL,
  condition TEXT NOT NULL DEFAULT 'ok', photo TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, property_id TEXT NOT NULL,
  title TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'geral',
  priority TEXT NOT NULL DEFAULT 'normal', status TEXT NOT NULL DEFAULT 'open',
  responsible TEXT NOT NULL DEFAULT 'agency', cost_cents INTEGER NOT NULL DEFAULT 0,
  photo TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
  opened_on TEXT NOT NULL, done_on TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, property_id TEXT,
  name TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  photo TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'new', notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS visits (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, lead_id TEXT NOT NULL,
  property_id TEXT NOT NULL, visit_on TEXT NOT NULL, visit_time TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled', notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS proposals (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, lead_id TEXT NOT NULL,
  property_id TEXT NOT NULL, rent_offer_cents INTEGER NOT NULL,
  guarantee TEXT NOT NULL DEFAULT 'fiador', status TEXT NOT NULL DEFAULT 'sent',
  valid_until TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS charges (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, purpose TEXT NOT NULL,
  ref_id TEXT NOT NULL, provider TEXT NOT NULL, method TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending', amount_cents INTEGER NOT NULL,
  installments INTEGER NOT NULL DEFAULT 1, checkout_url TEXT NOT NULL DEFAULT '',
  pix_code TEXT NOT NULL DEFAULT '', external_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, paid_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY, provider TEXT NOT NULL, event_id TEXT NOT NULL,
  created_at TEXT NOT NULL, UNIQUE(provider, event_id));
CREATE INDEX IF NOT EXISTS idx_properties_company ON properties(company_id, status);
CREATE INDEX IF NOT EXISTS idx_contracts_company ON contracts(company_id, status);
CREATE INDEX IF NOT EXISTS idx_rent_company ON rent_charges(company_id, competence, status);
CREATE INDEX IF NOT EXISTS idx_payouts_company ON payouts(company_id, competence, status);
CREATE INDEX IF NOT EXISTS idx_charges_ref ON charges(company_id, purpose, ref_id);
`;

export class Db {
  private sqlite: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:")
      mkdirSync(dirname(path) || ".", { recursive: true });
    this.sqlite = new DatabaseSync(path);
    this.sqlite.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    this.sqlite.exec(SCHEMA);
  }
  run(sql: string, ...params: (string | number | null)[]): void {
    this.sqlite.prepare(sql).run(...params);
  }
  get<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
    return this.sqlite.prepare(sql).get(...params) as T | undefined;
  }
  all<T>(sql: string, ...params: (string | number | null)[]): T[] {
    return this.sqlite.prepare(sql).all(...params) as T[];
  }
  tx(fn: () => void): void {
    this.sqlite.exec("BEGIN");
    try {
      fn();
      this.sqlite.exec("COMMIT");
    } catch (err) {
      this.sqlite.exec("ROLLBACK");
      throw err;
    }
  }
  close(): void {
    this.sqlite.close();
  }
}
