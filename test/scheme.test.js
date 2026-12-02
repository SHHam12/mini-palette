import { describe, it, expect, vi } from 'vitest';
import { buildPrompt, parseScheme, generateScheme, SchemeError } from '../src/scheme.js';

const validScheme = {
  summary: 'Warm cloak against cool steel armor.',
  harmony: 'complementary',
  parts: [
    {
      name: 'Cloak',
      base: { hex: '#8B2E2E', label: 'Deep red' },
      shade: { hex: '#4A1414', label: 'Dark maroon' },
      highlight: { hex: '#C45A4A', label: 'Brick red' },
      why: 'Red pops against the blue-grey armor.',
    },
  ],
  tips: ['Thin your paints with water.'],
};

describe('buildPrompt', () => {
  it('includes the mood guidance and user notes', () => {
    const prompt = buildPrompt('grimdark', 'fire theme');
    expect(prompt).toMatch(/grimdark/i);
    expect(prompt).toContain('fire theme');
  });
});

describe('parseScheme', () => {
  it('parses plain JSON', () => {
    expect(parseScheme(JSON.stringify(validScheme))).toEqual({ mock: false, ...validScheme });
  });

  it('parses JSON wrapped in a code fence with surrounding prose', () => {
    const text = 'Here you go:\n```json\n' + JSON.stringify(validScheme) + '\n```\nEnjoy!';
    expect(parseScheme(text)).toEqual({ mock: false, ...validScheme });
  });

  it('throws NO_MINIATURE when the model reports no figure', () => {
    const text = JSON.stringify({ error: 'no_miniature', message: 'This looks like a cat.' });
    expect(() => parseScheme(text)).toThrow(expect.objectContaining({ code: 'NO_MINIATURE' }));
  });

  it('throws BAD_OUTPUT on invalid hex', () => {
    const bad = structuredClone(validScheme);
    bad.parts[0].shade.hex = 'dark red';
    expect(() => parseScheme(JSON.stringify(bad))).toThrow(expect.objectContaining({ code: 'BAD_OUTPUT' }));
  });

  it('throws BAD_OUTPUT on non-JSON text', () => {
    expect(() => parseScheme('Sorry, I cannot help.')).toThrow(SchemeError);
  });

  it('throws BAD_OUTPUT when parts is empty', () => {
    expect(() => parseScheme(JSON.stringify({ ...validScheme, parts: [] }))).toThrow(
      expect.objectContaining({ code: 'BAD_OUTPUT' }),
    );
  });
});

describe('generateScheme', () => {
  it('sends the image and prompt to Bedrock Converse and parses the reply', async () => {
    const send = vi.fn().mockResolvedValue({
      output: { message: { content: [{ text: JSON.stringify(validScheme) }] } },
    });
    const imageBytes = Buffer.from([1, 2, 3]);

    const result = await generateScheme({
      client: { send },
      modelId: 'test-model',
      imageBytes,
      format: 'jpeg',
      mood: 'heroic',
      notes: '',
    });

    expect(result).toEqual({ mock: false, ...validScheme });
    const input = send.mock.calls[0][0].input;
    expect(input.modelId).toBe('test-model');
    const content = input.messages[0].content;
    expect(content[0].image).toEqual({ format: 'jpeg', source: { bytes: imageBytes } });
    expect(content[1].text).toMatch(/heroic/i);
  });
});

describe('mockScheme', () => {
  it('is flagged as mock so the UI can label it', async () => {
    const { mockScheme } = await import('../src/mock.js');
    expect((await mockScheme()).mock).toBe(true);
  });
});
