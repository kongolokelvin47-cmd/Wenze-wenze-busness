import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wenze Wenze Business",
    short_name: "Wenze",
    description:
      "Le marché numérique de Kinshasa : détail, gros et services. 0 % de commission sur les ventes.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F8F7FC",
    theme_color: "#6C3CE0",
    lang: "fr",
    categories: ["shopping", "business"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Wenze Vidéo",
        short_name: "Vidéos",
        url: "/video",
        description: "Découvrir les produits en vidéo",
      },
      {
        name: "Mon profil",
        short_name: "Profil",
        url: "/profil",
        description: "Gérer mon compte ou ma boutique",
      },
    ],
  };
}
