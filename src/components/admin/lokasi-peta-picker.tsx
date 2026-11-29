'use client';

import { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

type LeafletHost = HTMLDivElement & { _leaflet_id?: number | null };

function roundCoord(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

export default function LokasiPetaPicker({
  lat,
  lng,
  onPick,
}: {
  lat: number;
  lng: number;
  onPick: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const markerRef = useRef<import('leaflet').Marker | null>(null);
  const initialCoordsRef = useRef({ lat, lng });
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!containerRef.current) return;
    let cancelled = false;
    const el = containerRef.current as LeafletHost;
    if (el._leaflet_id) el._leaflet_id = null;

    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !containerRef.current) return;
      const host = containerRef.current as LeafletHost;
      if (host._leaflet_id) return;

      const { lat: initLat, lng: initLng } = initialCoordsRef.current;
      const map = L.map(containerRef.current, {
        center: [initLat, initLng],
        zoom: 16,
        zoomControl: true,
        scrollWheelZoom: false,
      });

      L.tileLayer(OSM_TILES, {
        maxZoom: 19,
        attribution: ATTR,
      }).addTo(map);

      const icon = L.divIcon({
        className: 'custom-siedu-pin',
        html: `<div style="transform: translate(-17px, -44px);">
          <svg width="34" height="46" viewBox="0 0 34 46" aria-hidden="true">
            <path d="M17 1C8.2 1 1 8 1 16.6 1 27 12.2 39.4 16 44.6a1.3 1.3 0 0 0 2 0C21.8 39.4 33 27 33 16.6 33 8 25.8 1 17 1Z" fill="#1e40af" stroke="#ffffff" stroke-width="2.5"/>
            <circle cx="17" cy="16.5" r="5.5" fill="#ffffff"/>
          </svg>
        </div>`,
        iconSize: [34, 46],
        iconAnchor: [17, 44],
      });

      const marker = L.marker([initialCoordsRef.current.lat, initialCoordsRef.current.lng], {
        icon,
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onPickRef.current(roundCoord(pos.lat), roundCoord(pos.lng));
      });

      map.on('click', (ev: import('leaflet').LeafletMouseEvent) => {
        marker.setLatLng(ev.latlng);
        onPickRef.current(roundCoord(ev.latlng.lat), roundCoord(ev.latlng.lng));
      });

      mapRef.current = map;
      markerRef.current = marker;

      setTimeout(() => {
        if (!cancelled) map.invalidateSize();
      }, 150);
    })();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const current = markerRef.current.getLatLng();
    if (
      Math.abs(current.lat - lat) > 0.000001 ||
      Math.abs(current.lng - lng) > 0.000001
    ) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.panTo([lat, lng]);
    }
  }, [lat, lng]);

  return (
    <div
      ref={containerRef}
      className="h-52 w-full rounded-xl border border-slate-200 dark:border-slate-700 z-0 cursor-crosshair"
    />
  );
}
