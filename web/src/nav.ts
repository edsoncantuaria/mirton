import {
  ArrowRightLeft,
  Banknote,
  Building2,
  ChartColumn,
  ClipboardCheck,
  CreditCard,
  FileText,
  Funnel,
  House,
  Users,
  Wrench,
} from "lucide-svelte";

export type Section =
  | "home"
  | "properties"
  | "people"
  | "contracts"
  | "rent"
  | "payouts"
  | "inspections"
  | "tickets"
  | "funnel"
  | "report"
  | "plan";
export const NAV: { id: Section; label: string; icon: typeof House }[] = [
  { id: "home", label: "Início", icon: House },
  { id: "properties", label: "Imóveis", icon: Building2 },
  { id: "people", label: "Pessoas", icon: Users },
  { id: "contracts", label: "Contratos", icon: FileText },
  { id: "rent", label: "Aluguéis", icon: Banknote },
  { id: "payouts", label: "Repasses", icon: ArrowRightLeft },
  { id: "inspections", label: "Vistorias", icon: ClipboardCheck },
  { id: "tickets", label: "Manutenção", icon: Wrench },
  { id: "funnel", label: "Funil", icon: Funnel },
  { id: "report", label: "Relatório", icon: ChartColumn },
  { id: "plan", label: "Plano", icon: CreditCard },
];

export const PRIMARY_NAV = NAV.slice(0, 6);
export const MORE_NAV = NAV.slice(6);
