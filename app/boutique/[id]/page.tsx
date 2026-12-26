"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  normalizeTypeCompte,
  peutVoirOffresGros,
  type TypeCompte,
} from "@/lib/roles";
import { formatCDF, formatUSD, buildWhatsAppUrl } from "@/lib/format";
import { BottomNav } from "../../components/BottomNav";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export const dynamic = "force-dynamic";

interface BoutiqueProfil {
  id: string;
  nom: string;
  categorie: string;
  description: string | null;
  whatsapp: string | null;
  commune: string;
  province: string | null;
  quartier: string | null;
  logo_url: string | null;
  banniere_url: string | null;
  est_verifiee: boolean;
  latitude: number | null;
  longitude: number | null;
}

interface BoutiqueAnnonce {
  id: string;
  titre: string;
  type_offre: "detail" | "gros" | "service";
  prix_usd: number;
  prix_gros_usd: number | null;
  vente_flash: boolean;
  remise_pct: number;
  image_principale_url: string | null;
  stream_playback_url: string | null;
  commune: string;
}

export default function BoutiquePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const boutiqueId = String(params?.id || "");

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tauxCDF, setTauxCDF] = useState(2850);

  const [typeCompte, setTypeCompte] = useState<TypeCompte>("acheteur");
  const [roleSysteme, setRoleSysteme] = useState<string>("client");

  const [boutique, setBoutique] = useState<BoutiqueProfil | null>(null);
  const [annonces, setAnnonces] = useState<BoutiqueAnnonce[]>([]);
  const [filtreType, setFiltreType] = useState<"all" | "detail" | "gros" | "service">("all");

  useEffect(() => {
    let active = true;

    async function chargerBoutique() {
      if (!boutiqueId) return;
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
        if (user && active) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("role, type_compte")
            .eq("id", user.id)
            .maybeSingle();

          if (prof) {
            setRoleSysteme(prof.role || "client");
            setTypeCompte(normalizeTypeCompte(prof.type_compte));
          }
        }

        const [{ data: btq, error: errBtq }, { data: rows }] = await Promise.all([
          supabase
            .from("boutiques")
            .select(
              "id, nom, categorie, description, whatsapp, commune, province, quartier, logo_url, banniere_url, est_verifiee, latitude, longitude"
            )
            .eq("id", boutiqueId)
            .eq("est_visible", true)
            .maybeSingle(),
          supabase
            .from("annonces")
            .select(
              "id, titre, type_offre, prix_usd, prix_gros_usd, vente_flash, remise_pct, image_principale_url, stream_playback_url, commune"
            )
            .eq("boutique_id", boutiqueId)
            .eq("statut", "ACTIVE")
            .eq("est_visible", true)
            .order("boost_actif", { ascending: false })
            .order("created_at", { ascending: false }),
        ]);

        if (!active) return;

        if (errBtq || !btq) {
          setNotFound(true);
          return;
        }

        setBoutique(btq as BoutiqueProfil);
        setAnnonces((rows as BoutiqueAnnonce[]) || []);
      } finally {
        if (active) setLoading(false);
      }
    }

    void chargerBoutique();
    return () => {
      active = false;
    };
  }, [boutiqueId]);

  const autoriseGros = peutVoirOffresGros(typeCompte, roleSysteme);

  const annoncesFiltrees = useMemo(() => {
    return annonces.filter((a) => {
      if (!autoriseGros && a.type_offre === "gros") return false;
      if (filtreType !== "all" && a.type_offre !== filtreType) return false;
      return true;
    });
  }, [annonces, autoriseGros, filtreType]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] p-4 max-w-[460px] mx-auto space-y-3">
        <div className="h-44 rounded-3xl bg-white animate-pulse border border-gray-100" />
        <div className="h-48 rounded-3xl bg-white animate-pulse border border-gray-100" />
      </div>
    );
  }

  if (notFound || !boutique) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4 pb-20">
        <div className="w-full max-w-[400px] bg-white rounded-3xl border border-gray-200 p-6 text-center space-y-3">
          <p className="text-3xl">🏪</p>
          <h1 className="font-black text-base">Boutique introuvable</h1>
          <p className="text-xs text-gray-500">
            Cette boutique n&apos;est pas disponible ou a été masquée.
          </p>
          <Link
            href="/"
            className="inline-block px-4 py-2.5 rounded-xl bg-[#6C3CE0] text-white font-bold text-xs"
          >
            Retour à l&apos;accueil
          </Link>
        </div>
        <BottomNav active="accueil" />
      </div>
    );
  }

  const waUrl = buildWhatsAppUrl(
    boutique.whatsapp,
    `Bonjour ${boutique.nom}, je souhaite des informations sur vos offres sur Wenze Wenze.`
  );

  return (
    <div className="min-h-dvh bg-[#F8F7FC] pb-24 text-gray-900">
      <div className="max-w-[460px] mx-auto px-3.5 pt-3 space-y-4">
        {/* Barre haute */}
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-bold"
          >
            ← Retour
          </button>
          <Link
            href="/video"
            className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-bold"
          >
            ▶ Vidéos
          </Link>
        </header>

        {/* En-tête boutique */}
        <section className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-2xs">
          <div className="h-28 bg-gradient-to-r from-[#6C3CE0] to-indigo-500 relative">
            {boutique.banniere_url && (
              <img
                src={boutique.banniere_url}
                alt={boutique.nom}
                className="w-full h-full object-cover"
              />
            )}
          </div>

          <div className="px-4 pb-4 -mt-8 space-y-3">
            <div className="flex items-end justify-between gap-2">
              <div className="w-16 h-16 rounded-2xl bg-white border-4 border-white shadow-sm overflow-hidden flex items-center justify-center font-black text-lg text-[#6C3CE0]">
                {boutique.logo_url ? (
                  <img
                    src={boutique.logo_url}
                    alt={boutique.nom}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  boutique.nom.slice(0, 2).toUpperCase()
                )}
              </div>

              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-black text-xs"
                >
                  💬 WhatsApp
                </a>
              )}
            </div>

            <div>
              <h1 className="font-black text-lg leading-tight">
                {boutique.nom}{" "}
                {boutique.est_verifiee && (
                  <span className="text-[#6C3CE0] text-sm" title="Boutique vérifiée">
                    ✓
                  </span>
                )}
              </h1>
              <p className="text-[11px] text-gray-500">
                📍 {boutique.commune}
                {boutique.quartier ? ` • ${boutique.quartier}` : ""} • 0 % commission vente
              </p>
            </div>

            {boutique.description && (
              <p className="text-xs text-gray-700 leading-relaxed">
                {boutique.description}
              </p>
            )}

            {boutique.latitude != null && boutique.longitude != null && (
              <div className="rounded-2xl bg-purple-50/70 border border-purple-100 p-2.5 text-[11px] text-gray-700">
                🗺️ Carte Leaflet prête ({boutique.latitude.toFixed(4)},{" "}
                {boutique.longitude.toFixed(4)})
              </div>
            )}
          </div>
        </section>

        {/* Filtres d'offres */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "all", label: "Tout" },
              { id: "detail", label: "Détail" },
              ...(autoriseGros ? [{ id: "gros", label: "Gros" } as const] : []),
              { id: "service", label: "Services" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFiltreType(tab.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 ${
                filtreType === tab.id
                  ? "bg-[#6C3CE0] text-white"
                  : "bg-white border border-gray-200 text-gray-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Catalogue de la boutique */}
        <section className="grid grid-cols-2 gap-2.5">
          {annoncesFiltrees.length === 0 ? (
            <div className="col-span-2 bg-white rounded-3xl border border-gray-100 p-6 text-center text-xs text-gray-500">
              Aucune annonce active dans cette catégorie.
            </div>
          ) : (
            annoncesFiltrees.map((ann) => {
              const prixUSD =
                ann.type_offre === "gros" && ann.prix_gros_usd
                  ? Number(ann.prix_gros_usd)
                  : Number(ann.prix_usd || 0);

              return (
                <Link
                  key={ann.id}
                  href={`/produit/${ann.id}`}
                  className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-2xs flex flex-col"
                >
                  <div className="relative h-32 bg-gray-100 flex items-center justify-center">
                    {ann.image_principale_url ? (
                      <img
                        src={ann.image_principale_url}
                        alt={ann.titre}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-3xl">🛍️</span>
                    )}
                    {ann.vente_flash && Number(ann.remise_pct || 0) > 0 && (
                      <span className="absolute top-2 left-2 bg-rose-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-md">
                        -{Number(ann.remise_pct)}%
                      </span>
                    )}
                    {ann.stream_playback_url && (
                      <span className="absolute bottom-2 right-2 bg-black/70 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                        ▶ Vidéo
                      </span>
                    )}
                  </div>

                  <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                    <p className="font-bold text-xs leading-snug line-clamp-2">
                      {ann.titre}
                    </p>
                    <div>
                      <p className="font-black text-xs text-[#6C3CE0]">
                        {formatCDF(prixUSD, tauxCDF)}
                      </p>
                      <p className="text-[10px] text-gray-400">
                        {formatUSD(prixUSD)}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </section>
      </div>

      <BottomNav active="accueil" />
    </div>
  );
}
