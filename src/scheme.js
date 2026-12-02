import { ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

export const MOODS = {
  grimdark: 'grimdark: muted, desaturated, weathered colors with deep shadows',
  heroic: 'bright heroic: saturated, clean colors with strong highlights',
  natural: 'natural: realistic, earthy tones as they would look in real life',
};

const HEX = /^#[0-9A-Fa-f]{6}$/;
const MAX_PARTS = 8;

export class SchemeError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const SYSTEM_PROMPT = `You are a friendly miniature painting coach for complete beginners.
Look at the photo of a miniature figure and design a color scheme that looks natural and cohesive.
Reply with ONLY a JSON object, no prose, in exactly this shape:
{
  "summary": "one or two sentences describing the overall scheme",
  "harmony": "the color harmony used, e.g. complementary, analogous, triadic",
  "parts": [
    {
      "name": "part of the figure, e.g. Skin, Cloak, Armor, Hair, Base",
      "base":      { "hex": "#RRGGBB", "label": "plain color name" },
      "shade":     { "hex": "#RRGGBB", "label": "plain color name" },
      "highlight": { "hex": "#RRGGBB", "label": "plain color name" },
      "why": "one beginner-friendly sentence on why this works"
    }
  ],
  "tips": ["2-3 short practical tips for painting this scheme"]
}
Use 2 to ${MAX_PARTS} parts. Shade is darker than base, highlight is lighter; keep them in the same hue family so they blend smoothly.
If the photo does not show a miniature or figure, reply with {"error": "no_miniature", "message": "short reason"}.`;

export function buildPrompt(mood, notes) {
  const lines = [`Mood: ${MOODS[mood] ?? MOODS.natural}.`];
  if (notes) lines.push(`Painter's request: ${notes}`);
  lines.push('Design the color scheme for this miniature.');
  return lines.join('\n');
}

function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new SchemeError('BAD_OUTPUT', 'Model did not return JSON');
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new SchemeError('BAD_OUTPUT', 'Model returned malformed JSON');
  }
}

function isSwatch(s) {
  return s && typeof s.label === 'string' && HEX.test(s.hex);
}

function isPart(p) {
  return p && typeof p.name === 'string' && typeof p.why === 'string'
    && isSwatch(p.base) && isSwatch(p.shade) && isSwatch(p.highlight);
}

export function parseScheme(text) {
  const data = extractJson(text);
  if (data.error) {
    throw new SchemeError('NO_MINIATURE', data.message || 'No miniature found in the photo');
  }
  const { parts } = data;
  if (!Array.isArray(parts) || parts.length === 0 || parts.length > MAX_PARTS || !parts.every(isPart)) {
    throw new SchemeError('BAD_OUTPUT', 'Model returned an invalid color scheme');
  }
  return {
    mock: false,
    summary: String(data.summary ?? ''),
    harmony: String(data.harmony ?? ''),
    parts,
    tips: Array.isArray(data.tips) ? data.tips.map(String) : [],
  };
}

export async function generateScheme({ client, modelId, imageBytes, format, mood, notes }) {
  const response = await client.send(new ConverseCommand({
    modelId,
    system: [{ text: SYSTEM_PROMPT }],
    messages: [{
      role: 'user',
      content: [
        { image: { format, source: { bytes: imageBytes } } },
        { text: buildPrompt(mood, notes) },
      ],
    }],
    inferenceConfig: { maxTokens: 2000, temperature: 0.4 },
  }));
  const text = response.output?.message?.content?.find((c) => c.text)?.text ?? '';
  return parseScheme(text);
}
