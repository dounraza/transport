import { useEffect } from "react";
import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { LatLngBoundsExpression, LatLngExpression } from "leaflet";

export interface Point {
  id: string;
  lat: number;
  lng: number;
  label: string;
  color?: string;
  big?: boolean;
}

export interface Trace {
  id: string;
  points: [number, number][];
  color: string;
  dashed?: boolean;
  label?: string;
}

const MADAGASCAR: LatLngExpression = [-19.5, 47];

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(",")).join(";");
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 13);
    else if (points.length > 1) map.fitBounds(points as LatLngBoundsExpression, { padding: [30, 30], maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

function ClickPicker({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))) });
  return null;
}

/** Carte OpenStreetMap : points (villes, arrêts), tracés (aller / retour), sélection d'un point au clic. */
export function Carte({
  points = [],
  traces = [],
  onPick,
  pick,
  height = 380,
}: {
  points?: Point[];
  traces?: Trace[];
  onPick?: (lat: number, lng: number) => void;
  pick?: { lat: number; lng: number } | null;
  height?: number;
}) {
  const all: [number, number][] = [...points.map((p) => [p.lat, p.lng] as [number, number]), ...traces.flatMap((t) => t.points), ...(pick ? [[pick.lat, pick.lng] as [number, number]] : [])];
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-neutral-200" style={{ height }}>
      <MapContainer center={MADAGASCAR} zoom={6} scrollWheelZoom style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <FitBounds points={all} />
        {traces.map((t) => (
          <Polyline key={t.id} positions={t.points} pathOptions={{ color: t.color, weight: 4, opacity: 0.8, dashArray: t.dashed ? "8 8" : undefined }}>
            {t.label && <Tooltip sticky>{t.label}</Tooltip>}
          </Polyline>
        ))}
        {points.map((p) => (
          <CircleMarker key={p.id} center={[p.lat, p.lng]} radius={p.big ? 8 : 6} pathOptions={{ color: "#fff", weight: 2, fillColor: p.color ?? "#d61f26", fillOpacity: 1 }}>
            <Tooltip>{p.label}</Tooltip>
          </CircleMarker>
        ))}
        {pick && <CircleMarker center={[pick.lat, pick.lng]} radius={9} pathOptions={{ color: "#111", weight: 3, fillColor: "#facc15", fillOpacity: 1 }} />}
        {onPick && <ClickPicker onPick={onPick} />}
      </MapContainer>
    </div>
  );
}
