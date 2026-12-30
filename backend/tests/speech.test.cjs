const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateSpeech } = require('../services/speech.cjs');

test('speech handles Gemini WAV response using server-only key', async () => {
  const old = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only-key';
  try {
    const wav = Buffer.alloc(44); wav.write('RIFF', 0); wav.write('WAVE', 8);
    const output = await generateSpeech('నమస్కారం', async (url, opts) => {
      assert.equal(opts.headers['x-goog-api-key'], 'test-only-key');
      assert.equal(JSON.parse(opts.body).input[0].content[0].text, 'నమస్కారం');
      return { ok: true, json: async () => ({ steps: [{ type: 'model_output', content: [{ type: 'audio', data: wav.toString('base64') }] }] }) };
    });
    assert.equal(output.mimeType, 'audio/wav');
    assert.equal(output.audioBase64, wav.toString('base64'));
  } finally { if (old === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = old; }
});

test('speech gives explicit error if no Gemini key configured', async () => {
  const old = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try { await assert.rejects(generateSpeech('Hello'), { status: 503 }); }
  finally { if (old !== undefined) process.env.GEMINI_API_KEY = old; }
});
