"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  CATEGORIES_BOUTIQUES,
  TYPES_COMPTE_META,
  normalizeTypeCompte,
  type TypeCompte,
} from "@/lib/roles";
import { BottomNav } from "../components/BottomNav";

let supabaseClient: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  if (supabaseClient) return supabaseClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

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

export default function ProfilPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [configManquante, setConfigManquante] = useState(false);
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");

  const [userId, setUserId] = useState<string | null>(null);
  const [roleSysteme, setRoleSysteme] = useState<string>("client");
  const [nomComplet, setNomComplet] = useState("");
  const [telephone, setTelephone] = useState("");
  const [email, setEmail] = useState("");
  const [commune, setCommune] = useState("Kinshasa");
  const [typeCompte, setTypeCompte] = useState<TypeCompte>("acheteur");

  // Boutique / Espace pro
  const [boutiqueId, setBoutiqueId] = useState<string | null>(null);
  const [nomBoutique, setNomBoutique] = useState("");
  const [categorieBoutique, setCategorieBoutique] = useState("vente-detail");
  const [whatsappBoutique, setWhatsappBoutique] = useState("");
  const [descriptionBoutique, setDescriptionBoutique] = useState("");

  useEffect(() => {
    let active = true;

    async function chargerProfil() {
      const supabase = getSupabase();
      if (!supabase) {
        if (active) {
          setConfigManquante(true);
          setLoading(false);
        }
        return;
      }

      setConfigManquante(false);
      setLoading(true);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          if (active) setUserId(null);
          return;
        }

        if (active) {
          setUserId(user.id);
          setEmail(user.email || "");
          setTelephone(user.phone || "");
        }

        const [{ data: prof }, { data: btq }] = await Promise.all([
          supabase
            .from("profiles")
            .select("id, role, type_compte, nom_complet, telephone, email, commune")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("boutiques")
            .select("id, nom, categorie, whatsapp, description, commune")
            .eq("owner_id", user.id)
            .maybeSingle(),
        ]);

        if (!active) return;

        if (prof) {
          const typeNorm = normalizeTypeCompte(prof.type_compte);
          setRoleSysteme(prof.role || "client");
          setTypeCompte(typeNorm);
          setNomComplet(prof.nom_complet || "");
          setTelephone(prof.telephone || user.phone || "");
          setEmail(prof.email || user.email || "");
          setCommune(prof.commune || "Kinshasa");
        }

        if (btq) {
          setBoutiqueId(btq.id);
          setNomBoutique(btq.nom || "");
          setCategorieBoutique(btq.categorie || "vente-detail");
          setWhatsappBoutique(btq.whatsapp || "");
          setDescriptionBoutique(btq.description || "");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void chargerProfil();
    return () => {
      active = false;
    };
  }, []);

  const estPro = TYPES_COMPTE_META[typeCompte].estPro;

  const sauvegarderProfilEtBoutique = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || saving) return;
    const supabase = getSupabase();
    if (!supabase) {
      setErreur("Configuration Supabase manquante.");
      return;
    }

    setSaving(true);
    setErreur("");
    setMessage("");

    try {
      const roleCible =
        roleSysteme === "dg" ? "dg" : estPro ? "boutique" : "client";

      const { error: errProf } = await supabase.from("profiles").upsert({
        id: userId,
        role: roleCible,
        type_compte: typeCompte,
        nom_complet: nomComplet.trim(),
        telephone: telephone.trim() || null,
        email: email.trim() || null,
        commune,
      });

      if (errProf) throw errProf;

      if (estPro) {
        if (!nomBoutique.trim() || !whatsappBoutique.trim()) {
          throw new Error(
            "Renseignez le nom de votre boutique/activité et le numéro WhatsApp."
          );
        }

        const categorieDefaut =
          categorieBoutique ||
          TYPES_COMPTE_META[typeCompte].categorieBoutique ||
          "vente-detail";

        if (boutiqueId) {
          const { error: errBtq } = await supabase
            .from("boutiques")
            .update({
              nom: nomBoutique.trim(),
              categorie: categorieDefaut,
              whatsapp: whatsappBoutique.trim(),
              description: descriptionBoutique.trim(),
              commune,
            })
            .eq("id", boutiqueId)
            .eq("owner_id", userId);
          if (errBtq) throw errBtq;
        } else {
          const { data: created, error: errIns } = await supabase
            .from("boutiques")
            .insert({
              owner_id: userId,
              nom: nomBoutique.trim(),
              categorie: categorieDefaut,
              whatsapp: whatsappBoutique.trim(),
              description: descriptionBoutique.trim(),
              commune,
              statut: "ACTIVE",
              est_visible: true,
            })
            .select("id")
            .single();
          if (errIns) throw errIns;
          if (created?.id) setBoutiqueId(created.id);
        }
      }

      setMessage("Profil enregistré dans Supabase.");
    } catch (err: any) {
      setErreur(err?.message || "Impossible d'enregistrer le profil.");
    } finally {
      setSaving(false);
    }
  };

  const deconnexion = async () => {
    const supabase = getSupabase();
    if (supabase) {
      await supabase.auth.signOut();
    }
    await fetch("/api/dg-login", { method: "DELETE" }).catch(() => {});
    router.replace("/connexion");
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] p-4 max-w-[460px] mx-auto">
        <div className="h-44 rounded-3xl bg-white animate-pulse border border-gray-100" />
      </div>
    );
  }

  if (configManquante) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4 pb-20">
        <div className="w-full max-w-[420px] bg-white rounded-3xl border border-amber-200 p-6 text-center space-y-2">
          <p className="text-2xl">⚙️</p>
          <h1 className="font-black text-base">Configuration Supabase manquante</h1>
          <p className="text-xs text-gray-600">
            Vérifiez <code>NEXT_PUBLIC_SUPABASE_URL</code> et{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> dans les variables d&apos;environnement.
          </p>
        </div>
        <BottomNav active="compte" />
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4 pb-20">
        <div className="w-full max-w-[420px] bg-white rounded-3xl border border-gray-200 p-6 text-center space-y-3">
          <p className="text-3xl">👤</p>
          <h1 className="font-black text-lg">Aucun compte connecté</h1>
          <p className="text-xs text-gray-500">
            Connectez-vous par code OTP pour gérer votre profil ou ouvrir votre boutique.
          </p>
          <Link
            href="/connexion?next=/profil"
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
            <h1 className="font-black text-lg">Mon compte Wenze</h1>
            <p className="text-[11px] text-gray-500">
              Profil actif : {TYPES_COMPTE_META[typeCompte].label}
            </p>
          </div>
          <button
            type="button"
            onClick={deconnexion}
            className="px-3 py-1.5 rounded-full bg-red-50 text-red-700 font-bold text-xs"
          >
            Déconnexion
          </button>
        </header>

        <div className="grid grid-cols-3 gap-2">
          <Link
            href="/profil/favoris"
            className="bg-white border border-gray-200 rounded-2xl p-2.5 text-center text-xs font-bold"
          >
            ❤️ Favoris
          </Link>
          <Link
            href="/portefeuille"
            className="bg-white border border-gray-200 rounded-2xl p-2.5 text-center text-xs font-bold"
          >
            📣 Visibilité
          </Link>
          {roleSysteme === "dg" ? (
            <Link
              href="/dg-prive"
              className="bg-amber-100 text-amber-900 rounded-2xl p-2.5 text-center text-xs font-black"
            >
              👑 DG Privé
            </Link>
          ) : (
            <Link
              href="/espace-equipe"
              className="bg-white border border-gray-200 rounded-2xl p-2.5 text-center text-xs font-bold"
            >
              🤝 Équipe
            </Link>
          )}
        </div>

        <form
          onSubmit={sauvegarderProfilEtBoutique}
          className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3"
        >
          <div>
            <label className="text-[11px] font-bold text-gray-700">
              Type de compte
            </label>
            <select
              value={typeCompte}
              onChange={(e) => {
                const nextType = e.target.value as TypeCompte;
                setTypeCompte(nextType);
                const meta = TYPES_COMPTE_META[nextType];
                if (meta.categorieBoutique) {
                  setCategorieBoutique(meta.categorieBoutique);
                }
              }}
              className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold bg-white"
            >
              <option value="acheteur">🛒 Acheteur</option>
              <option value="detail">🛍️ Vendeur en détail</option>
              <option value="grossiste">🏭 Grossiste et autres</option>
              <option value="prestataire">🛠️ Prestataire de service</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-700">
              Nom complet
            </label>
            <input
              type="text"
              required
              value={nomComplet}
              onChange={(e) => setNomComplet(e.target.value)}
              placeholder="Ex. Grâce K."
              className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#6C3CE0]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-gray-700">
                Téléphone
              </label>
              <input
                type="tel"
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                placeholder="+243..."
                className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-[#6C3CE0]"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-gray-700">
                Commune
              </label>
              <select
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                className="w-full mt-1 border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-bold bg-white"
              >
                {COMMUNES_KINSHASA.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {estPro && (
            <div className="pt-3 border-t space-y-3">
              <p className="font-black text-xs text-[#6C3CE0]">
                Espace boutique / activité (0 % commission sur ventes)
              </p>

              <div>
                <label className="text-[11px] font-bold text-gray-700">
                  Nom de la boutique ou du service
                </label>
                <input
                  type="text"
                  required={estPro}
                  value={nomBoutique}
                  onChange={(e) => setNomBoutique(e.target.value)}
                  placeholder="Ex. Gombe Tech"
                  className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#6C3CE0]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-gray-700">
                    Catégorie
                  </label>
                  <select
                    value={categorieBoutique}
                    onChange={(e) => setCategorieBoutique(e.target.value)}
                    className="w-full mt-1 border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-bold bg-white"
                  >
                    {CATEGORIES_BOUTIQUES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-700">
                    WhatsApp boutique
                  </label>
                  <input
                    type="tel"
                    required={estPro}
                    value={whatsappBoutique}
                    onChange={(e) => setWhatsappBoutique(e.target.value)}
                    placeholder="+24381..."
                    className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-[#6C3CE0]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-700">
                  Description courte
                </label>
                <textarea
                  rows={2}
                  value={descriptionBoutique}
                  onChange={(e) => setDescriptionBoutique(e.target.value)}
                  placeholder="Ce que vous vendez ou proposez à Kinshasa..."
                  className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-[#6C3CE0]"
                />
              </div>
            </div>
          )}

          {erreur && (
            <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
              {erreur}
            </p>
          )}
          {message && (
            <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-[#6C3CE0] text-white font-black text-sm disabled:opacity-50"
          >
            {saving ? "Enregistrement..." : "Enregistrer mon profil"}
          </button>
        </form>
      </div>

      <BottomNav active="compte" />
    </div>
  );
}
