import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const COOKIE_NAME = "wenze_dg_session";

function signToken(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const pin = String(body?.pin || "").trim();

    const expectedPin = process.env.DG_PIN || "";
    const secret = process.env.DG_SESSION_SECRET || "";

    if (!expectedPin || !secret) {
      return NextResponse.json(
        { ok: false, error: "Configuration DG manquante côté serveur." },
        { status: 500 }
      );
    }

    if (!pin || !timingSafeEqualStr(pin, expectedPin)) {
      return NextResponse.json(
        { ok: false, error: "Code PIN DG invalide." },
        { status: 401 }
      );
    }

    const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 heures
    const payload = Buffer.from(JSON.stringify({ role: "dg", exp })).toString("base64url");
    const sig = signToken(payload, secret);
    const token = `${payload}.${sig}`;

    const res = NextResponse.json({ ok: true, role: "dg", expiresAt: exp });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requête invalide." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_NAME);
  return res;
}
