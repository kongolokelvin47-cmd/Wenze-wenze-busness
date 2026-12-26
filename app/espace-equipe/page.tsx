"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { formatCDF, formatUSD } from "@/lib/format";
import { BottomNav } from "../components/BottomNav";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export const dynamic = "force-dynamic";

interface BoutiqueEquipe {
  id: string;
  nom: string;
  commune: string;
  statut: string;
  est_verifiee: boolean;
  ambassadeur_id: string | null;
  superviseur_id: string | null;
}

interface CommissionEquipe {
  id: string;
  boutique_id: string;
  ambassadeur_id: string | null;
  montant_commission_usd: number;
  taux_commission_pct: number;
  statut: string;
  periode_mois: string;
  created_at: string;
}

interface MembreEquipe {
  id: string;
  nom_complet: string | null;
  telephone: string | null;
  commune: string | null;
  role: string;
}

export default function EspaceEquipePage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<string>("client");
  const [nomComplet, setNomComplet] = useState<string>("");
  const [tauxCDF, setTauxCDF] = useState<number>(2850);

  const [boutiques, setBoutiques] = useState<BoutiqueEquipe[]>([]);
  const [commissions, setCommissions] = useState<CommissionEquipe[]>([]);
  const [membres, setMembres] = useState<MembreEquipe[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    async function chargerEquipe() {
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

        if (active && cfg?.taux_cdf_usd) {
          setTauxCDF(Number(cfg.taux_cdf_usd));
        }

        if (!user) {
          if (active) setUserId(null);
          return;
        }

        if (active) setUserId(user.id);

        const { data: prof } = await supabase
          .from("profiles")
          .select("id, role, nom_complet")
          .eq("id", user.id)
          .maybeSingle();

        const roleActuel = prof?.role || "client";
        if (active) {
          setRole(roleActuel);
          setNomComplet(prof?.nom_complet || "");
        }

        if (roleActuel === "ambassadeur") {
          const [{ data: btqs }, { data: comms }] = await Promise.all([
            supabase
              .from("boutiques")
              .select("id, nom, commune, statut, est_verifiee, ambassadeur_id, superviseur_id")
              .eq("ambassadeur_id", user.id)
              .order("created_at", { ascending: false }),
            supabase
              .from("commissions_ambassadeurs")
              .select(
                "id, boutique_id, ambassadeur_id, montant_commission_usd, taux_commission_pct, statut, periode_mois, created_at"
              )
              .eq("ambassadeur_id", user.id)
              .order("created_at", { ascending: false }),
          ]);

          if (!active) return;
          setBoutiques((btqs as BoutiqueEquipe[]) || []);
          setCommissions((comms as CommissionEquipe[]) || []);
        } else if (roleActuel === "superviseur") {
          const [{ data: btqs }, { data: comms }, { data: amb }] = await Promise.all([
            supabase
              .from("boutiques")
              .select("id, nom, commune, statut, est_verifiee, ambassadeur_id, superviseur_id")
              .eq("superviseur_id", user.id)
              .order("created_at", { ascending: false }),
            supabase
              .from("commissions_ambassadeurs")
              .select(
                "id, boutique_id, ambassadeur_id, montant_commission_usd, taux_commission_pct, statut, periode_mois, created_at"
              )
              .eq("superviseur_id", user.id)
              .order("created_at", { ascending: false }),
            supabase
              .from("profiles")
              .select("id, nom_complet, telephone, commune, role")
              .eq("superviseur_id", user.id),
          ]);

          if (!active) return;
          setBoutiques((btqs as BoutiqueEquipe[]) || []);
          setCommissions((comms as CommissionEquipe[]) || []);
          setMembres((amb as MembreEquipe[]) || []);
        } else if (roleActuel === "dg") {
          const [{ data: btqs }, { data: comms }, { data: eq }] = await Promise.all([
            supabase
              .from("boutiques")
              .select("id, nom, commune, statut, est_verifiee, ambassadeur_id, superviseur_id")
              .order("created_at", { ascending: false })
              .limit(50),
            supabase
              .from("commissions_ambassadeurs")
              .select(
                "id, boutique_id, ambassadeur_id, montant_commission_usd, taux_commission_pct, statut, periode_mois, created_at"
              )
              .order("created_at", { ascending: false })
              .limit(50),
            supabase
              .from("profiles")
              .select("id, nom_complet, telephone, commune, role")
              .in("role", ["superviseur", "ambassadeur"]),
          ]);

          if (!active) return;
          setBoutiques((btqs as BoutiqueEquipe[]) || []);
          setCommissions((comms as CommissionEquipe[]) || []);
          setMembres((eq as MembreEquipe[]) || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void chargerEquipe();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    let enAttente = 0;
    let validee = 0;
    let payee = 0;

    for (const c of commissions) {
      const val = Number(c.montant_commission_usd || 0);
      if (c.statut === "PAYEE") payee += val;
      else if (c.statut === "VALIDEE") validee += val;
      else enAttente += val;
    }

    return {
      total: enAttente + validee + payee,
      enAttente,
      validee,
      payee,
    };
  }, [commissions]);

  const copierCodeParrainage = async () => {
    if (!userId) return;
    const texte = `REF-${userId.slice(0, 8).toUpperCase()}`;
    try {
      await navigator.clipboard.writeText(texte);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] p-4 max-w-[460px] mx-auto space-y-3">
        <div className="h-28 rounded-3xl bg-white animate-pulse border border-gray-100" />
        <div className="h-44 rounded-3xl bg-white animate-pulse border border-gray-100" />
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4 pb-20">
        <div className="w-full max-w-[400px] bg-white rounded-3xl border border-gray-200 p-6 text-center space-y-3">
          <p className="text-3xl">🤝</p>
          <h1 className="font-black text-base">Espace équipe</h1>
          <p className="text-xs text-gray-500">
            Connectez-vous avec votre compte Ambassadeur ou Superviseur.
          </p>
          <Link
            href="/connexion?next=/espace-equipe"
            className="inline-block w-full py-3 rounded-xl bg-[#6C3CE0] text-white font-black text-sm"
          >
            Se connecter
          </Link>
        </div>
        <BottomNav active="compte" />
      </div>
    );
  }

  const estMembreEquipe = ["ambassadeur", "superviseur", "dg"].includes(role);

  return (
    <div className="min-h-dvh bg-[#F8F7FC] pb-24 text-gray-900">
      <div className="max-w-[460px] mx-auto px-3.5 pt-4 space-y-4">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="font-black text-lg">Espace équipe</h1>
            <p className="text-[11px] text-gray-500">
              {nomComplet || "Membre Wenze"} • Rôle :{" "}
              <span className="font-bold uppercase text-[#6C3CE0]">{role}</span>
            </p>
          </div>
          {role === "dg" ? (
            <Link
              href="/dg-prive"
              className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 text-xs font-black"
            >
              👑 DG Privé
            </Link>
          ) : (
            <Link
              href="/profil"
              className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-bold"
            >
              Profil
            </Link>
          )}
        </header>

        {!estMembreEquipe ? (
          <section className="bg-white rounded-3xl border border-gray-200 p-5 text-center space-y-2.5">
            <p className="text-2xl">🔒</p>
            <p className="font-black text-sm">Accès réservé à l&apos;équipe</p>
            <p className="text-xs text-gray-500">
              Votre compte actuel n&apos;a pas le rôle Ambassadeur, Superviseur ou DG.
            </p>
            <Link
              href="/profil"
              className="inline-block px-4 py-2 rounded-xl bg-[#6C3CE0] text-white font-bold text-xs"
            >
              Retour au profil
            </Link>
          </section>
        ) : (
          <>
            {/* Code de rattachement */}
            <section className="bg-white rounded-3xl border border-gray-100 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Identifiant terrain
                </p>
                <p className="font-black text-sm tracking-wide">
                  REF-{userId.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={copierCodeParrainage}
                className="px-3 py-2 rounded-xl bg-purple-50 text-[#6C3CE0] font-black text-xs"
              >
                {copied ? "Copié ✓" : "Copier"}
              </button>
            </section>

            {/* Résumé commissions */}
            <section className="grid grid-cols-2 gap-2.5">
              <div className="bg-white rounded-2xl border border-gray-100 p-3.5">
                <p className="text-[10px] font-bold text-gray-400">Boutiques suivies</p>
                <p className="font-black text-xl mt-0.5">{boutiques.length}</p>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 p-3.5">
                <p className="text-[10px] font-bold text-gray-400">Total commissions</p>
                <p className="font-black text-sm text-[#6C3CE0] mt-1">
                  {formatCDF(stats.total, tauxCDF)}
                </p>
                <p className="text-[10px] text-gray-500">{formatUSD(stats.total)}</p>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 p-3">
                <p className="text-[10px] font-bold text-amber-700">En attente / Validées</p>
                <p className="font-black text-xs mt-0.5">
                  {formatUSD(stats.enAttente + stats.validee)}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-gray-100 p-3">
                <p className="text-[10px] font-bold text-emerald-700">Déjà payées</p>
                <p className="font-black text-xs mt-0.5">{formatUSD(stats.payee)}</p>
              </div>
            </section>

            {/* Membres rattachés (Superviseur / DG) */}
            {membres.length > 0 && (
              <section className="bg-white rounded-3xl border border-gray-100 p-4 space-y-2.5">
                <h2 className="font-black text-xs uppercase tracking-wide text-gray-500">
                  Équipe rattachée ({membres.length})
                </h2>
                <div className="space-y-2">
                  {membres.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between text-xs border-b border-gray-50 pb-2 last:border-b-0 last:pb-0"
                    >
                      <div>
                        <p className="font-bold">{m.nom_complet || "Sans nom"}</p>
                        <p className="text-[10px] text-gray-400">
                          {m.commune || "Kinshasa"} • {m.role}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-gray-600">
                        {m.telephone || "—"}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Boutiques affiliées */}
            <section className="bg-white rounded-3xl border border-gray-100 p-4 space-y-2.5">
              <h2 className="font-black text-xs uppercase tracking-wide text-gray-500">
                Boutiques affiliées ({boutiques.length})
              </h2>
              {boutiques.length === 0 ? (
                <p className="text-xs text-gray-400">Aucune boutique rattachée.</p>
              ) : (
                <div className="space-y-2">
                  {boutiques.map((b) => (
                    <Link
                      key={b.id}
                      href={`/boutique/${b.id}`}
                      className="flex items-center justify-between text-xs border border-gray-100 rounded-2xl p-3"
                    >
                      <div>
                        <p className="font-black">
                          {b.nom} {b.est_verifiee ? "✓" : ""}
                        </p>
                        <p className="text-[10px] text-gray-500">📍 {b.commune}</p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-purple-50 text-[#6C3CE0]">
                        {b.statut}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Commissions récentes */}
            <section className="bg-white rounded-3xl border border-gray-100 p-4 space-y-2.5">
              <h2 className="font-black text-xs uppercase tracking-wide text-gray-500">
                Commissions ({commissions.length})
              </h2>
              {commissions.length === 0 ? (
                <p className="text-xs text-gray-400">Aucune commission enregistrée.</p>
              ) : (
                <div className="space-y-2">
                  {commissions.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between text-xs border-b border-gray-50 pb-2 last:border-b-0 last:pb-0"
                    >
                      <div>
                        <p className="font-bold">
                          Période {c.periode_mois} ({c.taux_commission_pct}%)
                        </p>
                        <p className="text-[10px] text-gray-400">
                          {new Date(c.created_at).toLocaleDateString("fr-FR")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-[#6C3CE0]">
                          {formatCDF(c.montant_commission_usd, tauxCDF)}
                        </p>
                        <span className="text-[10px] font-bold text-gray-600">
                          {c.statut}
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
