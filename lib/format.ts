// lib/format.ts — Formatage monétaire CDF / USD et liens WhatsApp

export function formatCDF(
  montantUSD: number | string | null | undefined,
  tauxCDF: number | string | null | undefined = 2850
): string {
  const montant = Number(montantUSD);
  const taux = Number(tauxCDF);
  const safeMontant = Number.isFinite(montant) ? montant : 0;
  const safeTaux = Number.isFinite(taux) && taux > 0 ? taux : 2850;
  const cdf = Math.round(safeMontant * safeTaux);
  return `${cdf.toLocaleString("fr-FR")} CDF`;
}

export function formatUSD(
  montantUSD: number | string | null | undefined
): string {
  const montant = Number(montantUSD);
  const safeMontant = Number.isFinite(montant) ? montant : 0;
  return `${safeMontant.toLocaleString("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} $`;
}

export function buildWhatsAppUrl(
  telephone?: string | null,
  message = ""
): string | null {
  const digits = String(telephone || "")
    .replace(/[^0-9]/g, "")
    .replace(/^0+/, "");
  if (!digits) return null;
  const full = digits.startsWith("243") ? digits : `243${digits}`;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}
