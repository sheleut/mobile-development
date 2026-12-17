import { useEffect, useRef } from 'react';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { type MapPoint } from '@/utils/tour';

const station: MapPoint = { latitude: 47.0502, longitude: 8.3102 };

export function MapCanvas({ points }: { points: MapPoint[] }) {
  const mapRef = useRef<MapView>(null);
  const last = points.length > 0 ? points[points.length - 1] : null;

  // Die Karte folgt der aktuellen Position.
  useEffect(() => {
    if (last) {
      mapRef.current?.animateToRegion({ ...last, latitudeDelta: 0.005, longitudeDelta: 0.005 });
    }
  }, [last]);

  return (
    <MapView
      ref={mapRef}
      style={{ height: 260, borderRadius: 8 }}
      initialRegion={{ ...(last ?? station), latitudeDelta: 0.01, longitudeDelta: 0.01 }}>
      {last ? <Marker coordinate={last} title="Aktuelle Position" /> : null}
      {points.length >= 2 ? <Polyline coordinates={points} strokeColor="#2563EB" strokeWidth={5} /> : null}
    </MapView>
  );
}
