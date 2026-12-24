export interface Company {
  id: string;
  name: string;
  slug: string;
  logo: string;
  document: string;
  phone: string;
  address: string;
  plan: string;
  adminFeeBp: number;
  fineBp: number;
  interestBp: number;
}
export interface Me {
  user: { id: string; name: string; email: string };
  company: Company;
}
export type Row = Record<string, string | number | null>;
export type ToastLevel = "info" | "success" | "error";
export interface SearchSeed {
  section: string;
  term: string;
  nonce: number;
}
export type Notify = (
  msg: string,
  errorOrLevel?: boolean | ToastLevel,
  action?: { label: string; run: () => void },
) => void;
export interface Data {
  people: Row[];
  properties: Row[];
  contracts: Row[];
  rentCharges: Row[];
  payouts: Row[];
  inspections: (Row & { items: Row[] })[];
  tickets: Row[];
  leads: Row[];
  visits: Row[];
  proposals: Row[];
  report: Report | null;
  plans: Plan[];
  planUsage: { properties: number; contracts: number };
  charges: Row[];
}
export interface Plan {
  id: string;
  name: string;
  priceCents: number;
  maxProperties: number;
  maxContracts: number;
}
export interface Report {
  competence: string;
  asOf: string;
  properties: {
    total: number;
    rented: number;
    available: number;
    occupancyPct: number;
    avgVacancyDays: number;
  };
  rent: {
    expectedCents: number;
    receivedCents: number;
    overdueCents: number;
    overdueCount: number;
  };
  payouts: {
    pendingCents: number;
    paidCents: number;
    adminFeeCents: number;
  };
  funnel: { stage: string; n: number }[];
  tickets: { open: number; costCents: number };
  expiring: Row[];
  upcomingVisits: Row[];
}
export type FieldMask = "phone" | "document" | "cep" | "time";
export interface Field {
  key: string;
  label: string;
  type?:
    | "text"
    | "money"
    | "int"
    | "select"
    | "date"
    | "photo"
    | "textarea"
    | "percent";
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
  group?: string;
  mask?: FieldMask;
  min?: number;
  max?: number;
  placeholder?: string;
  validate?: (value: string, values: Record<string, string>) => string;
  create?: { label: string; run: () => Promise<string | void> };
}
export interface FormSpec {
  title: string;
  fields: Field[] | (() => Field[]);
  initial: Row;
  submit: (values: Record<string, string | number>) => Promise<string | void>;
  submitLabel?: string;
  onchange?: (
    key: string,
    value: string,
    set: (key: string, value: string) => void,
  ) => void;
}
