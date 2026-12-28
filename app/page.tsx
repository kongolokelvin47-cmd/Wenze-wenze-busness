
"use client";

import { useState } from "react";
import {
  Search,
  MapPin,
  Store,
  ShoppingBag,
  BriefcaseBusiness,
  Bot,
  ArrowRight,
  MessageCircle,
  Play,
  Sparkles,
  UserRound,
  Heart,
  Menu,
} from "lucide-react";

const communes = [
  "Bandalungwa", "Barumbu", "Bumbu", "Gombe", "Kalamu",
  "Kasa-Vubu", "Kimbanseke", "Kinshasa", "Kintambo",
  "Kisenso", "Lemba", "Limete", "Lingwala", "Makala",
  "Maluku", "Masina", "Matete", "Mont-Ngafula",
  "Ndjili", "Ngaba", "Ngaliema", "Ngiri-Ngiri",
  "Nsele", "Selembao",
];

const categories = [
  { name: "Boutiques", icon: Store },
  { name: "Produits", icon: ShoppingBag },
  { name: "Services", icon: BriefcaseBusiness },
  { name: "Prestataires", icon: MapPin },
];

export default function HomePage() {
  const [search, setSearch] = useState("");
  const [commune, setCommune] = useState("all");
  const [pole, setPole] = useState("all");
  const [categorie, setCategorie] = useState("all");
  const [notice, setNotice] = useState("");

  return (
    <main className="min-h-screen bg-slate-50 pb-24 text-slate-900">

      {/* EN-TÊTE */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-wenze text-xl font-black text-white">
              W
            </div>
            <div>
              <p className="text-base font-black text-wenze">
                WENZE WENZE
              </p>
              <p className="text-[10px] text-slate-500">
                Business · Commerce · Services
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setNotice("L'espace de connexion sera développé dans une prochaine étape.")}
              className="rounded-full bg-wenze px-4 py-2 text-xs font-bold text-white"
            >
              Mon compte
            </button>
            <button
              onClick={() => setNotice("Le menu général sera bientôt disponible.")}
              aria-label="Menu"
              className="rounded-xl border border-slate-200 p-2"
            >
              <Menu size={20} />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-6">

        {/* ACCUEIL */}
        <section className="space-y-3">
          <p className="text-sm font-bold text-wenze">
            Bienvenue sur Wenze Wenze Business
          </p>
          <h1 className="max-w-xl text-3xl font-black leading-tight sm:text-4xl">
            Achetez, vendez et développez votre activité.
          </h1>
          <p className="max-w-xl text-sm leading-6 text-slate-500">
            Découvrez des boutiques, des produits et des prestataires
            de services près de chez vous.
          </p>
        </section>

        {/* RECHERCHE */}
        <section className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <Search className="shrink-0 text-slate-400" size={21} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Que recherchez-vous ?"
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <MapPin size={18} className="text-wenze" />
            <select
              value={commune}
              onChange={(e) => setCommune(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold"
            >
              <option value="all">Toutes les communes de Kinshasa</option>
              {communes.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </section>

        {/* BANNIÈRE PRINCIPALE */}
        <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-purple-950 via-wenze to-emerald-600 p-6 text-white shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-green-100">
            Votre marché, votre opportunité
          </p>
          <h2 className="mt-3 max-w-lg text-2xl font-black leading-tight">
            Faites grandir votre commerce avec Wenze.
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-6 text-green-50">
            Une plateforme pour connecter les acheteurs,
            les vendeurs, les boutiques et les prestataires.
          </p>
          <p className="mt-4 inline-flex rounded-full bg-amber-400 px-4 py-2 text-xs font-black text-slate-950">
            0 % de commission sur les ventes
          </p>
        </section>

        {/* LES TROIS PÔLES */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-black">Explorez nos marchés</h2>
            <p className="text-xs text-slate-500">
              Choisissez le domaine qui vous intéresse.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "detail", emoji: "🛍️", title: "Vente au détail" },
              { id: "gros", emoji: "🏭", title: "Vente en gros" },
              { id: "service", emoji: "🛠️", title: "Services" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setPole(pole === item.id ? "all" : item.id)}
                className={`rounded-2xl border p-3 text-center transition ${
                  pole === item.id
                    ? "border-wenze bg-green-50"
                    : "border-slate-100 bg-white"
                }`}
              >
                <span className="text-2xl">{item.emoji}</span>
                <p className="mt-2 text-[11px] font-bold">
                  {item.title}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* CATÉGORIES */}
        <section id="categories" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black">Explorer les catégories</h2>
            <span className="text-xs font-bold text-wenze">Découvrir</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {categories.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.name}
                  onClick={() => setCategorie(item.name)}
                  className={`rounded-2xl border p-4 text-left shadow-sm ${
                    categorie === item.name
                      ? "border-wenze bg-green-50"
                      : "border-slate-100 bg-white"
                  }`}
                >
                  <div className="mb-3 inline-flex rounded-xl bg-green-50 p-3 text-wenze">
                    <Icon size={23} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{item.name}</span>
                    <ArrowRight size={17} className="text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ESPACE ANNONCES */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black">Annonces disponibles</h2>
            <span className="text-xs text-slate-400">À venir</span>
          </div>

          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
            <ShoppingBag size={30} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-bold">
              Vos prochaines opportunités apparaîtront ici.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Les annonces seront connectées à Supabase après
              la préparation de notre base de données.
            </p>
          </div>
        </section>

        {/* WENZE VIDÉO */}
        <section className="rounded-2xl border border-slate-100 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-purple-100 p-3 text-purple-700">
              <Play size={23} />
            </div>
            <div>
              <h2 className="font-black">Wenze Vidéo</h2>
              <p className="text-xs text-slate-500">
                Découvrez les produits et les activités.
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Les vidéos promotionnelles seront disponibles
            dans cet espace.
          </p>
        </section>

        {/* VENTES FLASH */}
        <section className="rounded-2xl border border-slate-100 bg-white p-4">
          <h2 className="font-black">🔥 Ventes Flash</h2>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Retrouvez les promotions et les offres temporaires
            des vendeurs et boutiques.
          </p>
        </section>

        {/* WENZE ASSISTANT */}
        <section className="rounded-3xl bg-slate-900 p-5 text-white">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-500 p-3">
              <Bot size={27} />
            </div>
            <div>
              <h2 className="text-lg font-black">Wenze Assistant</h2>
              <p className="text-xs text-slate-300">
                Votre assistant intelligent.
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-300">
            Trouvez des informations, découvrez des services
            et bénéficiez d'une assistance intelligente.
          </p>

          <button
            onClick={() => setNotice("Wenze Assistant sera développé dans son propre module.")}
            className="mt-4 flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-xs font-black text-slate-900"
          >
            Découvrir Wenze Assistant
            <Sparkles size={16} />
          </button>
        </section>

        {/* CHAT INTERNE */}
        <section className="rounded-2xl border border-slate-100 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-green-50 p-3 text-wenze">
              <MessageCircle size={24} />
            </div>
            <div className="flex-1">
              <h2 className="font-black">Messagerie Wenze</h2>
              <p className="text-xs text-slate-500">
                Échangez directement avec les autres utilisateurs.
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Messages texte, dictée vocale convertie en texte
            et traduction à la demande.
          </p>
        </section>

        {/* BOUTIQUE ET VISIBILITÉ */}
        <section className="rounded-2xl bg-amber-50 p-5">
          <div className="flex items-center gap-2">
            <Heart size={22} className="text-amber-700" />
            <h2 className="font-black text-slate-900">
              Développez votre visibilité
            </h2>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-600">
            Les boutiques et vendeurs pourront promouvoir
            leurs offres grâce aux services de visibilité Wenze.
          </p>
        </section>

        {/* NOTIFICATION LOCALE */}
        {notice && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-xs text-green-900">
            {notice}
            <button
              onClick={() => setNotice("")}
              className="ml-2 font-black underline"
            >
              Fermer
            </button>
          </div>
        )}

        <footer className="pb-5 text-center text-xs text-slate-400">
          © 2026 Wenze Wenze Business. Tous droits réservés.
        </footer>
      </div>

      {/* NAVIGATION INFÉRIEURE */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-around px-2 py-3">
          <button className="flex flex-col items-center gap-1 text-wenze">
            <Store size={20} />
            <span className="text-[10px] font-bold">Accueil</span>
          </button>
          <button
            onClick={() => setNotice("La recherche avancée sera développée prochainement.")}
            className="flex flex-col items-center gap-1 text-slate-500"
          >
            <Search size={20} />
            <span className="text-[10px]">Recherche</span>
          </button>
          <button
            onClick={() => setNotice("La messagerie sera développée prochainement.")}
            className="flex flex-col items-center gap-1 text-slate-500"
          >
            <MessageCircle size={20} />
            <span className="text-[10px]">Messages</span>
          </button>
          <button
            onClick={() => setNotice("Votre espace personnel sera développé prochainement.")}
            className="flex flex-col items-center gap-1 text-slate-500"
          >
            <UserRound size={20} />
            <span className="text-[10px]">Profil</span>
          </button>
        </div>
      </nav>
    </main>
  );
}
