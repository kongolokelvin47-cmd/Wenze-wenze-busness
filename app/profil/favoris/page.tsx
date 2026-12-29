"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeTypeCompte,
  peutVoirOffresGros,
  type TypeCompte,
} from "@/lib/roles";
import { formatCDF, formatUSD, buildWhatsAppUrl } from "@/lib/format";
import { BottomNav } from "../../components/BottomNav";

let supabaseClient: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  if (supabaseClient) return supabaseClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return null;
  }

  supabaseClient = createClient(url, anonKey);
  return supabaseClient;
}

export const dynamic = "force-dynamic";

interface FavoriAnnonce {
  id: string;
  titre: string;
  type_offre: "detail" | "gros" | "service";
  prix_usd: number;
  prix_gros_usd: number | null;
  commune: string;
  image_principale_url: string | null;
  boutiques?: {
    nom?: string;
    whatsapp?: string;
    est_verifiee?: boolean;
  } | null;
}

interface FavoriRow {
  annonce_id: string;
  created_at: string;
  annonces?: FavoriAnnonce | null;
}

export default function FavorisPage() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [tauxCDF, setTauxCDF] = useState(2850);
  const [typeCompte, setTypeCompte] = useState<TypeCompte>("acheteur");
  const [roleSysteme, setRoleSysteme] = useState<string>("client");
  const [favoris, setFavoris] = useState<FavoriRow[]>([]);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function chargerFavoris() {
      const supabase = getSupabase();
      if (!supabase) {
        if (active) setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [{ data: cfg }, { data: authData }] = await Promise.all([
          supabase
            .from("config_plateforme")
            .select("taux_cdf_usd")
            .eq("id", 1)
            .maybeSingle(),
          supabase.auth.getUser(),
        ]);

        if (active && cfg?.taux_cdf_usd) {
          setTauxCDF(Number(cfg.taux_cdf_usd));
        }

        const user = authData?.user;
        if (!user) {
          if (active) setUserId(null);
          return;
        }

        if (active) setUserId(user.id);

        const [{ data: prof }, { data: favs }] = await Promise.all([
          supabase
            .from("profiles")
            .select("role, type_compte")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("favoris")
            .select(
              "annonce_id, created_at, annonces(id, titre, type_offre, prix_usd, prix_gros_usd, commune, image_principale_url, boutiques(nom, whatsapp, est_verifiee))"
            )
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
        ]);

        if (!active) return;

        if (prof) {
          setRoleSysteme(prof.role || "client");
          setTypeCompte(normalizeTypeCompte(prof.type_compte));
        }

        setFavoris((favs as unknown as FavoriRow[]) || []);
      } finally {
        if (active) setLoading(false);
      }
    }

    void chargerFavoris();
    return () => {
      active = false;
    };
  }, []);

  const autoriseGros = peutVoirOffresGros(typeCompte, roleSysteme);

  const itemsVisibles = useMemo(() => {
    return favoris.filter((f) => {
      const ann = f.annonces;
      if (!ann) return false;
      if (!autoriseGros && ann.type_offre === "gros") return false;
      return true;
    });
  }, [favoris, autoriseGros]);

  const retirerFavori = async (annonceId: string) => {
    if (!userId || removingId) return;
    const supabase = getSupabase();
    if (!supabase) return;

    setRemovingId(annonceId);
    try {
      const { error } = await supabase
        .from("favoris")
        .delete()
        .eq("user_id", userId)
        .eq("annonce_id", annonceId);

      if (!error) {
        setFavoris((prev) => prev.filter((item) => item.annonce_id !== annonceId));
      }
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] p-4 max-w-[460px] mx-auto space-y-3">
        <div className="h-24 rounded-3xl bg-white animate-pulse border border-gray-100" />
        <div className="h-24 rounded-3xl bg-white animate-pulse border border-gray-100" />
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4 pb-20">
        <div className="w-full max-w-[400px] bg-white rounded-3xl border border-gray-200 p-6 text-center space-y-3">
          <p className="text-3xl">❤️</p>
          <h1 className="font-black text-base">Vos favoris</h1>
          <p className="text-xs text-gray-500">
            Connectez-vous pour retrouver les annonces enregistrées sur votre compte.
          </p>
          <Link
            href="/connexion?next=/profil/favoris"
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
            <h1 className="font-black text-lg">Mes favoris</h1>
            <p className="text-[11px] text-gray-500">
              {itemsVisibles.length} annonce{itemsVisibles.length > 1 ? "s" : ""} enregistrée
              {itemsVisibles.length > 1 ? "s" : ""}
            </p>
          </div>
          <Link
            href="/profil"
            className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-bold"
          >
            Profil
          </Link>
        </header>

        {itemsVisibles.length === 0 ? (
          <section className="bg-white rounded-3xl border border-gray-100 p-6 text-center space-y-3">
            <p className="text-3xl">🛍️</p>
            <p className="font-black text-sm">Aucun favori pour l&apos;instant</p>
            <p className="text-xs text-gray-500">
              Ajoutez des produits ou services depuis l&apos;accueil ou une fiche produit.
            </p>
            <Link
              href="/"
              className="inline-block px-4 py-2.5 rounded-xl bg-[#6C3CE0] text-white font-black text-xs"
            >
              Explorer le marché
            </Link>
          </section>
        ) : (
          <section className="space-y-2.5">
            {itemsVisibles.map((fav) => {
              const ann = fav.annonces!;
              const prixUSD =
                ann.type_offre === "gros" && ann.prix_gros_usd
                  ? Number(ann.prix_gros_usd)
                  : Number(ann.prix_usd || 0);
              const waUrl = buildWhatsAppUrl(
                ann.boutiques?.whatsapp,
                `Bonjour, je souhaite des infos sur "${ann.titre}" sur Wenze Wenze.`
              );

              return (
                <article
                  key={fav.annonce_id}
                  className="bg-white rounded-3xl border border-gray-100 p-3 flex gap-3 shadow-2xs"
                >
                  <Link
                    href={`/produit/${ann.id}`}
                    className="w-20 h-20 rounded-2xl bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center"
                  >
                    {ann.image_principale_url ? (
                      <img
                        src={ann.image_principale_url}
                        alt={ann.titre}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl">📦</span>
                    )}
                  </Link>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/produit/${ann.id}`}
                        className="font-black text-xs leading-snug line-clamp-2"
                      >
                        {ann.titre}
                      </Link>
                      <button
                        type="button"
                        disabled={removingId === ann.id}
                        onClick={() => retirerFavori(ann.id)}
                        aria-label="Retirer des favoris"
                        className="text-xs text-rose-600 font-bold shrink-0 disabled:opacity-40"
                      >
                        ✕
                      </button>
                    </div>

                    <p className="text-[10px] text-gray-500 truncate">
                      {ann.boutiques?.nom || "Boutique"} • {ann.commune || "Kinshasa"}
                    </p>

                    <div className="flex items-center justify-between pt-0.5">
                      <div>
                        <p className="font-black text-xs text-[#6C3CE0]">
                          {formatCDF(prixUSD, tauxCDF)}
                        </p>
                        <p className="text-[10px] text-gray-400">
                          {formatUSD(prixUSD)}
                        </p>
                      </div>

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black"
                        >
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>

      <BottomNav active="compte" />
    </div>
  );
}
