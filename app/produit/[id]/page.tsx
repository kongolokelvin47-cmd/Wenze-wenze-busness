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

interface AnnonceDetail {
  id: string;
  boutique_id: string;
  titre: string;
  description: string;
  type_offre: "detail" | "gros" | "service";
  categorie: string;
  prix_usd: number;
  prix_gros_usd: number | null;
  minimum_commande: number;
  unite_gros: string | null;
  stock: number;
  vente_flash: boolean;
  remise_pct: number;
  image_principale_url: string | null;
  images_r2: string[] | null;
  stream_playback_url: string | null;
  commune: string;
  province: string;
  quartier: string | null;
  latitude: number | null;
  longitude: number | null;
  boutiques?: {
    id: string;
    nom: string;
    whatsapp: string;
    commune: string;
    est_verifiee: boolean;
    logo_url: string | null;
  } | null;
}

export default function ProduitDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const annonceId = String(params?.id || "");

  const [loading, setLoading] = useState(true);
  const [tauxCDF, setTauxCDF] = useState(2850);
  const [annonce, setAnnonce] = useState<AnnonceDetail | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [roleSysteme, setRoleSysteme] = useState<string>("client");
  const [typeCompte, setTypeCompte] = useState<TypeCompte>("acheteur");
  const [estFavori, setEstFavori] = useState(false);

  const [photoActive, setPhotoActive] = useState<string>("");
  const [quantite, setQuantite] = useState<number>(1);
  const [feedback, setFeedback] = useState<string>("");

  useEffect(() => {
    let active = true;

    async function chargerProduit() {
      if (!annonceId) return;
      setLoading(true);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user && active) {
          setUserId(user.id);
          const [{ data: prof }, { data: fav }] = await Promise.all([
            supabase
              .from("profiles")
              .select("role, type_compte")
              .eq("id", user.id)
              .maybeSingle(),
            supabase
              .from("favoris")
              .select("annonce_id")
              .eq("user_id", user.id)
              .eq("annonce_id", annonceId)
              .maybeSingle(),
          ]);

          if (prof) {
            setRoleSysteme(prof.role || "client");
            setTypeCompte(normalizeTypeCompte(prof.type_compte));
          }
          setEstFavori(Boolean(fav));
        }

        const [{ data: cfg }, { data: row, error }] = await Promise.all([
          supabase
            .from("config_plateforme")
            .select("taux_cdf_usd")
            .eq("id", 1)
            .maybeSingle(),
          supabase
            .from("annonces")
            .select(
              "id, boutique_id, titre, description, type_offre, categorie, prix_usd, prix_gros_usd, minimum_commande, unite_gros, stock, vente_flash, remise_pct, image_principale_url, images_r2, stream_playback_url, commune, province, quartier, latitude, longitude, boutiques(id, nom, whatsapp, commune, est_verifiee, logo_url)"
            )
            .eq("id", annonceId)
            .eq("statut", "ACTIVE")
            .eq("est_visible", true)
            .maybeSingle(),
        ]);

        if (!active) return;
        if (cfg?.taux_cdf_usd) setTauxCDF(Number(cfg.taux_cdf_usd));

        if (error || !row) {
          setNotFound(true);
          return;
        }

        const item = row as unknown as AnnonceDetail;
        setAnnonce(item);
        setPhotoActive(item.image_principale_url || "");
        const minQ =
          item.type_offre === "gros"
            ? Math.max(1, Number(item.minimum_commande || 10))
            : 1;
        setQuantite(minQ);
      } finally {
        if (active) setLoading(false);
      }
    }

    void chargerProduit();
    return () => {
      active = false;
    };
  }, [annonceId]);

  const galerie = useMemo(() => {
    if (!annonce) return [];
    const list: string[] = [];
    if (annonce.image_principale_url) list.push(annonce.image_principale_url);
    if (Array.isArray(annonce.images_r2)) {
      for (const img of annonce.images_r2) {
        if (typeof img === "string" && img && !list.includes(img)) {
          list.push(img);
        }
      }
    }
    return list;
  }, [annonce]);

  const autoriseGros = peutVoirOffresGros(typeCompte, roleSysteme);
  const estGros = annonce?.type_offre === "gros";
  const grosBloque = Boolean(estGros && !autoriseGros);

  const prixUnitaireUSD = useMemo(() => {
    if (!annonce) return 0;
    if (estGros && annonce.prix_gros_usd && annonce.prix_gros_usd > 0) {
      return Number(annonce.prix_gros_usd);
    }
    return Number(annonce.prix_usd || 0);
  }, [annonce, estGros]);

  const totalUSD = prixUnitaireUSD * Math.max(1, quantite);

  const toggleFavori = async () => {
    if (!annonce) return;
    if (!userId) {
      router.push(`/connexion?next=/produit/${annonce.id}`);
      return;
    }

    if (estFavori) {
      setEstFavori(false);
      await supabase
        .from("favoris")
        .delete()
        .eq("user_id", userId)
        .eq("annonce_id", annonce.id);
      setFeedback("Retiré des favoris.");
    } else {
      setEstFavori(true);
      await supabase
        .from("favoris")
        .insert({ user_id: userId, annonce_id: annonce.id });
      setFeedback("Ajouté aux favoris.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] p-4 max-w-[460px] mx-auto space-y-3">
        <div className="h-64 rounded-3xl bg-white animate-pulse border border-gray-100" />
        <div className="h-28 rounded-3xl bg-white animate-pulse border border-gray-100" />
      </div>
    );
  }

  if (notFound || !annonce) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4 pb-20">
        <div className="w-full max-w-[400px] bg-white rounded-3xl border border-gray-200 p-6 text-center space-y-3">
          <p className="text-3xl">📦</p>
          <h1 className="font-black text-base">Annonce introuvable</h1>
          <p className="text-xs text-gray-500">
            Cette offre n&apos;est plus active ou a été retirée.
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

  if (grosBloque) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4 pb-20">
        <div className="w-full max-w-[400px] bg-white rounded-3xl border border-gray-200 p-6 text-center space-y-3">
          <p className="text-3xl">🏭</p>
          <h1 className="font-black text-base">Offre réservée aux pros</h1>
          <p className="text-xs text-gray-500">
            Les offres en gros sont réservées aux comptes Vendeur en détail, Grossiste ou DG.
          </p>
          <Link
            href="/profil"
            className="inline-block px-4 py-2.5 rounded-xl bg-[#6C3CE0] text-white font-bold text-xs"
          >
            Activer un espace pro
          </Link>
        </div>
        <BottomNav active="accueil" />
      </div>
    );
  }

  const waMessage = `Bonjour ${annonce.boutiques?.nom || "Wenze"}, je suis intéressé par "${
    annonce.titre
  }" (${quantite} ${
    estGros ? annonce.unite_gros || "lot" : "unité"
  } — ${formatCDF(totalUSD, tauxCDF)}) sur Wenze Wenze.`;
  const waUrl = buildWhatsAppUrl(annonce.boutiques?.whatsapp, waMessage);

  const minCommande = estGros ? Math.max(1, Number(annonce.minimum_commande || 10)) : 1;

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

          <button
            type="button"
            onClick={toggleFavori}
            className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-bold"
          >
            {estFavori ? "❤️ Favori" : "🤍 Favori"}
          </button>
        </header>

        {/* Galerie photo / vidéo Stream */}
        <section className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-2xs">
          <div className="relative h-72 bg-gray-100 flex items-center justify-center">
            {photoActive ? (
              <img
                src={photoActive}
                alt={annonce.titre}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-5xl">🛍️</span>
            )}
            {annonce.vente_flash && Number(annonce.remise_pct || 0) > 0 && (
              <span className="absolute top-3 left-3 bg-rose-600 text-white text-[10px] font-black px-2 py-1 rounded-lg">
                -{Number(annonce.remise_pct)}% FLASH
              </span>
            )}
          </div>

          {galerie.length > 1 && (
            <div className="flex gap-2 p-2.5 overflow-x-auto">
              {galerie.map((img) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setPhotoActive(img)}
                  className={`w-14 h-14 rounded-xl overflow-hidden border shrink-0 ${
                    photoActive === img ? "border-[#6C3CE0] ring-2 ring-[#6C3CE0]/30" : "border-gray-200"
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {annonce.stream_playback_url && (
            <div className="px-3.5 pb-3.5">
              <Link
                href={`/video?id=${annonce.id}`}
                className="block w-full text-center py-2 rounded-xl bg-gray-900 text-white text-xs font-bold"
              >
                ▶ Voir la vidéo produit (Wenze Vidéo)
              </Link>
            </div>
          )}
        </section>

        {/* Infos produit + prix CDF / USD */}
        <section className="bg-white rounded-3xl border border-gray-100 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-50 text-[#6C3CE0]">
                {estGros ? "Offre en gros" : annonce.type_offre === "service" ? "Service" : "Détail"}
              </span>
              <h1 className="font-black text-lg leading-snug mt-1">
                {annonce.titre}
              </h1>
            </div>
          </div>

          <div>
            <p className="font-black text-xl text-[#6C3CE0]">
              {formatCDF(prixUnitaireUSD, tauxCDF)}
            </p>
            <p className="text-xs text-gray-500">
              {formatUSD(prixUnitaireUSD)} • 0 % de commission sur la vente
            </p>
          </div>

          {annonce.description && (
            <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-line">
              {annonce.description}
            </p>
          )}

          {/* Sélecteur quantité */}
          <div className="pt-2 border-t flex items-center justify-between">
            <div>
              <p className="text-xs font-bold">Quantité</p>
              {estGros && (
                <p className="text-[10px] text-gray-500">
                  Min. {minCommande} {annonce.unite_gros || "unités"}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuantite((q) => Math.max(minCommande, q - 1))}
                className="w-8 h-8 rounded-xl bg-gray-100 font-black"
              >
                -
              </button>
              <span className="w-10 text-center font-black text-sm">{quantite}</span>
              <button
                type="button"
                onClick={() => setQuantite((q) => q + 1)}
                className="w-8 h-8 rounded-xl bg-gray-100 font-black"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs bg-gray-50 rounded-2xl p-3">
            <span className="font-semibold text-gray-600">Total estimé</span>
            <span className="font-black text-gray-900">
              {formatCDF(totalUSD, tauxCDF)} ({formatUSD(totalUSD)})
            </span>
          </div>

          {feedback && (
            <p className="text-xs font-bold text-emerald-700">{feedback}</p>
          )}
        </section>

        {/* Boutique & localisation */}
        {annonce.boutiques && (
          <section className="bg-white rounded-3xl border border-gray-100 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-[#6C3CE0]/10 text-[#6C3CE0] font-black text-xs flex items-center justify-center overflow-hidden">
                  {annonce.boutiques.logo_url ? (
                    <img
                      src={annonce.boutiques.logo_url}
                      alt={annonce.boutiques.nom}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    annonce.boutiques.nom.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <p className="font-black text-xs">
                    {annonce.boutiques.nom}{" "}
                    {annonce.boutiques.est_verifiee ? "✓" : ""}
                  </p>
                  <p className="text-[10px] text-gray-500">
                    📍 {annonce.commune || annonce.boutiques.commune}
                    {annonce.quartier ? ` • ${annonce.quartier}` : ""}
                  </p>
                </div>
              </div>
              <Link
                href={`/boutique/${annonce.boutiques.id}`}
                className="text-[11px] font-bold text-[#6C3CE0]"
              >
                Voir boutique &gt;
              </Link>
            </div>

            {annonce.latitude != null && annonce.longitude != null && (
              <div className="rounded-2xl bg-purple-50/70 border border-purple-100 p-3 text-[11px] text-gray-700">
                🗺️ Position disponible pour carte Leaflet ({annonce.latitude.toFixed(4)},{" "}
                {annonce.longitude.toFixed(4)})
              </div>
            )}
          </section>
        )}

        {/* Action principale WhatsApp */}
        {waUrl ? (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full text-center py-3.5 rounded-2xl bg-emerald-600 text-white font-black text-sm shadow-sm"
          >
            💬 Commander / Discuter sur WhatsApp
          </a>
        ) : (
          <div className="w-full text-center py-3 rounded-2xl bg-gray-200 text-gray-600 font-bold text-xs">
            Numéro WhatsApp non renseigné
          </div>
        )}
      </div>

      <BottomNav active="accueil" />
    </div>
  );
}
