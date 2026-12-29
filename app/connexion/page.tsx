"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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

type TypeCompte = "acheteur" | "detail" | "grossiste" | "prestataire";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

function ConnexionInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [canal, setCanal] = useState<"email" | "phone">("email");
  const [codeOtp, setCodeOtp] = useState("");
  const [otpEnvoye, setOtpEnvoye] = useState(false);
  const [typeCompte, setTypeCompte] = useState<TypeCompte>("acheteur");
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  const normaliserTelRDC = (val: string) => {
    const digits = val.replace(/\D/g, "").replace(/^0+/, "");
    if (!digits) return "";
    return digits.startsWith("243") ? `+${digits}` : `+243${digits}`;
  };

  const envoyerOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || cooldown > 0) return;
    setErreur("");
    setInfo("");

    const emailClean = email.trim().toLowerCase();
    const phoneClean = normaliserTelRDC(telephone);

    if (canal === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean)) {
      setErreur("Saisissez une adresse e-mail valide.");
      return;
    }
    if (canal === "phone" && phoneClean.length < 12) {
      setErreur("Saisissez un numéro WhatsApp/téléphone RDC valide.");
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setErreur("Configuration Supabase manquante.");
      return;
    }

    setLoading(true);
    try {
      const { error } =
        canal === "email"
          ? await supabase.auth.signInWithOtp({
              email: emailClean,
              options: { shouldCreateUser: true },
            })
          : await supabase.auth.signInWithOtp({
              phone: phoneClean,
              options: { shouldCreateUser: true },
            });

      if (error) throw error;
      setOtpEnvoye(true);
      setCooldown(60);
      setInfo(
        canal === "email"
          ? `Code envoyé sur ${emailClean}.`
          : `Code envoyé sur ${phoneClean}.`
      );
    } catch (err: any) {
      setErreur(err?.message || "Impossible d'envoyer le code.");
    } finally {
      setLoading(false);
    }
  };

  const verifierOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErreur("");

    const token = codeOtp.replace(/\D/g, "").slice(0, 6);
    if (token.length !== 6) {
      setErreur("Entrez le code à 6 chiffres.");
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setErreur("Configuration Supabase manquante.");
      return;
    }

    setLoading(true);
    try {
      const emailClean = email.trim().toLowerCase();
      const phoneClean = normaliserTelRDC(telephone);

      const { data, error } =
        canal === "email"
          ? await supabase.auth.verifyOtp({
              email: emailClean,
              token,
              type: "email",
            })
          : await supabase.auth.verifyOtp({
              phone: phoneClean,
              token,
              type: "sms",
            });

      if (error) throw error;

      const userId = data.user?.id;
      if (userId) {
        const { data: existant } = await supabase
          .from("profiles")
          .select("id, role, type_compte")
          .eq("id", userId)
          .maybeSingle();

        if (!existant) {
          await supabase.from("profiles").insert({
            id: userId,
            role: typeCompte === "acheteur" ? "client" : "boutique",
            type_compte: typeCompte,
            email: emailClean || null,
            telephone: phoneClean || null,
          });
        }
      }

      router.replace(nextPath);
      router.refresh();
    } catch (err: any) {
      setErreur(err?.message || "Code invalide ou expiré.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8F7FC] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-white border border-gray-200 rounded-3xl p-5 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-xs font-bold text-[#6C3CE0]">
            ← Accueil
          </Link>
          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-purple-50 text-[#6C3CE0]">
            Sans mot de passe
          </span>
        </div>

        <div>
          <h1 className="font-black text-xl text-gray-900">Connexion Wenze</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Recevez un code à 6 chiffres pour accéder à votre espace.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setCanal("email");
              setOtpEnvoye(false);
              setErreur("");
            }}
            className={`py-2 rounded-xl text-xs font-bold ${
              canal === "email" ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500"
            }`}
          >
            E-mail
          </button>
          <button
            type="button"
            onClick={() => {
              setCanal("phone");
              setOtpEnvoye(false);
              setErreur("");
            }}
            className={`py-2 rounded-xl text-xs font-bold ${
              canal === "phone" ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500"
            }`}
          >
            Téléphone (+243)
          </button>
        </div>

        <form onSubmit={otpEnvoye ? verifierOtp : envoyerOtp} className="space-y-3">
          {canal === "email" ? (
            <div>
              <label className="text-[11px] font-bold text-gray-700">Adresse e-mail</label>
              <input
                type="email"
                required
                disabled={otpEnvoye}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nom@exemple.com"
                className="w-full mt-1 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#6C3CE0]"
              />
            </div>
          ) : (
            <div>
              <label className="text-[11px] font-bold text-gray-700">Numéro RDC</label>
              <input
                type="tel"
                required
                disabled={otpEnvoye}
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                placeholder="081 000 0000"
                className="w-full mt-1 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#6C3CE0]"
              />
            </div>
          )}

          {!otpEnvoye && (
            <div>
              <label className="text-[11px] font-bold text-gray-700">
                Type de compte (si nouveau)
              </label>
              <select
                value={typeCompte}
                onChange={(e) => setTypeCompte(e.target.value as TypeCompte)}
                className="w-full mt-1 border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold bg-white"
              >
                <option value="acheteur">Acheteur</option>
                <option value="detail">Vendeur en détail</option>
                <option value="grossiste">Grossiste et autres</option>
                <option value="prestataire">Prestataire de service</option>
              </select>
            </div>
          )}

          {otpEnvoye && (
            <div>
              <label className="text-[11px] font-bold text-gray-700">Code à 6 chiffres</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={codeOtp}
                onChange={(e) => setCodeOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className="w-full mt-1 border-2 border-[#6C3CE0] rounded-xl px-3 py-2.5 text-center text-lg font-black tracking-[0.35em]"
              />
            </div>
          )}

          {erreur && (
            <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
              {erreur}
            </p>
          )}
          {info && (
            <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || (!otpEnvoye && cooldown > 0)}
            className="w-full py-3 rounded-xl bg-[#6C3CE0] text-white font-black text-sm disabled:opacity-50"
          >
            {loading
              ? "Traitement..."
              : otpEnvoye
              ? "Valider et continuer"
              : cooldown > 0
              ? `Renvoyer dans ${cooldown}s`
              : "Recevoir le code"}
          </button>

          {otpEnvoye && (
            <button
              type="button"
              onClick={() => {
                setOtpEnvoye(false);
                setCodeOtp("");
              }}
              className="w-full text-xs font-bold text-gray-500 py-1"
            >
              Modifier l&apos;identifiant
            </button>
          )}
        </form>

        <div className="pt-2 border-t flex items-center justify-between text-[11px] text-gray-500">
          <Link href="/dg-prive" className="font-bold hover:text-gray-900">
            Accès DG privé
          </Link>
          <Link href="/profil/identifiant" className="font-bold hover:text-gray-900">
            Récupérer un compte
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ConnexionPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#F8F7FC]" />}>
      <ConnexionInner />
    </Suspense>
  );
}
