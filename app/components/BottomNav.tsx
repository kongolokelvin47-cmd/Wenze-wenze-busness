"use client";

import Link from "next/link";

type OngletNav = "accueil" | "categories" | "video" | "panier" | "compte";

export function BottomNav({
  active,
  cartCount = 0,
  onOpenCategories,
}: {
  active: OngletNav;
  cartCount?: number;
  onOpenCategories?: () => void;
}) {
  const itemClass = (key: OngletNav) =>
    `flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 text-[10px] font-bold transition ${
      active === key ? "text-[#6C3CE0]" : "text-gray-500"
    }`;

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-gray-200 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-[460px] mx-auto flex items-center justify-between px-1 h-14">
        <Link
          href="/"
          aria-current={active === "accueil" ? "page" : undefined}
          className={itemClass("accueil")}
        >
          <span className="text-[17px] leading-none">🏠</span>
          <span>Accueil</span>
        </Link>

        {onOpenCategories ? (
          <button
            type="button"
            onClick={onOpenCategories}
            className={itemClass("categories")}
          >
            <span className="text-[17px] leading-none">⊞</span>
            <span>Catégories</span>
          </button>
        ) : (
          <Link href="/" className={itemClass("categories")}>
            <span className="text-[17px] leading-none">⊞</span>
            <span>Catégories</span>
          </Link>
        )}

        <Link
          href="/video"
          aria-current={active === "video" ? "page" : undefined}
          className={itemClass("video")}
        >
          <span className="w-8 h-8 -mt-2 rounded-full bg-[#6C3CE0] text-white flex items-center justify-center text-xs shadow-sm">
            ▶
          </span>
          <span>Vidéo</span>
        </Link>

        <Link
          href="/panier"
          aria-current={active === "panier" ? "page" : undefined}
          className={`${itemClass("panier")} relative`}
        >
          <span className="text-[17px] leading-none">🛒</span>
          {cartCount > 0 && (
            <span className="absolute top-1 right-4 min-w-[15px] h-[15px] px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          )}
          <span>Panier</span>
        </Link>

        <Link
          href="/profil"
          aria-current={active === "compte" ? "page" : undefined}
          className={itemClass("compte")}
        >
          <span className="text-[17px] leading-none">👤</span>
          <span>Compte</span>
        </Link>
      </div>
    </nav>
  );
}
