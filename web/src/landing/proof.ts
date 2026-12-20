/** Espelho das regras de src/domain.ts (a paridade é coberta por teste). */
export const ADMIN_FEE_BP = 1000;
export const READJUST_BP = 450;
export const CONDO_CENTS = 45000;
export const IPTU_CENTS = 12000;
export const INSTALLMENTS = 3;

export function readjusted(rentCents: number, percentBp: number): number {
  return Math.round(rentCents * (1 + percentBp / 10000));
}
export function installments(total: number, count: number): number[] {
  const base = Math.floor(total / count);
  const rest = total - base * count;
  return Array.from({ length: count }, (_, i) =>
    i === 0 ? base + rest : base,
  );
}
export interface Proof {
  rent: number;
  monthly: number;
  newRent: number;
  charge: number;
  parts: number[];
  received: number;
  fee: number;
  payout: number;
}
/** Percurso do imóvel: aluguel -> reajuste -> cobrança em 3x -> repasse. */
export function walk(rentCents: number): Proof {
  const rent = Math.max(0, Math.round(rentCents));
  const newRent = readjusted(rent, READJUST_BP);
  const charge = newRent + CONDO_CENTS + IPTU_CENTS;
  const parts = installments(charge, INSTALLMENTS);
  const received = parts[0] + parts[1];
  const gross = Math.min(received, newRent);
  const fee = Math.round((gross * ADMIN_FEE_BP) / 10000);
  return {
    rent,
    monthly: rent + CONDO_CENTS + IPTU_CENTS,
    newRent,
    charge,
    parts,
    received,
    fee,
    payout: gross - fee,
  };
}
