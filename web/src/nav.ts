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

/** CTA primário do masthead por tela (verbo + objeto). */
export const CTA: Partial<Record<Section, string>> = {
  home: "Cadastrar um imóvel",
  properties: "Cadastrar um imóvel",
  people: "Cadastrar uma pessoa",
  contracts: "Assinar um contrato",
  rent: "Gerar os aluguéis do mês",
  payouts: "Gerar os repasses do mês",
  inspections: "Fazer uma vistoria",
  tickets: "Abrir um chamado",
  funnel: "Registrar um interessado",
  report: "Baixar o backup",
};
