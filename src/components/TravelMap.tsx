import { useEffect, useRef } from 'react';
import L from 'leaflet';

interface MapStop {
  name: string;
  lat: number;
  lng: number;
  subtitle?: string;
}

interface TravelMapProps {
  stops: MapStop[];
  heightClass?: string;
}

export function TravelMap({ stops, heightClass = 'h-64' }: TravelMapProps) {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = mapElRef.current;
    if (!el || stops.length === 0) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const center = stops[0];
    const map = L.map(el, {
      center: [center.lat, center.lng],
      zoom: stops.length > 1 ? 10 : 12,
      scrollWheelZoom: false,
    });
    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const latLngs: L.LatLngExpression[] = [];

    stops.forEach((stop, index) => {
      latLngs.push([stop.lat, stop.lng]);
      const marker = L.circleMarker([stop.lat, stop.lng], {
        radius: 8,
        fillColor: index === 0 ? '#0284C7' : '#0D9488',
        color: '#FFFFFF',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.95,
      }).addTo(map);
      marker.bindPopup(`<strong>${stop.name}</strong>${stop.subtitle ? `<br/>${stop.subtitle}` : ''}`);
    });

    if (latLngs.length > 1) {
      L.polyline(latLngs, {
        color: '#7C3AED',
        weight: 3,
        dashArray: '6, 6',
      }).addTo(map);
      map.fitBounds(L.latLngBounds(latLngs), { padding: [28, 28] });
    }

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [stops]);

  return (
    <div
      ref={mapElRef}
      className={`w-full ${heightClass} rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-sky-50 dark:bg-slate-900`}
      aria-label="Interactive OpenStreetMap route map"
    />
  );
}
