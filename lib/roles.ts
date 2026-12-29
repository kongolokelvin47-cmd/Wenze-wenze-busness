// lib/roles.ts — Règles métier des 4 types de comptes & 3 marchés WENZE WENZE

export type TypeCompte = "acheteur" | "detail" | "grossiste" | "prestataire";
export type RoleSysteme = "dg" | "superviseur" | "ambassadeur" | "boutique" | "client";
export type CategorieBoutique = "vente-detail" | "vente-gros" | "prestataire-service";

export const TYPES_COMPTE_META: Record<
  TypeCompte,
  {
    id: TypeCompte;
    label: string;
    titreCourt: string;
    icon: string;
    categorieBoutique: CategorieBoutique | null;
    estPro: boolean;
  }
> = {
  acheteur: {
    id: "acheteur",
    label: "Acheteur",
    titreCourt: "Acheteur",
    icon: "🛒",
    categorieBoutique: null,
    estPro: false,
  },
  detail: {
    id: "detail",
    label: "Vendeur en détail",
    titreCourt: "Détail",
    icon: "🛍️",
    categorieBoutique: "vente-detail",
    estPro: true,
  },
  grossiste: {
    id: "grossiste",
    label: "Grossiste et autres",
    titreCourt: "Gros & Autres",
    icon: "🏭",
    categorieBoutique: "vente-gros",
    estPro: true,
  },
  prestataire: {
    id: "prestataire",
    label: "Prestataire de service",
    titreCourt: "Prestataire",
    icon: "🛠️",
    categorieBoutique: "prestataire-service",
    estPro: true,
  },
};

export const CATEGORIES_BOUTIQUES: Array<{
  id: CategorieBoutique;
  label: string;
  icon: string;
}> = [
  { id: "vente-detail", label: "Vente en détail", icon: "🛍️" },
  { id: "vente-gros", label: "Vente en gros et autres", icon: "🏭" },
  { id: "prestataire-service", label: "Prestataire de service", icon: "🛠️" },
];

export function normalizeTypeCompte(raw?: string | null): TypeCompte {
  const val = String(raw || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (val.includes("gros")) return "grossiste";
  if (val.includes("prestataire") || val.includes("service")) return "prestataire";
  if (val.includes("detail") || val.includes("vendeur") || val.includes("boutique")) {
    return "detail";
  }
  return "acheteur";
}

export function peutVoirOffresGros(
  typeCompte: TypeCompte,
  roleSysteme?: string | null
): boolean {
  if (roleSysteme === "dg") return true;
  return typeCompte === "detail" || typeCompte === "grossiste";
}
