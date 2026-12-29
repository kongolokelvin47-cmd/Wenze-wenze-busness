"use client";

import React, { useState } from "react";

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

export function CarteLeaflet({
  latitude,
  longitude,
  titre = "Position Kinshasa",
  commune = "Kinshasa",
  markers = [],
  heightClass = "h-56",
  enable25D = true,
}: CarteLeafletProps) {
  const [tilt25D, setTilt25D] = useState(enable25D);
  const lat = Number.isFinite(latitude) ? latitude : -4.3276;
  const lng = Number.isFinite(longitude) ? longitude : 15.3136;
  const count = markers.length > 0 ? markers.length : 1;

  return (
    <div className="relative rounded-2xl overflow-hidden border border-purple-100 bg-[#EAE6F8]">
      <div className="absolute top-2.5 right-2.5 z-10">
        <button
          type="button"
          onClick={() => setTilt25D((v) => !v)}
          className="px-2.5 py-1 rounded-full bg-white/95 text-[#6C3CE0] font-black text-[10px] shadow-sm border border-purple-100"
        >
          {tilt25D ? "🧊 Vue 2.5D" : "🗺️ Vue 2D"}
        </button>
      </div>

      <div
        className={`${heightClass} w-full flex flex-col items-center justify-center p-4 text-center transition-transform duration-500 ease-out`}
        style={
          tilt25D
            ? { transform: "perspective(950px) rotateX(18deg)" }
            : { transform: "none" }
        }
      >
        <p className="text-xs font-black text-[#2E1065]">📍 {titre}</p>
        <p className="text-[11px] text-gray-600 mt-1">
          {commune} • {count} repère{count > 1 ? "s" : ""}
        </p>
      </div>

      <div className="px-3 py-1.5 bg-white/95 border-t border-purple-100 flex items-center justify-between text-[10px] text-gray-600">
        <span className="font-bold truncate">📍 {commune}</span>
        <span className="font-mono text-[9px] text-gray-400">
          {lat.toFixed(4)}, {lng.toFixed(4)}
        </span>
      </div>
    </div>
  );
}
