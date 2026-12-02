# Mini Palette

Snap a photo of your unpainted miniature and get a beginner-friendly color scheme: a **shade / base / highlight** trio for each part of the figure, plus a plain-language reason why the colors work together.

## How it works

```
Browser ── photo (downscaled to 1568px JPEG) + mood + notes ──▶ Express /api/scheme
                                                                    │ validate type, size, mood
                                                                    ▼
                                                     Amazon Bedrock Converse API
                                                     (Claude, image + text input)
                                                                    │ strict JSON reply
                                                                    ▼
                                            parse + validate (hex format, 2-8 parts)
                                                                    │
                                     match each color to real paints (CIEDE2000,
                                     Citadel / Vallejo / Army Painter, 859 paints)
                                                                    │
Browser ◀──── swatch cards + closest paint per brand ◀──────────────┘
```

The model designs the scheme; deterministic code grounds it in real products. The model never names paints itself, so it can't invent one.

- `src/scheme.js`: prompt, Bedrock Converse call, and JSON validation
- `src/paints.js`: sRGB to CIELAB, CIEDE2000 color difference, closest paint per brand
- `src/app.js`: HTTP API with input validation and error mapping (400 / 422 / 502)
- `data/paints.json`: opaque brush paints (washes, contrast, primers, airbrush and metallics excluded), built by `scripts/build-paints.mjs`
- `public/`: static UI, no build step

### Reusable pattern

**Image in, validated structured JSON out.** The model is told to return one JSON shape; the server pulls the JSON out of the reply even if it is wrapped in prose, checks every field, and never renders unvalidated output. Swap the prompt and the validator to reuse this for other vision tasks (outfit palettes, room colors, plant ID).

## Run it

Requires Node 20+ and an AWS account with Bedrock model access to a Claude model that accepts images.

```bash
npm install
cp .env.example .env   # set AWS_REGION and BEDROCK_MODEL_ID
aws configure          # or any standard AWS credential source
npm start              # http://localhost:3000
```

Try the UI without AWS (fixed sample scheme labeled "mock mode", no cost):

```bash
MOCK_BEDROCK=1 npm start
```

Tests:

```bash
npm test
```

## Paint data

Paint colors come from [Arcturus5404/miniature-paints](https://github.com/Arcturus5404/miniature-paints) (MIT License, Copyright (c) 2022 Rick Fleuren). Hex values are on-screen approximations of real paint colors.
