import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTours } from '@/state/tours-context';
import { API } from '@/utils/api';
import { mergeServerTours, type Tour } from '@/utils/tour';

function createId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export default function TourListScreen() {
  const { tours, setTours } = useTours();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function saveTour() {
    const title = text.trim();
    if (title === '') {
      return;
    }
    const newTour: Tour = {
      id: createId(),
      title,
      description: '',
      photoUri: null,
      photoUrl: null,
      points: [],
      synced: false,
    };
    setTours((prev) => [newTour, ...prev]);
    setText('');
  }

  function sortTours() {
    setTours([...tours].sort((left, right) => left.title.localeCompare(right.title, 'de')));
  }

  async function loadTours() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(API + '/tours');
      if (!response.ok) {
        throw new Error(`Server antwortet mit HTTP ${response.status}`);
      }
      const data: unknown = await response.json();
      if (!Array.isArray(data)) {
        throw new Error('Antwort ist keine Liste');
      }
      // Nur bei Erfolg übernehmen. Nicht synchronisierte lokale Touren bleiben.
      setTours((prev) => mergeServerTours(prev, data));
    } catch (e) {
      // Bei einem Fehler bleibt die bisherige Liste stehen.
      setError(`Touren konnten nicht geladen werden: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <FlatList
      style={styles.screen}
      contentInsetAdjustmentBehavior="automatic"
      data={tours}
      keyExtractor={(tour) => tour.id}
      renderItem={({ item: tour }) => (
        <Pressable
          onPress={() => router.push({ pathname: '/tours/[id]', params: { id: tour.id } })}
          style={styles.row}>
          <Text style={styles.title}>
            {tour.title}
            {tour.synced ? '' : '  ·  lokal'}
          </Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      )}
      ListHeaderComponent={
        <View style={styles.header}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Titel der Tour"
            style={styles.input}
          />
          <Pressable onPress={saveTour} style={styles.button}>
            <Text style={styles.buttonLabel}>Sichern</Text>
          </Pressable>
          <View style={styles.actions}>
            <Pressable onPress={sortTours} style={styles.button}>
              <Text style={styles.buttonLabel}>Nach Titel sortieren</Text>
            </Pressable>
            <Pressable disabled={loading} onPress={() => void loadTours()} style={styles.button}>
              <Text style={styles.buttonLabel}>Erneut laden</Text>
            </Pressable>
            {loading ? <ActivityIndicator /> : null}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Text style={styles.meta}>API {API}/tours</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  header: {
    gap: 12,
    padding: 16,
  },
  input: {
    fontSize: 17,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: '#ffffff',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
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
  error: {
    fontSize: 15,
    color: '#b3261e',
  },
  meta: {
    fontSize: 13,
    lineHeight: 18,
    color: '#666666',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 17,
    color: '#1c1c1e',
  },
  chevron: {
    fontSize: 22,
    color: '#8e8e93',
  },
});
