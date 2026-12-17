import { StyleSheet, Text, View } from 'react-native';

import { type MapPoint } from '@/utils/tour';

export function MapCanvas({ points }: { points: MapPoint[] }) {
  return (
    <View style={styles.fallback}>
      <Text style={styles.body}>Die Karte testest du in Expo Go auf dem Smartphone.</Text>
      <Text style={styles.body}>
        {points.length >= 2 ? `${points.length} Punkte ergeben eine Linie.` : 'Noch keine Linie.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    gap: 8,
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#e5e5ea',
  },
  body: {
    fontSize: 15,
    color: '#3c3c43',
  },
});
