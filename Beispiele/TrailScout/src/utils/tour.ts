export type MapPoint = {
  latitude: number;
  longitude: number;
};

export type Tour = {
  id: string;
  title: string;
  description: string;
  /** Lokale Datei im Dokumentenordner dieses Geräts. */
  photoUri: string | null;
  /** Pfad des hochgeladenen Fotos auf dem Server, zum Beispiel /photos/a1-123.jpg. */
  photoUrl: string | null;
  points: MapPoint[];
  /** false, solange lokale Änderungen noch nicht auf dem Server sind. */
  synced: boolean;
};

export const INITIAL_TOURS: Tour[] = [
  {
    id: 'a1',
    title: 'Waldrunde',
    description:
      'Die Waldrunde startet beim Bahnhof Luzern und führt in den nahen Wald. Der Weg ist breit, stellenweise wurzelig und nach Regen rutschig. Unterwegs gibt es zwei Bänke und eine Aussicht auf den See. Die Runde dauert zu Fuss etwa eine Stunde. Wer früher umkehrt, bleibt auf demselben Weg. Dieser Text ist länger als ein Handybildschirm. Unter der Beschreibung liegen Foto und Route.',
    photoUri: null,
    photoUrl: null,
    points: [],
    synced: true,
  },
];

/**
 * Übernimmt die Touren vom Server, behält aber lokale Touren, die noch nicht
 * synchronisiert sind. Das lokale Foto einer bekannten Tour bleibt erhalten.
 */
export function mergeServerTours(local: Tour[], server: unknown[]): Tour[] {
  const unsynced = local.filter((tour) => !tour.synced);
  const fromServer = server.flatMap((value): Tour[] => {
    if (!value || typeof value !== 'object') {
      return [];
    }
    const item = value as Partial<Tour>;
    if (typeof item.id !== 'string' || typeof item.title !== 'string') {
      return [];
    }
    if (unsynced.some((tour) => tour.id === item.id)) {
      return [];
    }
    const existing = local.find((tour) => tour.id === item.id);
    return [
      {
        id: item.id,
        title: item.title,
        description: typeof item.description === 'string' ? item.description : '',
        photoUri: existing?.photoUri ?? null,
        photoUrl: typeof item.photoUrl === 'string' ? item.photoUrl : null,
        points: Array.isArray(item.points) ? item.points : [],
        synced: true,
      },
    ];
  });
  return [...unsynced, ...fromServer];
}
