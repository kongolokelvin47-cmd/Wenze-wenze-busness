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

interface AbonnementDG {
  id: string;
  boutique_id: string;
  formule: string;
  montant_usd: number;
  montant_cdf: number;
  statut: string;
  reference_paiement: string | null;
  created_at: string;
  boutiques?: { nom?: string; commune?: string } | null;
}

interface CommissionDG {
  id: string;
  montant_commission_usd: number;
  statut: string;
  periode_mois: string;
}

export default function DgPrivePage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [autorise, setAutorise] = useState(false);

  const [pin, setPin] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const [tauxCDF, setTauxCDF] = useState(2850);
  const [nouveauTaux, setNouveauTaux] = useState("2850");
  const [nbBoutiques, setNbBoutiques] = useState(0);
  const [nbAnnonces, setNbAnnonces] = useState(0);
  const [abonnements, setAbonnements] = useState<AbonnementDG[]>([]);
  const [commissions, setCommissions] = useState<CommissionDG[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  async function chargerDashboard() {
    setLoadingData(true);
    try {
      const [{ data: cfg }, { count: btqCount }, { count: annCount }, { data: abos }, { data: comms }] =
        await Promise.all([
          supabase
            .from("config_plateforme")
            .select("taux_cdf_usd")
            .eq("id", 1)
            .maybeSingle(),
          supabase
            .from("boutiques")
            .select("id", { count: "exact", head: true }),
          supabase
            .from("annonces")
            .select("id", { count: "exact", head: true })
            .eq("statut", "ACTIVE"),
          supabase
            .from("abonnements_visibilite")
            .select(
              "id, boutique_id, formule, montant_usd, montant_cdf, statut, reference_paiement, created_at, boutiques(nom, commune)"
            )
            .order("created_at", { ascending: false })
            .limit(20),
          supabase
            .from("commissions_ambassadeurs")
            .select("id, montant_commission_usd, statut, periode_mois")
            .order("created_at", { ascending: false })
            .limit(50),
        ]);

      if (cfg?.taux_cdf_usd) {
        const t = Number(cfg.taux_cdf_usd);
        setTauxCDF(t);
        setNouveauTaux(String(t));
      }
      setNbBoutiques(Number(btqCount || 0));
      setNbAnnonces(Number(annCount || 0));
      setAbonnements((abos as unknown as AbonnementDG[]) || []);
      setCommissions((comms as CommissionDG[]) || []);
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function verifierSession() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          if (active) setAuthChecked(true);
          return;
        }
        const { data: prof } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        // Si le profil est déjà DG, on vérifie qu'un test de lecture/cookie est prêt
        if (active && prof?.role === "dg") {
          setAutorise(true);
          void chargerDashboard();
        }
      } finally {
        if (active) setAuthChecked(true);
      }
    }
    void verifierSession();
    return () => {
      active = false;
    };
  }, []);

  const seConnecterDG = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginLoading) return;
    setLoginLoading(true);
    setErreur("");

    try {
      const res = await fetch("/api/dg-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pin.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Authentification DG refusée.");
      }

      setAutorise(true);
      setPin("");
      await chargerDashboard();
    } catch (err: any) {
      setErreur(err?.message || "Code PIN invalide.");
    } finally {
      setLoginLoading(false);
    }
  };

  const deconnexionDG = async () => {
    await fetch("/api/dg-login", { method: "DELETE" }).catch(() => {});
    setAutorise(false);
  };

  const mettreAJourTaux = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur("");
    setMessage("");
    const parsed = Number(nouveauTaux.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed < 500) {
      setErreur("Entrez un taux CDF / USD valide.");
      return;
    }

    const { error } = await supabase
      .from("config_plateforme")
      .update({ taux_cdf_usd: parsed })
      .eq("id", 1);

    if (error) {
      setErreur(error.message || "Impossible de mettre à jour le taux.");
      return;
    }

    setTauxCDF(parsed);
    setMessage(`Taux officiel mis à jour : 1 $ = ${parsed.toLocaleString("fr-FR")} CDF.`);
  };

  const validerAbonnement = async (abo: AbonnementDG) => {
    setErreur("");
    setMessage("");

    const { error: errAbo } = await supabase
      .from("abonnements_visibilite")
      .update({ statut: "PAYE" })
      .eq("id", abo.id);

    if (errAbo) {
      setErreur(errAbo.message || "Validation impossible.");
      return;
    }

    await supabase
      .from("commissions_ambassadeurs")
      .update({ statut: "VALIDEE" })
      .eq("abonnement_id", abo.id);

    await supabase
      .from("boutiques")
      .update({ est_verifiee: true, est_visible: true })
      .eq("id", abo.boutique_id);

    setMessage(`Abonnement ${abo.formule} validé et boutique mise en avant.`);
    await chargerDashboard();
  };

  if (!authChecked) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] p-4 max-w-[460px] mx-auto">
        <div className="h-48 rounded-3xl bg-white animate-pulse border border-gray-100" />
      </div>
    );
  }

  if (!autorise) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4 pb-20">
        <form
          onSubmit={seConnecterDG}
          className="w-full max-w-[400px] bg-white rounded-3xl border border-gray-200 p-6 space-y-4"
        >
          <div className="text-center space-y-1">
            <p className="text-3xl">👑</p>
            <h1 className="font-black text-lg">Espace DG Privé</h1>
            <p className="text-xs text-gray-500">
              Vérification sécurisée du code PIN côté serveur.
            </p>
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-700">
              Code PIN DG
            </label>
            <input
              type="password"
              inputMode="numeric"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••••"
              className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2.5 text-center tracking-widest text-sm font-black outline-none focus:border-[#6C3CE0]"
            />
          </div>

          {erreur && (
            <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
              {erreur}
            </p>
          )}

          <button
            type="submit"
            disabled={loginLoading}
            className="w-full py-3 rounded-xl bg-[#6C3CE0] text-white font-black text-sm disabled:opacity-50"
          >
            {loginLoading ? "Vérification..." : "Déverrouiller l'espace DG"}
          </button>

          <Link
            href="/"
            className="block text-center text-xs font-bold text-gray-500"
          >
            Retour à l&apos;accueil
          </Link>
        </form>
        <BottomNav active="compte" />
      </div>
    );
  }

  const totalCommissionsUSD = commissions.reduce(
    (sum, c) => sum + Number(c.montant_commission_usd || 0),
    0
  );

  return (
    <div className="min-h-dvh bg-[#F8F7FC] pb-24 text-gray-900">
      <div className="max-w-[460px] mx-auto px-3.5 pt-4 space-y-4">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="font-black text-lg">Direction Générale</h1>
            <p className="text-[11px] text-gray-500">
              0 % commission vente • Revenus pub &amp; abonnements
            </p>
          </div>
          <button
            type="button"
            onClick={deconnexionDG}
            className="px-3 py-1.5 rounded-full bg-gray-900 text-white text-xs font-bold"
          >
            Verrouiller
          </button>
        </header>

        {/* Indicateurs */}
        <section className="grid grid-cols-3 gap-2">
          <div className="bg-white rounded-2xl border border-gray-100 p-3">
            <p className="text-[10px] text-gray-400 font-bold">Boutiques</p>
            <p className="font-black text-base">{nbBoutiques}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-3">
            <p className="text-[10px] text-gray-400 font-bold">Annonces</p>
            <p className="font-black text-base">{nbAnnonces}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-3">
            <p className="text-[10px] text-gray-400 font-bold">Comm. amb.</p>
            <p className="font-black text-sm text-[#6C3CE0]">
              {formatUSD(totalCommissionsUSD)}
            </p>
          </div>
        </section>

        {/* Taux CDF / USD */}
        <form
          onSubmit={mettreAJourTaux}
          className="bg-white rounded-3xl border border-gray-100 p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <p className="font-black text-xs">Taux officiel CDF / USD</p>
            <span className="text-[11px] font-bold text-gray-500">
              Actuel : {tauxCDF.toLocaleString("fr-FR")} CDF
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              step="1"
              value={nouveauTaux}
              onChange={(e) => setNouveauTaux(e.target.value)}
              className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-[#6C3CE0]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#6C3CE0] text-white font-black text-xs"
            >
              Mettre à jour
            </button>
          </div>
        </form>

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

        {/* Abonnements de visibilité */}
        <section className="bg-white rounded-3xl border border-gray-100 p-4 space-y-3">
          <h2 className="font-black text-xs uppercase tracking-wide text-gray-500">
            Abonnements visibilité ({loadingData ? "..." : abonnements.length})
          </h2>

          {abonnements.length === 0 ? (
            <p className="text-xs text-gray-400">Aucun abonnement enregistré.</p>
          ) : (
            <div className="space-y-2.5">
              {abonnements.map((abo) => (
                <div
                  key={abo.id}
                  className="border border-gray-100 rounded-2xl p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-black text-xs truncate">
                      {abo.boutiques?.nom || "Boutique"} • {abo.formule}
                    </p>
                    <p className="text-[10px] text-gray-500">
                      {formatCDF(abo.montant_usd, tauxCDF)} ({formatUSD(abo.montant_usd)})
                      {abo.reference_paiement ? ` • Réf: ${abo.reference_paiement}` : ""}
                    </p>
                  </div>

                  {abo.statut !== "PAYE" ? (
                    <button
                      type="button"
                      onClick={() => validerAbonnement(abo)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black text-[11px] shrink-0"
                    >
                      Valider
                    </button>
                  ) : (
                    <span className="text-[10px] font-black px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 shrink-0">
                      PAYÉ
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <BottomNav active="compte" />
    </div>
  );
}
