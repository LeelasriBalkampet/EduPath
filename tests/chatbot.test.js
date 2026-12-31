import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectLanguage, selectVoice, plainSpeechText, speechChunks } from '../src/utils/chatbot.js';
test('speech selects the language of the response, not just current preference', () => {
  assert.equal(detectLanguage('ఇది ఒక ఉదాహరణ', 'hi'), 'te');
  assert.equal(detectLanguage('यह एक उदाहरण है', 'en'), 'hi');
  assert.equal(detectLanguage('Explain SQL', 'en'), 'en');
});
test('selects a matching browser voice and never chooses English for regional text', () => {
  const voices = [{ lang: 'en-US' }, { lang: 'te-IN' }, { lang: 'hi-IN' }];
  assert.equal(selectVoice(voices, 'te'), voices[1]);
  assert.equal(selectVoice(voices, 'hi'), voices[2]);
  assert.equal(selectVoice(voices.slice(0, 1), 'hi'), null);
});
test('speech removes Markdown formatting without stripping multiplication', () => {
  assert.equal(plainSpeechText('**Example:** 3 * 4'), 'Example: 3 * 4');
  assert.equal(plainSpeechText('### Heading\n- **Key** point'), 'Heading. Key point');
});
test('chunks long text in manageable units', () => {
  const message = 'word '.repeat(120).trim();
  const chunks = speechChunks(message);
  assert.ok(chunks.every(c => c.length <= 190));
  assert.equal(chunks.join(' '), message);
});
