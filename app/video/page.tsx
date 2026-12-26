"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  CATEGORIES_BOUTIQUES,
  normalizeTypeCompte,
  peutVoirOffresGros,
  type TypeCompte,
} from "@/lib/roles";
import { formatCDF, formatUSD, buildWhatsAppUrl } from "@/lib/format";
import { BottomNav } from "../components/BottomNav";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export const dynamic = "force-dynamic";

interface VideoAnnonce {
  id: string;
  titre: string;
  description: string;
  type_offre: "detail" | "gros" | "service";
  categorie: string;
  prix_usd: number;
  commune: string;
  image_principale_url: string | null;
  stream_playback_url: string;
  boutiques?: {
    nom?: string;
    whatsapp?: string;
    commune?: string;
    est_verifiee?: boolean;
  } | null;
}

function VideoFeedInner() {
  const searchParams = useSearchParams();
  const targetId = searchParams.get("id");

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [tauxCDF, setTauxCDF] = useState(2850);
  const [typeCompte, setTypeCompte] = useState<TypeCompte>("acheteur");
  const [roleSysteme, setRoleSysteme] = useState<string>("client");

  const [videos, setVideos] = useState<VideoAnnonce[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(true);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [query, setQuery] = useState<string>("");

  useEffect(() => {
    let active = true;

    async function chargerVideos() {
      setLoading(true);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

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

        const [{ data: cfg }, { data: rows }] = await Promise.all([
          supabase
            .from("config_plateforme")
            .select("taux_cdf_usd")
            .eq("id", 1)
            .maybeSingle(),
          supabase
            .from("annonces")
            .select(
              "id, titre, description, type_offre, categorie, prix_usd, commune, image_principale_url, stream_playback_url, boutiques(nom, whatsapp, commune, est_verifiee)"
            )
            .eq("statut", "ACTIVE")
            .eq("est_visible", true)
            .not("stream_playback_url", "is", null)
            .order("boost_actif", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(30),
        ]);

        if (!active) return;
        if (cfg?.taux_cdf_usd) setTauxCDF(Number(cfg.taux_cdf_usd));

        const cleanRows = (rows || []).filter(
          (r: any) => typeof r.stream_playback_url === "string" && r.stream_playback_url.trim().length > 0
        ) as VideoAnnonce[];

        setVideos(cleanRows);

        if (targetId) {
          const foundIdx = cleanRows.findIndex((v) => String(v.id) === String(targetId));
          if (foundIdx >= 0) setActiveIndex(foundIdx);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void chargerVideos();
    return () => {
      active = false;
    };
  }, [targetId]);

  const autoriseGros = peutVoirOffresGros(typeCompte, roleSysteme);

  const videosFiltrees = useMemo(() => {
    return videos.filter((v) => {
      if (!autoriseGros && v.type_offre === "gros") return false;
      if (selectedCat !== "all" && v.categorie !== selectedCat) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const matchTitre = String(v.titre || "").toLowerCase().includes(q);
        const matchBoutique = String(v.boutiques?.nom || "").toLowerCase().includes(q);
        if (!matchTitre && !matchBoutique) return false;
      }
      return true;
    });
  }, [videos, autoriseGros, selectedCat, query]);

  // Synchronise l'index actif au défilement vertical (snap)
  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < videosFiltrees.length) {
      setActiveIndex(idx);
    }
  };

  // Positionne sur la vidéo ciblée si ?id=... est présent
  useEffect(() => {
    if (!targetId || activeIndex === 0 || !containerRef.current) return;
    const el = containerRef.current;
    el.scrollTo({ top: activeIndex * el.clientHeight, behavior: "auto" });
  }, [targetId, activeIndex, videosFiltrees.length]);

  return (
    <div className="min-h-dvh bg-black text-white flex flex-col">
      {/* Barre supérieure type maquette */}
      <header className="fixed top-0 inset-x-0 z-30 bg-gradient-to-b from-black/80 to-transparent pt-2.5 pb-3">
        <div className="max-w-[460px] mx-auto px-3 space-y-2">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-1.5 font-black text-sm">
              <span className="w-7 h-7 rounded-lg bg-[#6C3CE0] flex items-center justify-center text-xs">
                ▶
              </span>
              <span>Wenze Vidéo</span>
            </Link>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold"
              >
                {muted ? "🔇 Muet" : "🔊 Son"}
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen((s) => !s)}
                aria-label="Rechercher une vidéo"
                className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-xs"
              >
                🔍
              </button>
            </div>
          </div>

          {searchOpen && (
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              placeholder="Rechercher une vidéo ou boutique..."
              className="w-full rounded-full bg-white/95 text-gray-900 px-3.5 py-1.5 text-xs outline-none"
            />
          )}

          {/* Onglets catégories */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectedCat("all");
                setActiveIndex(0);
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                selectedCat === "all"
                  ? "bg-[#6C3CE0] text-white"
                  : "bg-white/15 text-white/80"
              }`}
            >
              Pour vous
            </button>
            {CATEGORIES_BOUTIQUES.filter(
              (c) => autoriseGros || c.id !== "vente-gros"
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCat(c.id);
                  setActiveIndex(0);
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  selectedCat === c.id
                    ? "bg-[#6C3CE0] text-white"
                    : "bg-white/15 text-white/80"
                }`}
              >
                {c.icon} {c.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Flux vertical */}
      <main
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 h-dvh overflow-y-auto snap-y snap-mandatory max-w-[460px] w-full mx-auto pb-14"
      >
        {loading ? (
          <div className="h-full flex items-center justify-center text-xs text-white/70">
            Chargement des vidéos...
          </div>
        ) : videosFiltrees.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
            <p className="text-3xl">🎬</p>
            <p className="font-black text-sm">Aucune vidéo disponible</p>
            <p className="text-xs text-white/60">
              Les vidéos publiées via Cloudflare Stream dans Supabase apparaîtront ici.
            </p>
            <Link
              href="/"
              className="px-4 py-2 rounded-full bg-[#6C3CE0] text-white text-xs font-bold"
            >
              Retour à l&apos;accueil
            </Link>
          </div>
        ) : (
          videosFiltrees.map((vid, idx) => {
            const isCurrent = idx === activeIndex;
            const waUrl = buildWhatsAppUrl(
              vid.boutiques?.whatsapp,
              `Bonjour, j'ai vu "${vid.titre}" sur Wenze Vidéo (${formatCDF(
                vid.prix_usd,
                tauxCDF
              )}).`
            );

            return (
              <article
                key={vid.id}
                className="relative h-dvh w-full snap-start flex items-end bg-zinc-950 overflow-hidden"
              >
                {isCurrent ? (
                  <video
                    src={vid.stream_playback_url}
                    poster={vid.image_principale_url || undefined}
                    autoPlay
                    loop
                    muted={muted}
                    playsInline
                    preload="metadata"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : vid.image_principale_url ? (
                  <img
                    src={vid.image_principale_url}
                    alt={vid.titre}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover opacity-70"
                  />
                ) : null}

                {/* Dégradé inférieur pour lisibilité */}
                <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />

                {/* Actions latérales */}
                <div className="relative z-10 ml-auto mr-3 mb-24 flex flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className="w-10 h-10 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-sm"
                    aria-label="Activer ou couper le son"
                  >
                    {muted ? "🔇" : "🔊"}
                  </button>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-full bg-emerald-600 flex items-center justify-center text-sm font-black"
                      aria-label="Contacter sur WhatsApp"
                    >
                      💬
                    </a>
                  )}
                </div>

                {/* Infos boutique + prix + CTA */}
                <div className="relative z-10 w-full p-4 pb-20 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full bg-[#6C3CE0] flex items-center justify-center font-black text-xs">
                      {(vid.boutiques?.nom || "W").slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="font-black text-xs truncate">
                        {vid.boutiques?.nom || "Boutique Wenze"}{" "}
                        {vid.boutiques?.est_verifiee ? "✓" : ""}
                      </p>
                      <p className="text-[10px] text-white/70">
                        📍 {vid.commune || vid.boutiques?.commune || "Kinshasa"}
                      </p>
                    </div>
                  </div>

                  <h2 className="font-black text-sm leading-snug">{vid.titre}</h2>
                  {vid.description && (
                    <p className="text-xs text-white/80 line-clamp-2">
                      {vid.description}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-1 gap-3">
                    <div>
                      <p className="font-black text-base text-amber-300">
                        {formatCDF(vid.prix_usd, tauxCDF)}
                      </p>
                      <p className="text-[10px] text-white/70">
                        {formatUSD(vid.prix_usd)}
                      </p>
                    </div>

                    <Link
                      href={`/produit/${vid.id}`}
                      className="px-4 py-2 rounded-xl bg-[#6C3CE0] text-white font-black text-xs shrink-0"
                    >
                      Voir le produit &gt;
                    </Link>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </main>

      <BottomNav active="video" />
    </div>
  );
}

export default function VideoPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <VideoFeedInner />
    </Suspense>
  );
}
