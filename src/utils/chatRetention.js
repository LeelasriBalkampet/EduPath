// Keep the open conversation consistent with server-side rolling retention.
export const CHAT_RETENTION_MS = 24 * 60 * 60 * 1000;
export const MAX_CHAT_MESSAGES = 100;

export function recentChatMessages(messages, now = Date.now()) {
  return messages.filter(m => m.timestamp && Number(new Date(m.timestamp)) > now - CHAT_RETENTION_MS).slice(-MAX_CHAT_MESSAGES);
}
