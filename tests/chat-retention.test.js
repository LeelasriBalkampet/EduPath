import test from 'node:test';
import assert from 'node:assert/strict';
import { recentChatMessages, CHAT_RETENTION_MS, MAX_CHAT_MESSAGES } from '../src/utils/chatRetention.js';

test('the open chat hides messages at their 24-hour expiry and caps visible history', () => {
  const now = Date.parse('2026-12-31T10:00:00Z');
  const old = { timestamp: new Date(now - CHAT_RETENTION_MS).toISOString() };
  const newMessage = { timestamp: new Date(now - CHAT_RETENTION_MS + 1).toISOString() };
  assert.deepEqual(recentChatMessages([old, newMessage, {}], now), [newMessage]);
  assert.equal(recentChatMessages(Array.from({ length: 110 }, () => newMessage), now).length, MAX_CHAT_MESSAGES);
});
