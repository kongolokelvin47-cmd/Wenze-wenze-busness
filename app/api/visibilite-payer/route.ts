import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

let cachedSupabaseAdmin: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient {
  if (cachedSupabaseAdmin) return cachedSupabaseAdmin;

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Configuration Supabase manquante (URL ou SUPABASE_SERVICE_ROLE_KEY)."
    );
  }

  cachedSupabaseAdmin = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return cachedSupabaseAdmin;
}

const FORMULES_AUTORISEES: Record<
  string,
  { montantUSD: number; dureeJours: number }
> = {
  BOOSTER_7J: { montantUSD: 5, dureeJours: 7 },
  VISIBILITE_PRO_30J: { montantUSD: 15, dureeJours: 30 },
  FLASH_PACK_30J: { montantUSD: 30, dureeJours: 30 },
};

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { ok: false, error: "JSON invalide." },
        { status: 400 }
      );
    }

    const boutiqueId = String(body?.boutiqueId || "").trim();
    const formule = String(body?.formule || "").trim();
    const referencePaiement =
      String(body?.referencePaiement || "").trim() || null;

    if (!boutiqueId || !FORMULES_AUTORISEES[formule]) {
      return NextResponse.json(
        { ok: false, error: "Boutique ou formule invalide." },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { montantUSD, dureeJours } = FORMULES_AUTORISEES[formule];

    // 1. Récupérer la boutique et le taux officiel depuis Supabase
    const [{ data: boutique, error: errBtq }, { data: cfg }] =
      await Promise.all([
        supabaseAdmin
          .from("boutiques")
          .select("id, owner_id, ambassadeur_id, superviseur_id, nom")
          .eq("id", boutiqueId)
          .single(),
        supabaseAdmin
          .from("config_plateforme")
          .select("taux_cdf_usd, commission_ambassadeur_pct")
          .eq("id", 1)
          .single(),
      ]);

    if (errBtq || !boutique) {
      return NextResponse.json(
        { ok: false, error: "Boutique introuvable." },
        { status: 404 }
      );
    }

    const tauxCDF = Number(cfg?.taux_cdf_usd || 2850);
    const tauxCommissionPct = Number(cfg?.commission_ambassadeur_pct || 10);

    const now = new Date();
    const expireAt = new Date(
      now.getTime() + dureeJours * 24 * 60 * 60 * 1000
    );

    // 2. Créer l'abonnement de visibilité
    // Si vous intégrez un webhook Mobile Money, passez statut à 'EN_ATTENTE' puis 'PAYE' après confirmation.
    const { data: abo, error: errAbo } = await supabaseAdmin
      .from("abonnements_visibilite")
      .insert({
        boutique_id: boutique.id,
        owner_id: boutique.owner_id,
        ambassadeur_id: boutique.ambassadeur_id,
        formule,
        montant_usd: montantUSD,
        taux_cdf: tauxCDF,
        statut: "EN_ATTENTE",
        reference_paiement: referencePaiement,
        debut_at: now.toISOString(),
        expire_at: expireAt.toISOString(),
      })
      .select("id, statut, montant_usd, montant_cdf, expire_at")
      .single();

    if (errAbo || !abo) {
      return NextResponse.json(
        { ok: false, error: "Impossible d'enregistrer l'abonnement." },
        { status: 500 }
      );
    }

    // 3. Si la boutique est rattachée à un ambassadeur, préparer la commission (en attente de validation du paiement)
    if (boutique.ambassadeur_id) {
      const montantCommissionUSD = Number(
        ((montantUSD * tauxCommissionPct) / 100).toFixed(2)
      );
      const periodeMois = now.toISOString().slice(0, 7); // ex: "2026-12"

      const { error: errCom } = await supabaseAdmin
        .from("commissions_ambassadeurs")
        .insert({
          ambassadeur_id: boutique.ambassadeur_id,
          superviseur_id: boutique.superviseur_id,
          boutique_id: boutique.id,
          abonnement_id: abo.id,
          taux_commission_pct: tauxCommissionPct,
          montant_commission_usd: montantCommissionUSD,
          statut: "EN_ATTENTE",
          periode_mois: periodeMois,
        });

      if (errCom) {
        console.error("Erreur insertion commission ambassadeur:", errCom);
      }
    }

    return NextResponse.json({
      ok: true,
      abonnementId: abo.id,
      statut: abo.statut,
      montantUSD: abo.montant_usd,
      montantCDF: abo.montant_cdf,
      expireAt: abo.expire_at,
    });
  } catch (err) {
    console.error("Erreur /api/visibilite-payer:", err);
    return NextResponse.json(
      { ok: false, error: "Erreur interne du serveur." },
      { status: 500 }
    );
  }
}
