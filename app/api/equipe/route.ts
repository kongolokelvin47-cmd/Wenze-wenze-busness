import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const COOKIE_NAME = "wenze_dg_session";

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function verifyDgCookie(req: NextRequest): boolean {
  const secret = process.env.DG_SESSION_SECRET || "";
  if (!secret) return false;

  const raw = req.cookies.get(COOKIE_NAME)?.value || "";
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  const bufA = Buffer.from(sig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length) return false;
  if (!crypto.timingSafeEqual(bufA, bufB)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return (
      parsed?.role === "dg" &&
      typeof parsed?.exp === "number" &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  if (!verifyDgCookie(req)) {
    return NextResponse.json(
      { ok: false, error: "Session DG requise." },
      { status: 401 }
    );
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return NextResponse.json(
      { ok: false, error: "Configuration serveur Supabase incomplète." },
      { status: 500 }
    );
  }

  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id, nom_complet, telephone, email, commune, role, superviseur_id, created_at")
    .in("role", ["superviseur", "ambassadeur"])
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, membres: data || [] });
}

export async function POST(req: NextRequest) {
  if (!verifyDgCookie(req)) {
    return NextResponse.json(
      { ok: false, error: "Session DG requise." },
      { status: 401 }
    );
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return NextResponse.json(
      { ok: false, error: "Configuration serveur Supabase incomplète." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const role = body?.role === "superviseur" ? "superviseur" : "ambassadeur";
    const nomComplet = String(body?.nomComplet || "").trim();
    const commune = String(body?.commune || "Kinshasa").trim();
    const telephone = String(body?.telephone || "").trim() || null;
    const email = String(body?.email || "").trim().toLowerCase() || null;
    const superviseurId = String(body?.superviseurId || "").trim() || null;

    if (!nomComplet) {
      return NextResponse.json(
        { ok: false, error: "Le nom complet est requis." },
        { status: 400 }
      );
    }

    if (!email && !telephone) {
      return NextResponse.json(
        { ok: false, error: "Renseignez un email ou un téléphone pour créer le compte." },
        { status: 400 }
      );
    }

    let userId: string | null = null;

    if (email) {
      const { data: createdAuth, error: errAuth } =
        await supabaseAdmin.auth.admin.createUser({
          email,
          phone: telephone || undefined,
          email_confirm: true,
          user_metadata: { nom_complet: nomComplet, role },
        });

      if (errAuth) {
        return NextResponse.json(
          { ok: false, error: errAuth.message || "Erreur création Auth." },
          { status: 400 }
        );
      }
      userId = createdAuth.user?.id || null;
    }

    if (!userId) {
      return NextResponse.json(
        { ok: false, error: "Un email valide est requis pour initialiser le compte Auth." },
        { status: 400 }
      );
    }

    const { data: profil, error: errProf } = await supabaseAdmin
      .from("profiles")
      .upsert({
        id: userId,
        role,
        type_compte: "acheteur",
        nom_complet: nomComplet,
        telephone,
        email,
        commune,
        superviseur_id: role === "ambassadeur" ? superviseurId : null,
      })
      .select("id, nom_complet, telephone, email, commune, role, superviseur_id")
      .single();

    if (errProf) {
      return NextResponse.json(
        { ok: false, error: errProf.message || "Erreur profil." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, membre: profil }, { status: 201 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requête invalide." },
      { status: 400 }
    );
  }
}
