import type { Metadata, Viewport } from "next";
import React from "react";
import "./globals.css";
import { PwaRegister } from "./components/PwaRegister";

export const viewport: Viewport = {
  themeColor: "#6C3CE0",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: "Wenze Wenze Business",
  description:
    "Marketplace locale à Kinshasa : détail, gros et services avec 0 % de commission sur les ventes.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Wenze",
  },
  icons: {
    apple: "/icons/icon-192.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body className="bg-[#F8F7FC] text-gray-900 antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
