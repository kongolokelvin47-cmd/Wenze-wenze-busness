"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  CATEGORIES_BOUTIQUES,
  normalizeTypeCompte,
  peutVoirOffresGros,
  type TypeCompte,
} from "@/lib/roles";
import { formatCDF, formatUSD, buildWhatsAppUrl } from "@/lib/format";
import { BottomNav } from "./components/BottomNav";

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

const COMMUNES_KINSHASA = [
  "Bandalungwa", "Barumbu", "Bumbu", "Gombe", "Kalamu", "Kasa-Vubu",
  "Kimbanseke", "Kinshasa", "Kintambo", "Kisenso", "Lemba", "Limete",
  "Lingwala", "Makala", "Maluku", "Masina", "Matete", "Mont-Ngafula",
  "Ndjili", "Ngaba", "Ngaliema", "Ngiri-Ngiri", "Nsele", "Selembao",
];

export default function HomePage() {
  const [loading, setLoading] = useState(true);
  const [tauxCDF, setTauxCDF] = useState(2850);
  const [profil, setProfil] = useState<{
    id: string;
    role: string;
    type_compte: TypeCompte;
    commune: string;
  } | null>(null);

  const [annonces, setAnnonces] = useState<any[]>([]);
  const [boutiques, setBoutiques] = useState<any[]>([]);
  const [favorisIds, setFavorisIds] = useState<string[]>([]);

  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("all");
  const [pole, setPole] = useState<"all" | "detail" | "gros" | "service">("all");
  const [categorie, setCategorie] = useState("all");
  const [modalCat, setModalCat] = useState(false);

  // Chargement initial depuis Supabase uniquement
  useEffect(() => {
    let active = true;

    async function chargerDonnees() {
      const supabase = getSupabase();
      if (!supabase) {
        if (active) setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // 1. Session & profil connecté
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user && active) {
          const [{ data: prof }, { data: favs }] = await Promise.all([
            supabase
              .from("profiles")
              .select("id, role, type_compte, commune")
              .eq("id", user.id)
              .single(),
            supabase
              .from("favoris")
              .select("annonce_id")
              .eq("user_id", user.id),
          ]);

          if (prof) {
            setProfil({
              id: prof.id,
              role: prof.role,
              type_compte: normalizeTypeCompte(prof.type_compte),
              commune: prof.commune || "Kinshasa",
            });
          }
          if (Array.isArray(favs)) {
            setFavorisIds(favs.map((f) => String(f.annonce_id)));
          }
        }

        // 2. Config plateforme (taux CDF officiel), Boutiques actives et Annonces actives
        const [{ data: cfg }, { data: btqs }, { data: anns }] = await Promise.all([
          supabase.from("config_plateforme").select("taux_cdf_usd").eq("id", 1).single(),
          supabase
            .from("boutiques")
            .select("id, nom, categorie, commune, logo_url, whatsapp, est_verifiee")
            .eq("statut", "ACTIVE")
            .eq("est_visible", true)
            .order("created_at", { ascending: false })
            .limit(8),
          supabase
            .from("annonces")
            .select(
              "id, boutique_id, titre, description, type_offre, categorie, prix_usd, prix_gros_usd, minimum_commande, unite_gros, vente_flash, remise_pct, boost_actif, recommande_dg, image_principale_url, stream_playback_url, commune, boutiques(nom, whatsapp, est_verifiee)"
            )
            .eq("statut", "ACTIVE")
            .eq("est_visible", true)
            .order("boost_actif", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(40),
        ]);

        if (!active) return;
        if (cfg?.taux_cdf_usd) setTauxCDF(Number(cfg.taux_cdf_usd));
        setBoutiques(btqs || []);
        setAnnonces(anns || []);
      } finally {
        if (active) setLoading(false);
      }
    }

    void chargerDonnees();
    return () => {
      active = false;
    };
  }, []);

  const typeCompte: TypeCompte = profil?.type_compte || "acheteur";
  const autoriseGros = peutVoirOffresGros(typeCompte, profil?.role);

  // Filtrage métier strict selon le rôle, la zone, le pôle et la recherche
  const annoncesFiltrees = useMemo(() => {
    return annonces.filter((a) => {
      if (!autoriseGros && a.type_offre === "gros") return false;
      if (zone !== "all" && String(a.commune || "").toLowerCase() !== zone.toLowerCase()) {
        return false;
      }
      if (pole !== "all" && a.type_offre !== pole) return false;
      if (categorie !== "all" && a.categorie !== categorie) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchTitre = String(a.titre || "").toLowerCase().includes(q);
        const matchDesc = String(a.description || "").toLowerCase().includes(q);
        const matchCommune = String(a.commune || "").toLowerCase().includes(q);
        if (!matchTitre && !matchDesc && !matchCommune) return false;
      }
      return true;
    });
  }, [annonces, autoriseGros, zone, pole, categorie, search]);

  const videos = useMemo(
    () => annoncesFiltrees.filter((a) => Boolean(a.stream_playback_url)).slice(0, 4),
    [annoncesFiltrees]
  );

  const ventesFlash = useMemo(
    () => annoncesFiltrees.filter((a) => Boolean(a.vente_flash)).slice(0, 4),
    [annoncesFiltrees]
  );

  const recommandations = useMemo(() => {
    const maCommune = (profil?.commune || "").toLowerCase();
    return [...annoncesFiltrees]
      .sort((a, b) => {
        const scoreA =
          (a.recommande_dg ? 3 : 0) +
          (a.boost_actif ? 2 : 0) +
          (maCommune && String(a.commune || "").toLowerCase() === maCommune ? 1 : 0);
        const scoreB =
          (b.recommande_dg ? 3 : 0) +
          (b.boost_actif ? 2 : 0) +
          (maCommune && String(b.commune || "").toLowerCase() === maCommune ? 1 : 0);
        return scoreB - scoreA;
      })
      .slice(0, 4);
  }, [annoncesFiltrees, profil?.commune]);

  const toggleFavori = async (annonceId: string) => {
    if (!profil?.id) return;
    const supabase = getSupabase();
    if (!supabase) return;

    const deja = favorisIds.includes(annonceId);
    if (deja) {
      setFavorisIds((prev) => prev.filter((id) => id !== annonceId));
      await supabase
        .from("favoris")
        .delete()
        .eq("user_id", profil.id)
        .eq("annonce_id", annonceId);
    } else {
      setFavorisIds((prev) => [...prev, annonceId]);
      await supabase
        .from("favoris")
        .insert({ user_id: profil.id, annonce_id: annonceId });
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8F7FC] pb-20 text-gray-900">
      <div className="max-w-[460px] mx-auto px-3.5 pt-3 space-y-4">
        {/* 1. HEADER */}
        <header className="flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[#6C3CE0] text-white font-black flex items-center justify-center">
              W
            </div>
            <div>
              <p className="font-black text-[15px] leading-none text-[#6C3CE0]">
                WENZE WENZE
              </p>
              <p className="text-[10px] text-gray-500 font-semibold">
                Kinshasa • 0% commission
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {profil?.role === "dg" && (
              <Link
                href="/dg-prive"
                className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-black text-[10px]"
              >
                DG
              </Link>
            )}
            <Link
              href={profil ? "/profil" : "/connexion"}
              className="px-3.5 py-1.5 rounded-full bg-[#6C3CE0] text-white font-bold text-[11px]"
            >
              {profil ? "Mon espace" : "Connexion"}
            </Link>
          </div>
        </header>

        {/* 2. BARRE DE RECHERCHE + ZONE */}
        <div className="space-y-2">
          <div className="flex items-center bg-white border border-gray-200 rounded-full overflow-hidden shadow-2xs">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Que recherchez-vous à Kinshasa ?"
              className="flex-1 px-4 py-2 text-xs outline-none bg-transparent"
            />
            <span className="px-4 py-2 bg-[#6C3CE0] text-white text-xs font-bold">
              🔍
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-[11px] font-bold"
            >
              <option value="all">📍 Toutes les communes</option>
              {COMMUNES_KINSHASA.map((c) => (
                <option key={c} value={c}>
                  📍 {c}
                </option>
              ))}
            </select>

            <select
              value={categorie}
              onChange={(e) => setCategorie(e.target.value)}
              className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-[11px] font-bold"
            >
              <option value="all">Toutes catégories</option>
              {CATEGORIES_BOUTIQUES.filter(
                (c) => autoriseGros || c.id !== "vente-gros"
              ).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 3. BANNIÈRE HÉRO */}
        <section
          className="rounded-2xl p-4 text-white space-y-2 shadow-sm"
          style={{
            background: "linear-gradient(125deg, #2E1065 0%, #6C3CE0 60%, #F59E0B 100%)",
          }}
        >
          <h1 className="font-black text-[20px] leading-tight">Wenze Wenze</h1>
          <p className="text-[11px] text-white/90">
            Acheter, Vendre, Grandir à Kinshasa — sans commission sur vos ventes.
          </p>
          <Link
            href={profil ? "/profil" : "/connexion"}
            className="inline-block px-4 py-1.5 rounded-full bg-amber-400 text-gray-950 font-black text-[11px]"
          >
            {profil ? "Gérer mon activité →" : "Créer un compte →"}
          </Link>
        </section>

        {/* 4. LES 3 PÔLES / MARCHÉS */}
        <section className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setPole((p) => (p === "detail" ? "all" : "detail"))}
            className={`p-2.5 rounded-2xl border text-center transition ${
              pole === "detail"
                ? "border-[#6C3CE0] bg-purple-50"
                : "border-gray-100 bg-white"
            }`}
          >
            <div className="text-lg">🛍️</div>
            <p className="font-black text-[11px] leading-tight mt-0.5">
              Vente en détail
            </p>
          </button>

          {autoriseGros ? (
            <button
              type="button"
              onClick={() => setPole((p) => (p === "gros" ? "all" : "gros"))}
              className={`p-2.5 rounded-2xl border text-center transition ${
                pole === "gros"
                  ? "border-[#6C3CE0] bg-purple-50"
                  : "border-gray-100 bg-white"
              }`}
            >
              <div className="text-lg">🏭</div>
              <p className="font-black text-[11px] leading-tight mt-0.5">
                Grossistes & autres
              </p>
            </button>
          ) : (
            <Link
              href="/profil"
              className="p-2.5 rounded-2xl border border-gray-100 bg-white text-center"
            >
              <div className="text-lg">🚀</div>
              <p className="font-black text-[11px] leading-tight mt-0.5">
                Ouvrir boutique
              </p>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setPole((p) => (p === "service" ? "all" : "service"))}
            className={`p-2.5 rounded-2xl border text-center transition ${
              pole === "service"
                ? "border-[#6C3CE0] bg-purple-50"
                : "border-gray-100 bg-white"
            }`}
          >
            <div className="text-lg">🛠️</div>
            <p className="font-black text-[11px] leading-tight mt-0.5">
              Prestataires
            </p>
          </button>
        </section>

        {/* 5. WENZE VIDÉO */}
        {videos.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-[14px]">🎬 Wenze Vidéo</h2>
              <Link href="/video" className="text-[11px] font-bold text-[#6C3CE0]">
                Voir tout &gt;
              </Link>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {videos.map((v) => (
                <Link
                  key={v.id}
                  href={`/video?id=${v.id}`}
                  className="relative h-28 rounded-xl bg-gray-900 overflow-hidden flex items-end p-1.5 text-white"
                >
                  {v.image_principale_url && (
                    <img
                      src={v.image_principale_url}
                      alt={v.titre}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover opacity-80"
                    />
                  )}
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-7 h-7 rounded-full bg-white/90 text-black text-[10px] flex items-center justify-center font-black">
                      ▶
                    </span>
                  </span>
                  <p className="relative z-10 text-[9px] font-bold line-clamp-2 leading-tight">
                    {v.titre}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 6. VENTES FLASH */}
        {ventesFlash.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-[14px]">🔥 Ventes Flash</h2>
              <Link
                href="/vente-flash"
                className="text-[11px] font-bold text-[#6C3CE0]"
              >
                Voir tout &gt;
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {ventesFlash.map((vf) => (
                <Link
                  key={vf.id}
                  href={`/produit/${vf.id}`}
                  className="bg-white rounded-2xl border border-gray-100 p-2.5 relative shadow-2xs"
                >
                  {Number(vf.remise_pct || 0) > 0 && (
                    <span className="absolute top-2 left-2 bg-rose-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded">
                      -{Number(vf.remise_pct)}%
                    </span>
                  )}
                  <div className="h-24 rounded-xl bg-gray-100 overflow-hidden mb-2 flex items-center justify-center">
                    {vf.image_principale_url ? (
                      <img
                        src={vf.image_principale_url}
                        alt={vf.titre}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl">⚡</span>
                    )}
                  </div>
                  <p className="font-bold text-[11px] truncate">{vf.titre}</p>
                  <p className="font-black text-[11px] text-[#6C3CE0]">
                    {formatCDF(vf.prix_usd, tauxCDF)}
                  </p>
                  <p className="text-[9px] text-gray-400">
                    {formatUSD(vf.prix_usd)}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 7. BOUTIQUES POPULAIRES (données réelles uniquement) */}
        {boutiques.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-[14px]">🏪 Boutiques actives</h2>
              <Link
                href="/boutiques"
                className="text-[11px] font-bold text-[#6C3CE0]"
              >
                Voir tout &gt;
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {boutiques
                .filter((b) => autoriseGros || b.categorie !== "vente-gros")
                .slice(0, 4)
                .map((b) => (
                  <Link
                    key={b.id}
                    href={`/boutique/${b.id}`}
                    className="bg-white rounded-2xl border border-gray-100 p-3 text-center space-y-1 shadow-2xs"
                  >
                    <div className="w-11 h-11 mx-auto rounded-full bg-[#6C3CE0]/10 text-[#6C3CE0] font-black text-xs flex items-center justify-center overflow-hidden">
                      {b.logo_url ? (
                        <img
                          src={b.logo_url}
                          alt={b.nom}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        b.nom.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <p className="font-black text-[11px] truncate">
                      {b.nom} {b.est_verifiee ? "✓" : ""}
                    </p>
                    <p className="text-[10px] text-gray-500">📍 {b.commune}</p>
                    <span className="inline-block w-full py-1 rounded-full bg-gray-100 text-[10px] font-bold">
                      Voir la boutique
                    </span>
                  </Link>
                ))}
            </div>
          </section>
        )}

        {/* 8. RECOMMANDÉ POUR VOUS */}
        {recommandations.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-[14px]">🛍️ Recommandé pour vous</h2>
              <Link
                href="/recommandations"
                className="text-[11px] font-bold text-[#6C3CE0]"
              >
                Voir tout &gt;
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {recommandations.map((rec) => {
                const estFav = favorisIds.includes(String(rec.id));
                const waUrl = buildWhatsAppUrl(
                  rec.boutiques?.whatsapp,
                  `Bonjour, je suis intéressé par "${rec.titre}" (${formatCDF(
                    rec.prix_usd,
                    tauxCDF
                  )}) sur Wenze Wenze.`
                );
                return (
                  <div
                    key={rec.id}
                    className="bg-white rounded-2xl border border-gray-100 p-2.5 relative shadow-2xs flex flex-col justify-between"
                  >
                    {profil && (
                      <button
                        type="button"
                        onClick={() => toggleFavori(String(rec.id))}
                        className="absolute top-2 right-2 z-10 text-xs"
                        aria-label="Favori"
                      >
                        {estFav ? "❤️" : "🤍"}
                      </button>
                    )}

                    <Link href={`/produit/${rec.id}`}>
                      <div className="h-24 rounded-xl bg-gray-100 overflow-hidden mb-2 flex items-center justify-center">
                        {rec.image_principale_url ? (
                          <img
                            src={rec.image_principale_url}
                            alt={rec.titre}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-2xl">📦</span>
                        )}
                      </div>
                      <p className="font-bold text-[11px] truncate pr-4">
                        {rec.titre}
                      </p>
                      <p className="font-black text-[11px] text-gray-900 mt-0.5">
                        {formatCDF(rec.prix_usd, tauxCDF)}
                      </p>
                      <p className="text-[9px] text-gray-400">
                        {formatUSD(rec.prix_usd)} • 📍 {rec.commune}
                      </p>
                    </Link>

                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 block text-center py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px]"
                      >
                        WhatsApp
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 9. BANNIÈRE BOOST VISIBILITÉ (Monétisation sans commission sur vente) */}
        <section
          className="rounded-2xl p-4 text-white flex items-center justify-between gap-3"
          style={{
            background: "linear-gradient(135deg, #3B0764 0%, #6C3CE0 100%)",
          }}
        >
          <div className="space-y-1">
            <p className="font-black text-[14px]">📣 Boostez votre visibilité !</p>
            <p className="text-[11px] text-white/85">
              0 % de commission sur vos ventes. Mettez vos offres en tête à Kinshasa.
            </p>
            <Link
              href="/portefeuille"
              className="inline-block mt-1 px-3 py-1 rounded-full bg-amber-400 text-gray-950 font-black text-[10px]"
            >
              Activer la visibilité →
            </Link>
          </div>
          <span className="text-3xl">📢</span>
        </section>

        {/* État vide ou chargement propre */}
        {!loading && annoncesFiltrees.length === 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center space-y-2">
            <p className="text-2xl">🛍️</p>
            <p className="font-black text-xs">
              Aucune annonce publiée pour ce filtre
            </p>
            <p className="text-[11px] text-gray-500">
              Les offres publiées dans Supabase apparaîtront ici automatiquement.
            </p>
          </div>
        )}
      </div>

      {/* MODALE CATÉGORIES */}
      {modalCat && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center p-3"
          onClick={() => setModalCat(false)}
        >
          <div
            className="w-full max-w-[460px] bg-white rounded-2xl p-4 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <p className="font-black text-sm">Catégories de boutiques</p>
              <button
                type="button"
                onClick={() => setModalCat(false)}
                className="w-7 h-7 rounded-full bg-gray-100 font-bold text-xs"
              >
                ✕
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setCategorie("all");
                setModalCat(false);
              }}
              className="w-full text-left p-3 rounded-xl border border-gray-200 font-bold text-xs"
            >
              🌐 Toutes les offres
            </button>
            {CATEGORIES_BOUTIQUES.filter(
              (c) => autoriseGros || c.id !== "vente-gros"
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategorie(c.id);
                  setModalCat(false);
                }}
                className="w-full text-left p-3 rounded-xl border border-gray-200 font-bold text-xs"
              >
                {c.icon} {c.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <BottomNav active="accueil" onOpenCategories={() => setModalCat(true)} />
    </div>
  );
}
