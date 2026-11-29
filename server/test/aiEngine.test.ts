import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';

// A fake OpenAI "create completion" function the tests control.
const { createCompletion } = vi.hoisted(() => ({ createCompletion: vi.fn() }));

// Replace the openai package: new OpenAI() returns an object using our fake.
vi.mock('openai', () => ({
  default: vi.fn(function () {
    return { chat: { completions: { create: createCompletion } } };
  }),
}));

import { generateLocalizedPitch } from '../src/aiEngine.js';

afterEach(() => {
  vi.clearAllMocks();
});

// Shapes a reply the way OpenAI returns it.
const aiReply = (content: string | null) => ({ choices: [{ message: { content } }] });

test('returns the AI pitch and sends a prompt with the product, prices and country', async () => {
  createCompletion.mockResolvedValue(aiReply('Pitch text'));

  const pitch = await generateLocalizedPitch('Ebook', '₦ 40,170', 30, 'NG');

  assert.equal(pitch, 'Pitch text');
  const request = createCompletion.mock.calls[0][0];
  assert.equal(request.model, 'gpt-4o-mini');
  assert.equal(request.messages.length, 1);
  assert.equal(request.messages[0].role, 'user');
  for (const expected of ['"Ebook"', '₦ 40,170', '$30 USD', 'NG']) {
    assert.ok(request.messages[0].content.includes(expected), `prompt is missing ${expected}`);
  }
});

test('falls back to a generic line when the AI returns no text', async () => {
  createCompletion.mockResolvedValue(aiReply(null));
  const pitch = await generateLocalizedPitch('Ebook', '₦ 40,170', 30, 'NG');
  assert.equal(pitch, 'Special local pricing available!');
});

test('falls back to a price line when the AI call fails', async () => {
  createCompletion.mockRejectedValue(new Error('rate limited'));
  const pitch = await generateLocalizedPitch('Ebook', '₦ 40,170', 30, 'NG');
  assert.equal(pitch, 'Get it now for just ₦ 40,170!');
});
