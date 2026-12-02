import express from 'express';
import { fileURLToPath } from 'node:url';
import { MOODS, SchemeError } from './scheme.js';

// Bedrock Converse rejects images larger than 3.75 MB.
const MAX_IMAGE_BYTES = 3_750_000;
const MAX_NOTES = 200;
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

const publicDir = fileURLToPath(new URL('../public', import.meta.url));

function parseRequest(body) {
  const { image, mood, notes = '' } = body ?? {};
  const match = typeof image === 'string' && image.match(DATA_URL);
  if (!match) return { error: 'Please upload a JPEG, PNG or WebP image.' };
  const imageBytes = Buffer.from(match[2], 'base64');
  if (imageBytes.length > MAX_IMAGE_BYTES) return { error: 'Image is too large (max 3.75 MB).' };
  if (!Object.hasOwn(MOODS, mood)) return { error: 'Please pick a mood.' };
  if (typeof notes !== 'string' || notes.length > MAX_NOTES) {
    return { error: `Notes must be ${MAX_NOTES} characters or fewer.` };
  }
  return { input: { imageBytes, format: match[1], mood, notes: notes.trim() } };
}

export function createApp({ generate }) {
  const app = express();
  app.use(express.json({ limit: '6mb' }));
  app.use(express.static(publicDir));

  app.post('/api/scheme', async (req, res) => {
    const { input, error } = parseRequest(req.body);
    if (error) return res.status(400).json({ error });
    try {
      return res.json(await generate(input));
    } catch (err) {
      if (err instanceof SchemeError && err.code === 'NO_MINIATURE') {
        return res.status(422).json({ error: err.message });
      }
      console.error('Scheme generation failed:', err.name, err.message);
      return res.status(502).json({ error: 'Could not generate a color scheme. Please try again.' });
    }
  });

  return app;
}
