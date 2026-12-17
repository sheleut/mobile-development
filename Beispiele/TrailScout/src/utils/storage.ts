import { Directory, File, Paths } from 'expo-file-system';

import { INITIAL_TOURS, type Tour } from '@/utils/tour';

function toursFile(): File {
  return new File(Paths.document, 'tours.json');
}

function photoDirectory(): Directory {
  return new Directory(Paths.document, 'tour-photos');
}

/** Liest die Touren aus dem Dokumentenordner, damit sie einen Neustart überstehen. */
export async function loadStoredTours(): Promise<Tour[]> {
  try {
    const file = toursFile();
    if (!file.exists) {
      return INITIAL_TOURS;
    }
    const parsed: unknown = JSON.parse(await file.text());
    if (!Array.isArray(parsed)) {
      return INITIAL_TOURS;
    }
    return parsed.map((tour: Tour) => ({
      ...tour,
      photoUrl: tour.photoUrl ?? null,
      points: Array.isArray(tour.points) ? tour.points : [],
      synced: tour.synced ?? false,
    }));
  } catch (error) {
    console.error('Touren konnten nicht gelesen werden.', error);
    return INITIAL_TOURS;
  }
}

export async function saveStoredTours(tours: Tour[]): Promise<void> {
  try {
    const file = toursFile();
    if (!file.exists) {
      file.create();
    }
    await file.write(JSON.stringify(tours));
  } catch (error) {
    console.error('Touren konnten nicht gespeichert werden.', error);
  }
}

/** Kopiert das Foto aus dem Cache in den Dokumentenordner und gibt die neue Adresse zurück. */
export async function persistPhoto(cacheUri: string, tourId: string): Promise<string> {
  const directory = photoDirectory();
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  const target = new File(directory, `${tourId}-${Date.now()}.jpg`);
  await new File(cacheUri).copy(target);
  return target.uri;
}

export async function readPhotoBase64(uri: string): Promise<string> {
  return new File(uri).base64();
}
