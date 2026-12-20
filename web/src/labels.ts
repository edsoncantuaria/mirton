export const opt = (pairs: [string, string][]) =>
  pairs.map(([value, label]) => ({ value, label }));

export const PROPERTY_KINDS = opt([
  ["apartamento", "Apartamento"],
  ["casa", "Casa"],
  ["comercial", "Comercial"],
  ["sala", "Sala"],
  ["galpao", "Galpão"],
  ["terreno", "Terreno"],
]);
export const PROPERTY_STATUS = opt([
  ["available", "Disponível"],
  ["rented", "Alugado"],
  ["maintenance", "Em manutenção"],
  ["inactive", "Inativo"],
]);
export const PERSON_KINDS = opt([
  ["owner", "Proprietário"],
  ["tenant", "Inquilino"],
  ["prospect", "Interessado"],
]);
export const INDEX_KINDS = opt([
  ["igpm", "IGP-M"],
  ["ipca", "IPCA"],
  ["fixed", "Percentual fixo"],
  ["none", "Sem reajuste"],
]);
export const GUARANTEES = opt([
  ["fiador", "Fiador"],
  ["seguro", "Seguro fiança"],
  ["caucao", "Caução"],
  ["titulo", "Título de capitalização"],
  ["nenhuma", "Sem garantia"],
]);
export const CONTRACT_STATUS = opt([
  ["active", "Vigente"],
  ["ended", "Encerrado"],
  ["renewed", "Renovado"],
  ["cancelled", "Cancelado"],
]);
export const labelOf = (
  options: { value: string; label: string }[],
  value: string | number | null | undefined,
) =>
  options.find((o) => o.value === String(value ?? ""))?.label ??
  String(value ?? "—");

export function statusDot(status: string): string {
  if (
    [
      "available",
      "paid",
      "done",
      "accepted",
      "approved",
      "active",
      "ok",
    ].includes(status)
  )
    return "ok";
  if (
    [
      "rented",
      "open",
      "pending",
      "scheduled",
      "sent",
      "in_progress",
      "worn",
      "draft",
    ].includes(status)
  )
    return "warn";
  if (
    [
      "overdue",
      "refused",
      "lost",
      "damaged",
      "cancelled",
      "no_show",
      "urgent",
    ].includes(status)
  )
    return "err";
  return "";
}

export function rentStatus(
  row: Record<string, string | number | null>,
  t: (s: string) => string,
): string {
  if (row.status === "paid") return t("Pago");
  if (row.status === "cancelled") return t("Cancelado");
  if (Number(row.overdue))
    return `${t("Vencido há")} ${row.daysLate} ${t("dias")}`;
  if (Number(row.paidCents) > 0) return t("Parcial");
  return t("Aberto");
}
