export type Locale = "pt-BR" | "en" | "es";

export function money(cents: number | string | null | undefined): string {
  const value = Number(cents ?? 0) / 100;
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}
export function parseMoney(text: string): number {
  const clean = text
    .replace(/[^\d,.-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const value = Number(clean);
  return Number.isFinite(value) ? Math.round(value * 100) : 0;
}
export function moneyInput(cents: number | string | null | undefined): string {
  return (Number(cents ?? 0) / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
export function dateBR(iso: string | number | null | undefined): string {
  const text = String(iso ?? "");
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return text || "—";
  const [y, m, d] = text.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
export function competenceLabel(competence: string): string {
  const [y, m] = competence.split("-").map(Number);
  const names = [
    "jan",
    "fev",
    "mar",
    "abr",
    "mai",
    "jun",
    "jul",
    "ago",
    "set",
    "out",
    "nov",
    "dez",
  ];
  return `${names[(m || 1) - 1]}/${y}`;
}
export function currentCompetence(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
}
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function shiftCompetence(competence: string, delta: number): string {
  const [y, m] = competence.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return date.toISOString().slice(0, 7);
}
export function initials(name: string | number | null | undefined): string {
  return String(name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
/** Mesma data um ano depois (YYYY-MM-DD), sem depender de Date mutável. */
export function plusYear(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${Number(y) + 1}-${m}-${d}`;
}
