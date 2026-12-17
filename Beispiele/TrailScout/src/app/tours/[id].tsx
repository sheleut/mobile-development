import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { MapCanvas } from '@/components/map-canvas';
import { useTours } from '@/state/tours-context';
import { API, uploadTour } from '@/utils/api';
import { persistPhoto } from '@/utils/storage';
import { type Tour } from '@/utils/tour';

function routeId(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : value?.[0];
}

export default function TourDetailScreen() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = routeId(rawId);
  const { tours, setTours } = useTours();
  const tour = tours.find((item) => item.id === id);

  const subscription = useRef<Location.LocationSubscription | null>(null);
  const mounted = useRef(true);
  const [tracking, setTracking] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Beim Verlassen der Ansicht die Ortung beenden.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      subscription.current?.remove();
      subscription.current = null;
    };
  }, []);

  function updateTour(change: (item: Tour) => Tour) {
    setTours((prev) => prev.map((item) => (item.id === id ? change(item) : item)));
  }

  function showDenied(text: string) {
    setMessage(text);
    setPermissionDenied(true);
  }

  async function takePhoto() {
    setMessage(null);
    setPermissionDenied(false);
    // Berechtigung erst beim Tippen anfragen.
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showDenied('Kamerazugriff abgelehnt. Die Tour funktioniert auch ohne Foto.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.5 });
    if (result.canceled || !tour) {
      return;
    }
    try {
      // Cache-Datei in den Dokumentenordner kopieren, damit sie bleibt.
      const photoUri = await persistPhoto(result.assets[0].uri, tour.id);
      updateTour((item) => ({ ...item, photoUri, photoUrl: null, synced: false }));
    } catch {
      setMessage('Das Foto konnte nicht gespeichert werden.');
    }
  }

  async function startRoute() {
    if (subscription.current) {
      return;
    }
    setMessage(null);
    setPermissionDenied(false);
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      showDenied('Standortzugriff abgelehnt. Die Route wird nicht aufgezeichnet.');
      return;
    }
    const watch = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, distanceInterval: 10 },
      (position) => {
        const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        updateTour((item) => ({ ...item, points: [...item.points, point], synced: false }));
      },
    );
    if (!mounted.current) {
      watch.remove();
      return;
    }
    subscription.current = watch;
    setTracking(true);
  }

  function stopRoute() {
    subscription.current?.remove();
    subscription.current = null;
    setTracking(false);
  }

  async function syncTour() {
    if (!tour) {
      return;
    }
    setSyncing(true);
    setMessage(null);
    setPermissionDenied(false);
    try {
      const { photoUrl } = await uploadTour(tour);
      updateTour((item) => ({ ...item, photoUrl, synced: true }));
      setMessage('Tour synchronisiert.');
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setMessage(`Synchronisierung fehlgeschlagen (${reason}). Die Tour bleibt lokal gespeichert.`);
    } finally {
      setSyncing(false);
    }
  }

  if (!tour) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic">
        <Text style={styles.title}>Diese Tour gibt es nicht.</Text>
      </ScrollView>
    );
  }

  const photoSource = tour.photoUri ?? (tour.photoUrl ? API + tour.photoUrl : null);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.title}>{tour.title}</Text>
      <Text style={styles.meta}>{tour.synced ? 'Synchronisiert' : 'Noch nicht synchronisiert'}</Text>
      <Text style={styles.description}>{tour.description}</Text>
      {photoSource ? (
        <Image source={{ uri: photoSource }} style={styles.photo} />
      ) : (
        <Text style={styles.meta}>Noch kein Foto.</Text>
      )}
      <Pressable onPress={() => void takePhoto()} style={styles.button}>
        <Text style={styles.buttonLabel}>Foto aufnehmen</Text>
      </Pressable>
      <MapCanvas points={tour.points} />
      <Text style={styles.meta}>
        {tour.points.length} Punkte{tracking ? ', Aufzeichnung läuft' : ''}
      </Text>
      <Pressable onPress={() => (tracking ? stopRoute() : void startRoute())} style={styles.button}>
        <Text style={styles.buttonLabel}>{tracking ? 'Route stoppen' : 'Route starten'}</Text>
      </Pressable>
      <Pressable disabled={syncing} onPress={() => void syncTour()} style={styles.button}>
        <Text style={styles.buttonLabel}>{syncing ? 'Synchronisiere …' : 'Synchronisieren'}</Text>
      </Pressable>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {permissionDenied ? (
        <Pressable onPress={() => void Linking.openSettings()} style={styles.button}>
          <Text style={styles.buttonLabel}>Einstellungen öffnen</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  content: {
    gap: 12,
    padding: 16,
  },
  title: {
    fontSize: 22,
    color: '#1c1c1e',
  },
  description: {
    fontSize: 17,
    lineHeight: 24,
    color: '#1c1c1e',
  },
  photo: {
    width: '100%',
    height: 220,
    backgroundColor: '#e5e5ea',
  },
  meta: {
    fontSize: 13,
    color: '#666666',
  },
  message: {
    fontSize: 15,
    color: '#3c3c43',
  },
  button: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: '#ffffff',
  },
  buttonLabel: {
    fontSize: 15,
    color: 'deepskyblue',
  },
});
