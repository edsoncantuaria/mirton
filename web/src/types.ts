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
}
