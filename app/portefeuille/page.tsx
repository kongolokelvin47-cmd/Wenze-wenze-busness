"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { formatCDF, formatUSD } from "@/lib/format";
import { BottomNav } from "../components/BottomNav";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export const dynamic = "force-dynamic";

const FORMULES_VISIBILITE = [
  {
    id: "BOOSTER_7J",
    titre: "Boost 7 jours",
    description: "Mise en tête sur l'accueil et la recherche à Kinshasa.",
    montantUSD: 5,
    dureeJours: 7,
  },
  {
    id: "VISIBILITE_PRO_30J",
    titre: "Boutique Pro 30 jours",
    description: "Badge vérifié, priorité dans les recommandations et Wenze Vidéo.",
    montantUSD: 15,
    dureeJours: 30,
  },
  {
    id: "FLASH_PACK_30J",
    titre: "Pack Ventes Flash + Gros",
    description: "Visibilité renforcée sur les offres flash et le marché B2B.",
    montantUSD: 30,
    dureeJours: 30,
  },
] as const;

interface BoutiqueRow {
  id: string;
  nom: string;
  commune: string;
  ambassadeur_id: string | null;
}

interface AbonnementRow {
  id: string;
  formule: string;
  montant_usd: number;
  montant_cdf: number;
  statut: string;
  expire_at: string | null;
  created_at: string;
}

export default function PortefeuilleVisibilitePage() {
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const [userId, setUserId] = useState<string | null>(null);
  const [tauxCDF, setTauxCDF] = useState(2850);
  const [boutique, setBoutique] = useState<BoutiqueRow | null>(null);
  const [abonnements, setAbonnements] = useState<AbonnementRow[]>([]);
  const [referencePaiement, setReferencePaiement] = useState("");
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");

  async function chargerDonnees() {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { data: cfg } = await supabase
        .from("config_plateforme")
        .select("taux_cdf_usd")
        .eq("id", 1)
        .maybeSingle();

      if (cfg?.taux_cdf_usd) setTauxCDF(Number(cfg.taux_cdf_usd));

      if (!user) {
        setUserId(null);
        return;
      }

      setUserId(user.id);

      const { data: btq } = await supabase
        .from("boutiques")
        .select("id, nom, commune, ambassadeur_id")
        .eq("owner_id", user.id)
        .maybeSingle();

      setBoutique(btq || null);

      if (btq?.id) {
        const { data: abos } = await supabase
          .from("abonnements_visibilite")
          .select("id, formule, montant_usd, montant_cdf, statut, expire_at, created_at")
          .eq("boutique_id", btq.id)
          .order("created_at", { ascending: false })
          .limit(20);

        setAbonnements((abos as AbonnementRow[]) || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void chargerDonnees();
  }, []);

  const activerFormule = async (formule: (typeof FORMULES_VISIBILITE)[number]) => {
    if (!boutique || submittingId) return;
    setSubmittingId(formule.id);
    setErreur("");
    setMessage("");

    try {
      const res = await fetch("/api/visibilite-payer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          boutiqueId: boutique.id,
          formule: formule.id,
          montantUSD: formule.montantUSD,
          dureeJours: formule.dureeJours,
          referencePaiement: referencePaiement.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible d'enregistrer la formule.");
      }

      setReferencePaiement("");
      setMessage(
        `Formule ${formule.titre} enregistrée (${data.statut || "EN_ATTENTE"}).`
      );
      await chargerDonnees();
    } catch (err: any) {
      setErreur(err?.message || "Erreur lors de l'activation.");
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] p-4 max-w-[460px] mx-auto space-y-3">
        <div className="h-28 rounded-3xl bg-white animate-pulse border border-gray-100" />
        <div className="h-48 rounded-3xl bg-white animate-pulse border border-gray-100" />
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4 pb-20">
        <div className="w-full max-w-[400px] bg-white rounded-3xl border border-gray-200 p-6 text-center space-y-3">
          <p className="text-3xl">📣</p>
          <h1 className="font-black text-base">Connexion requise</h1>
          <p className="text-xs text-gray-500">
            Connectez-vous pour gérer la visibilité et les abonnements de votre boutique.
          </p>
          <Link
            href="/connexion?next=/portefeuille"
            className="inline-block w-full py-3 rounded-xl bg-[#6C3CE0] text-white font-black text-sm"
          >
            Se connecter
          </Link>
        </div>
        <BottomNav active="compte" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#F8F7FC] pb-24 text-gray-900">
      <div className="max-w-[460px] mx-auto px-3.5 pt-4 space-y-4">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="font-black text-lg">Visibilité & Abonnements</h1>
            <p className="text-[11px] text-gray-500">
              0 % de commission sur vos ventes • Taux : 1 $ = {tauxCDF.toLocaleString("fr-FR")} CDF
            </p>
          </div>
          <Link
            href="/profil"
            className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-bold"
          >
            Profil
          </Link>
        </header>

        {!boutique ? (
          <section className="bg-white rounded-3xl border border-gray-200 p-5 text-center space-y-2.5">
            <p className="text-2xl">🏪</p>
            <p className="font-black text-sm">Aucune boutique active</p>
            <p className="text-xs text-gray-500">
              Passez votre compte en Vendeur en détail, Grossiste ou Prestataire pour activer une formule.
            </p>
            <Link
              href="/profil"
              className="inline-block px-4 py-2 rounded-xl bg-[#6C3CE0] text-white font-bold text-xs"
            >
              Créer ma boutique
            </Link>
          </section>
        ) : (
          <>
            <section className="bg-white rounded-3xl border border-gray-100 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-black text-sm">{boutique.nom}</p>
                  <p className="text-[11px] text-gray-500">📍 {boutique.commune}</p>
                </div>
                <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-purple-50 text-[#6C3CE0]">
                  {boutique.ambassadeur_id ? "Réseau Ambassadeur" : "Direct"}
                </span>
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-700">
                  Référence Mobile Money / reçu (optionnel)
                </label>
                <input
                  type="text"
                  value={referencePaiement}
                  onChange={(e) => setReferencePaiement(e.target.value)}
                  placeholder="Ex. MPESA-984321"
                  className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-[#6C3CE0]"
                />
              </div>
            </section>

            {erreur && (
              <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-2xl p-3">
                {erreur}
              </p>
            )}
            {message && (
              <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
                {message}
              </p>
            )}

            <section className="space-y-2.5">
              {FORMULES_VISIBILITE.map((f) => (
                <div
                  key={f.id}
                  className="bg-white rounded-3xl border border-gray-100 p-4 flex items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-black text-sm">{f.titre}</p>
                    <p className="text-[11px] text-gray-500">{f.description}</p>
                    <p className="font-black text-xs text-[#6C3CE0] pt-1">
                      {formatCDF(f.montantUSD, tauxCDF)} • {formatUSD(f.montantUSD)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submittingId === f.id}
                    onClick={() => activerFormule(f)}
                    className="px-3.5 py-2.5 rounded-xl bg-[#6C3CE0] text-white font-black text-xs shrink-0 disabled:opacity-50"
                  >
                    {submittingId === f.id ? "..." : "Choisir"}
                  </button>
                </div>
              ))}
            </section>

            <section className="bg-white rounded-3xl border border-gray-100 p-4 space-y-2.5">
              <h2 className="font-black text-xs uppercase tracking-wide text-gray-500">
                Historique visibilité
              </h2>
              {abonnements.length === 0 ? (
                <p className="text-xs text-gray-400">Aucun abonnement enregistré.</p>
              ) : (
                <div className="space-y-2">
                  {abonnements.map((ab) => (
                    <div
                      key={ab.id}
                      className="flex items-center justify-between text-xs border-b border-gray-50 pb-2 last:border-b-0 last:pb-0"
                    >
                      <div>
                        <p className="font-bold">{ab.formule}</p>
                        <p className="text-[10px] text-gray-400">
                          {new Date(ab.created_at).toLocaleDateString("fr-FR")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-gray-900">
                          {Number(ab.montant_cdf || 0).toLocaleString("fr-FR")} CDF
                        </p>
                        <span className="text-[10px] font-bold text-[#6C3CE0]">
                          {ab.statut}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <BottomNav active="compte" />
    </div>
  );
}
