import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { MongoClient } from 'mongodb';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.PORT) || 3000;
const uploadDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'uploads');

const WALDRUNDE = {
  id: 'a1',
  title: 'Waldrunde',
  description:
    'Die Waldrunde startet beim Bahnhof Luzern und führt in den nahen Wald. Der Weg ist breit, stellenweise wurzelig und nach Regen rutschig. Unterwegs gibt es zwei Bänke und eine Aussicht auf den See. Die Runde dauert zu Fuss etwa eine Stunde. Wer früher umkehrt, bleibt auf demselben Weg. Dieser Text ist länger als ein Handybildschirm. Unter der Beschreibung liegen Foto und Route.',
  photoUrl: null,
  points: [],
  createdAt: new Date(0),
};

// Die URI mit Benutzer und Passwort liegt nur in server/.env, nie in der App.
let collection = null;
const memoryTours = [WALDRUNDE];

if (process.env.MONGODB_URI) {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  collection = client.db(process.env.MONGODB_DB || 'trailscout').collection('tours');
  await collection.createIndex({ id: 1 }, { unique: true });
  if ((await collection.countDocuments()) === 0) {
    await collection.insertOne({ ...WALDRUNDE });
  }
  console.log('MongoDB Atlas verbunden.');
} else {
  console.log('Keine MONGODB_URI gesetzt, Touren liegen nur im Speicher.');
}

function cleanPoints(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((p) => p && Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
    .map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use('/photos', express.static(uploadDir));

app.get('/tours', async (_request, response) => {
  try {
    const tours = collection
      ? await collection.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray()
      : memoryTours;
    response.json(tours);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Touren konnten nicht geladen werden.' });
  }
});

app.post('/tours', async (request, response) => {
  const title = typeof request.body?.title === 'string' ? request.body.title.trim() : '';
  if (title === '') {
    return response.status(400).json({ error: 'title darf nicht leer sein' });
  }

  const body = request.body;
  const id = typeof body.id === 'string' && body.id.trim() !== '' ? body.id.trim() : randomUUID();
  // Nur erlaubte Felder übernehmen, nie request.body direkt speichern.
  const tour = {
    id,
    title,
    description: typeof body.description === 'string' ? body.description : '',
    photoUrl: typeof body.photoUrl === 'string' && body.photoUrl.startsWith('/photos/') ? body.photoUrl : null,
    points: cleanPoints(body.points),
    createdAt: new Date(),
  };

  try {
    let created;
    if (collection) {
      // Gleiche id ersetzt die Tour, damit ein erneuter Versuch kein Duplikat erzeugt.
      const result = await collection.replaceOne({ id }, tour, { upsert: true });
      created = result.upsertedCount === 1;
    } else {
      const index = memoryTours.findIndex((item) => item.id === id);
      created = index === -1;
      if (created) {
        memoryTours.unshift(tour);
      } else {
        memoryTours[index] = tour;
      }
    }
    response.status(created ? 201 : 200).json(tour);
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Tour konnte nicht gespeichert werden.' });
  }
});

app.post('/photos', async (request, response) => {
  const id = typeof request.body?.id === 'string' ? request.body.id.replace(/[^a-zA-Z0-9_-]/g, '') : '';
  const data = typeof request.body?.data === 'string' ? request.body.data : '';
  if (id === '' || data === '') {
    return response.status(400).json({ error: 'id und data sind nötig' });
  }
  try {
    await mkdir(uploadDir, { recursive: true });
    const name = `${id}-${Date.now()}.jpg`;
    await writeFile(path.join(uploadDir, name), Buffer.from(data, 'base64'));
    response.status(201).json({ url: `/photos/${name}` });
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: 'Foto konnte nicht gespeichert werden.' });
  }
});

app.listen(port, () => {
  console.log(`TrailScout-API auf Port ${port}.`);
});
