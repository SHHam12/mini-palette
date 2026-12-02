import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { createApp } from './app.js';
import { generateScheme } from './scheme.js';
import { mockScheme } from './mock.js';
import { attachPaints, loadCatalog, withLab } from './paints.js';

const port = Number(process.env.PORT) || 3000;
const useMock = process.env.MOCK_BEDROCK === '1';
const modelId = process.env.BEDROCK_MODEL_ID;

if (!useMock && !modelId) {
  console.error('Set BEDROCK_MODEL_ID in .env (or MOCK_BEDROCK=1 to run without AWS).');
  process.exit(1);
}

const client = useMock ? null : new BedrockRuntimeClient({ region: process.env.AWS_REGION });
const design = useMock
  ? mockScheme
  : (input) => generateScheme({ client, modelId, ...input });
const catalog = withLab(loadCatalog());
const generate = async (input) => attachPaints(await design(input), catalog);

createApp({ generate }).listen(port, () => {
  process.stdout.write(`Mini Palette on http://localhost:${port}${useMock ? ' (mock mode)' : ''}\n`);
});
