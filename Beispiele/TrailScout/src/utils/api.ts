import Constants from 'expo-constants';

import { readPhotoBase64 } from '@/utils/storage';
import { type Tour } from '@/utils/tour';

function apiBase(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (configured) {
    return configured;
  }

  const host = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  if (host) {
    const secure = host.includes('exp.direct');
    return `${secure ? 'https' : 'http'}://${host}`;
  }

  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    return window.location.origin;
  }

  return 'http://127.0.0.1:3000';
}

export const API = apiBase();

async function errorText(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === 'string') {
      return `HTTP ${response.status}: ${body.error}`;
    }
  } catch {
    // Antwort ohne JSON
  }
  return `HTTP ${response.status}`;
}

/**
 * Lädt zuerst das Foto hoch und sendet danach die Tour mit der Foto-Adresse.
 * Wirft bei einem Fehler, damit die Tour lokal unsynchronisiert bleibt.
 */
export async function uploadTour(tour: Tour): Promise<{ photoUrl: string | null }> {
  let photoUrl = tour.photoUrl;
  if (tour.photoUri && !photoUrl) {
    const data = await readPhotoBase64(tour.photoUri);
    const photoResponse = await fetch(API + '/photos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: tour.id, data }),
    });
    if (!photoResponse.ok) {
      throw new Error('Foto-Upload ' + (await errorText(photoResponse)));
    }
    photoUrl = ((await photoResponse.json()) as { url: string }).url;
  }

  const response = await fetch(API + '/tours', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: tour.id,
      title: tour.title,
      description: tour.description,
      points: tour.points,
      photoUrl,
    }),
  });
  if (!response.ok) {
    throw new Error(await errorText(response));
  }
  return { photoUrl };
}
