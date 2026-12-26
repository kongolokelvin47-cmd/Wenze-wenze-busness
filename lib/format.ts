// lib/format.ts — Formatage monétaire CDF / USD et liens WhatsApp

export function formatCDF(montantUSD: number, tauxCDF = 2850): string {
  const cdf = Math.round(Number(montantUSD || 0) * Number(tauxCDF || 2850));
  return `${cdf.toLocaleString("fr-FR")} CDF`;
}

export function formatUSD(montantUSD: number): string {
  return `${Number(montantUSD || 0).toLocaleString("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} $`;
}

export function buildWhatsAppUrl(telephone?: string | null, message = ""): string | null {
  const digits = String(telephone || "").replace(/[^0-9]/g, "").replace(/^0+/, "");
  if (!digits) return null;
  const full = digits.startsWith("243") ? digits : `243${digits}`;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}
