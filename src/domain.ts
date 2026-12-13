import { diffDays, HttpError } from "./util.js";

export interface Plan {
  id: string;
  name: string;
  priceCents: number;
  maxProperties: number;
  maxContracts: number;
}
export const PLANS: Plan[] = [
  {
    id: "essencial",
    name: "Essencial",
    priceCents: 14900,
    maxProperties: 25,
    maxContracts: 30,
  },
  {
    id: "profissional",
    name: "Profissional",
    priceCents: 34900,
    maxProperties: 120,
    maxContracts: 150,
  },
  {
    id: "carteira",
    name: "Carteira",
    priceCents: 74900,
    maxProperties: 500,
    maxContracts: 600,
  },
];
export function planById(id: string): Plan {
  const plan = PLANS.find((p) => p.id === id);
  if (!plan) throw new HttpError(400, "Eu não conheço esse plano.");
  return plan;
}

/** Reajuste determinístico: percentual informado em pontos-base (450 = 4,50%). */
export function readjustedRent(rentCents: number, percentBp: number): number {
  if (!Number.isInteger(percentBp) || percentBp < -5000 || percentBp > 10000)
    throw new HttpError(400, "Meu percentual de reajuste vai de -50% a 100%.");
  return Math.round((rentCents * (10000 + percentBp)) / 10000);
}

export interface DueBreakdown {
  amountCents: number;
  fineCents: number;
  interestCents: number;
  totalCents: number;
  daysLate: number;
}
/** Multa única + juros de mora pro-rata die (taxa mensal em bp). */
export function dueBreakdown(
  amountCents: number,
  dueDate: string,
  asOf: string,
  rules: { fineBp: number; interestBp: number },
): DueBreakdown {
  const daysLate = Math.max(0, diffDays(dueDate, asOf));
  if (daysLate === 0)
    return {
      amountCents,
      fineCents: 0,
      interestCents: 0,
      totalCents: amountCents,
      daysLate,
    };
  const fineCents = Math.round((amountCents * rules.fineBp) / 10000);
  const interestCents = Math.round(
    (amountCents * rules.interestBp * daysLate) / (10000 * 30),
  );
  return {
    amountCents,
    fineCents,
    interestCents,
    totalCents: amountCents + fineCents + interestCents,
    daysLate,
  };
}

/** Repasse ao proprietário: recebido menos taxa de administração e descontos. */
export function payoutCalc(
  grossCents: number,
  adminFeeBp: number,
  deductionsCents: number,
): { adminFeeCents: number; netCents: number } {
  const adminFeeCents = Math.round((grossCents * adminFeeBp) / 10000);
  return {
    adminFeeCents,
    netCents: grossCents - adminFeeCents - deductionsCents,
  };
}

/** Parcelas 1-12x somando exatamente o total (resto na primeira). */
export function splitInstallments(
  totalCents: number,
  installments: number,
): number[] {
  if (!Number.isInteger(installments) || installments < 1 || installments > 12)
    throw new HttpError(400, "Eu parcelo de 1 a 12 vezes.");
  const base = Math.floor(totalCents / installments);
  const rest = totalCents - base * installments;
  return Array.from({ length: installments }, (_, i) =>
    i === 0 ? base + rest : base,
  );
}

export function occupancy(rented: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((rented / total) * 1000) / 10;
}

/** Vencimento da competência no dia do contrato, limitado ao fim do mês. */
export function dueDateFor(competence: string, dueDay: number): string {
  const [y, m] = competence.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const day = Math.min(Math.max(1, dueDay), last);
  return `${competence}-${String(day).padStart(2, "0")}`;
}
