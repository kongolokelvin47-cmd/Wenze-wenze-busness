"use client";

import React, { useEffect, useRef, useState } from "react";

export interface CarteMarker {
  id: string;
  titre: string;
  sousTitre?: string;
  latitude: number;
  longitude: number;
  estPrincipal?: boolean;
}

interface CarteLeafletProps {
  latitude: number;
  longitude: number;
  titre?: string;
  commune?: string;
  markers?: CarteMarker[];
  heightClass?: string;
  enable25D?: boolean;
}

const KINSHASA_CENTER: [number, number] = [-4.3276, 15.3136];

export function CarteLeaflet({
  latitude,
  longitude,
  titre = "Position Kinshasa",
  commune = "Kinshasa",
  markers = [],
  heightClass = "h-56",
  enable25D = true,
}: CarteLeafletProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const [tilt25D, setTilt25D] = useState(enable25D);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function initMap() {
      if (!hostRef.current) return;

      const lat = Number.isFinite(latitude) ? latitude : KINSHASA_CENTER[0];
      const lng = Number.isFinite(longitude) ? longitude : KINSHASA_CENTER[1];

      try {
        const L = (await import("leaflet")).default;

        if (!mounted || !hostRef.current) return;

        // Nettoyage propre si ré-initialisation
        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
        }

        const map = L.map(hostRef.current, {
          center: [lat, lng],
          zoom: 15,
          zoomControl: true,
          attributionControl: true,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap",
        }).addTo(map);

        const allMarkers: CarteMarker[] =
          markers.length > 0
            ? markers
            : [
                {
                  id: "main",
                  titre,
                  sousTitre: commune,
                  latitude: lat,
                  longitude: lng,
                  estPrincipal: true,
                },
              ];

        for (const m of allMarkers) {
          const pinHtml = `
            <div style="
              transform: translate(-50%, -100%);
              display: flex;
              flex-direction: column;
              align-items: center;
              filter: drop-shadow(0 10px 10px rgba(30, 18, 74, 0.35));
            ">
              <div style="
                background: ${m.estPrincipal ? "#6C3CE0" : "#111827"};
                color: #fff;
                font-weight: 900;
                font-size: 11px;
                padding: 4px 8px;
                border-radius: 10px;
                white-space: nowrap;
                border: 2px solid #fff;
              ">${m.titre.replace(/</g, "&lt;")}</div>
              <div style="
                width: 12px;
                height: 12px;
                background: ${m.estPrincipal ? "#6C3CE0" : "#111827"};
                border: 2px solid #fff;
                border-radius: 9999px;
                margin-top: -3px;
              "></div>
            </div>
          `;

          const icon = L.divIcon({
            html: pinHtml,
            className: "wenze-25d-pin",
            iconSize: [0, 0],
          });

          const marker = L.marker([m.latitude, m.longitude], { icon }).addTo(map);
          if (m.sousTitre) {
            marker.bindPopup(`<strong>${m.titre}</strong><br/>${m.sousTitre}`);
          }
        }

        mapRef.current = map;
      } catch {
        if (mounted) setMapError(true);
      }
    }

    void initMap();

    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [latitude, longitude, titre, commune, markers]);

  if (mapError) {
    return (
      <div
        className={`${heightClass} rounded-2xl bg-purple-50 border border-purple-100 flex flex-col items-center justify-center p-4 text-center text-xs text-gray-600`}
      >
        <p className="font-bold">Carte indisponible hors ligne</p>
        <p className="text-[10px] text-gray-500 mt-0.5">
          {commune} • {latitude.toFixed(4)}, {longitude.toFixed(4)}
        </p>
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl overflow-hidden border border-purple-100 bg-[#EAE6F8]">
      {/* Contrôle 2.5D / 2D */}
      <div className="absolute top-2.5 right-2.5 z-[500] flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTilt25D((v) => !v)}
          className="px-2.5 py-1 rounded-full bg-white/95 text-[#6C3CE0] font-black text-[10px] shadow-sm border border-purple-100"
        >
          {tilt25D ? "🧊 Vue 2.5D" : "🗺️ Vue 2D"}
        </button>
      </div>

      {/* Conteneur avec perspective 2.5D */}
      <div
        className={`${heightClass} w-full transition-transform duration-500 ease-out`}
        style={
          tilt25D
            ? {
                transform: "perspective(950px) rotateX(28deg) scale(1.08)",
                transformOrigin: "center 65%",
              }
            : {
                transform: "none",
              }
        }
      >
        <div ref={hostRef} className="w-full h-full" />
      </div>

      {/* Légende commune */}
      <div className="px-3 py-1.5 bg-white/95 border-t border-purple-100 flex items-center justify-between text-[10px] text-gray-600">
        <span className="font-bold truncate">📍 {commune}</span>
        <span className="font-mono text-[9px] text-gray-400">
          {latitude.toFixed(4)}, {longitude.toFixed(4)}
        </span>
      </div>
    </div>
  );
}
