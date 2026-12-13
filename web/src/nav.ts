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
export const NAV: { id: Section; label: string; icon: string }[] = [
  { id: "home", label: "Início", icon: "M4 11l8-7 8 7v9H4z" },
  {
    id: "properties",
    label: "Imóveis",
    icon: "M5 21V5h9v16M14 10h5v11M3 21h18",
  },
  {
    id: "people",
    label: "Pessoas",
    icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  },
  {
    id: "contracts",
    label: "Contratos",
    icon: "M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6",
  },
  { id: "rent", label: "Aluguéis", icon: "M4 7h16v11H4zM4 11h16M8 15h3" },
  { id: "payouts", label: "Repasses", icon: "M4 12h13M13 6l6 6-6 6M4 5v14" },
  {
    id: "inspections",
    label: "Vistorias",
    icon: "M5 4h14v17H5zM9 9l2 2 4-4M9 16h6",
  },
  {
    id: "tickets",
    label: "Manutenção",
    icon: "M14 7a4 4 0 0 1 5-4l-3 3 1 3 3-1a4 4 0 0 1-5 5L7 21l-3-3 8-8a4 4 0 0 1 2-3z",
  },
  { id: "funnel", label: "Funil", icon: "M4 5h16l-6 7v6l-4 2v-8z" },
  { id: "report", label: "Relatório", icon: "M5 20V10M12 20V4M19 20v-7" },
  { id: "plan", label: "Plano", icon: "M4 8h16v10H4zM4 8l3-4h10l3 4" },
];

export const PRIMARY_NAV = NAV.slice(0, 6);
export const MORE_NAV = NAV.slice(6);
