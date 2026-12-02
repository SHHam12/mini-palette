import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { SchemeError } from '../src/scheme.js';

const tinyJpeg = `data:image/jpeg;base64,${Buffer.from('fake-image').toString('base64')}`;
const scheme = { summary: 's', harmony: 'h', parts: [], tips: [] };

function post(app, body) {
  return request(app).post('/api/scheme').send(body);
}

describe('POST /api/scheme', () => {
  it('returns the scheme and passes decoded image to generate', async () => {
    const generate = vi.fn().mockResolvedValue(scheme);
    const res = await post(createApp({ generate }), { image: tinyJpeg, mood: 'heroic', notes: 'gold trim' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(scheme);
    const arg = generate.mock.calls[0][0];
    expect(arg.format).toBe('jpeg');
    expect(arg.imageBytes.toString()).toBe('fake-image');
    expect(arg.mood).toBe('heroic');
    expect(arg.notes).toBe('gold trim');
  });

  it('rejects an unsupported image type without calling generate', async () => {
    const generate = vi.fn();
    const res = await post(createApp({ generate }), { image: 'data:image/gif;base64,AAAA', mood: 'heroic' });
    expect(res.status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
  });

  it('rejects an image over 3.75 MB', async () => {
    const generate = vi.fn();
    const big = `data:image/jpeg;base64,${Buffer.alloc(3_900_000).toString('base64')}`;
    const res = await post(createApp({ generate }), { image: big, mood: 'heroic' });
    expect(res.status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
  });

  it('rejects an unknown mood', async () => {
    const res = await post(createApp({ generate: vi.fn() }), { image: tinyJpeg, mood: 'neon' });
    expect(res.status).toBe(400);
  });

  it('rejects notes longer than 200 characters', async () => {
    const res = await post(createApp({ generate: vi.fn() }), { image: tinyJpeg, mood: 'natural', notes: 'x'.repeat(201) });
    expect(res.status).toBe(400);
  });

  it('maps NO_MINIATURE to 422 with the model message', async () => {
    const generate = vi.fn().mockRejectedValue(new SchemeError('NO_MINIATURE', 'That is a cat.'));
    const res = await post(createApp({ generate }), { image: tinyJpeg, mood: 'natural' });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('That is a cat.');
  });

  it('maps Bedrock failures to 502 without leaking details', async () => {
    const generate = vi.fn().mockRejectedValue(Object.assign(new Error('arn:aws:secret-detail'), { name: 'AccessDeniedException' }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await post(createApp({ generate }), { image: tinyJpeg, mood: 'natural' });
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toContain('arn:aws');
  });
});
