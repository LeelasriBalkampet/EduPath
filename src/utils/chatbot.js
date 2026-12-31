export const LANG_MAP = { en: "en-US", hi: "hi-IN", te: "te-IN" };

export function detectLanguage(text, fallback = "en") {
  const hindi = (text.match(/[\u0900-\u097f]/g) || []).length;
  const telugu = (text.match(/[\u0c00-\u0c7f]/g) || []).length;
  return telugu > hindi ? "te" : hindi > 0 ? "hi" : LANG_MAP[fallback] ? fallback : "en";
}

export function plainSpeechText(text) {
  return text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^```[^\n]*$/gm, "")
    .replace(/^\s{0,3}(?:#{1,6}\s+|[-*+]\s+|>\s?)/gm, "")
    .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, "$1$2")
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,!?;:]|$)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\n+/g, ". ").replace(/\s+/g, " ").trim();
}

export function selectVoice(voices, language) {
  const locale = LANG_MAP[language] || LANG_MAP.en;
  return voices.find(v => v.lang?.toLowerCase() === locale.toLowerCase())
    || voices.find(v => v.lang?.toLowerCase().split(/[-_]/)[0] === language)
    || null;
}

export function speechChunks(text, size = 190) {
  const parts = [];
  let remaining = text.trim();
  while (remaining.length > size) {
    let end = remaining.lastIndexOf(" ", size);
    if (end < size / 3) {
      // Split at a grapheme boundary for scripts with combining marks.
      const graphemes = typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(remaining)] : null;
      end = graphemes ? (graphemes.find(g => g.index >= size)?.index || remaining.length) : size;
    }
    parts.push(remaining.slice(0, end));
    remaining = remaining.slice(end).trim();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

let active = null;
let utterance = null;

export function stopSpeaking() {
  active?.abort();
  active = null;
  window.speechSynthesis?.cancel();
  utterance = null;
}

function waitForVoice(synth, language, signal) {
  return new Promise(resolve => {
    let timer;
    function finish() {
      clearTimeout(timer);
      synth.removeEventListener?.("voiceschanged", changed);
      signal.removeEventListener("abort", finish);
      resolve(signal.aborted ? null : selectVoice(synth.getVoices(), language));
    }
    function changed() {
      if (selectVoice(synth.getVoices(), language)) finish();
    }
    if (signal.aborted || selectVoice(synth.getVoices(), language)) return finish();
    synth.addEventListener?.("voiceschanged", changed);
    signal.addEventListener("abort", finish, { once: true });
    timer = setTimeout(finish, 2000);
  });
}

export async function speak(text, preferredLanguage, { onEnd, onError, onlineSpeech, onStatus, forceOnline = false, onAudioReady } = {}) {
  stopSpeaking();
  const controller = new AbortController();
  active = controller;
  const { signal } = controller;
  const clean = plainSpeechText(text);
  const language = detectLanguage(clean, preferredLanguage);
  const synth = window.speechSynthesis;
  try {
    if (!clean) throw new Error("There is no text to read.");
    let nativeWorked = false;
    if (!forceOnline && synth && window.SpeechSynthesisUtterance) {
      const voice = await waitForVoice(synth, language, signal);
      if (signal.aborted) return;
      if (voice) {
        try {
          onStatus?.("Speaking");
          for (const chunk of speechChunks(clean)) {
            if (signal.aborted) return;
            await new Promise((resolve, reject) => {
              const u = new SpeechSynthesisUtterance(chunk);
              utterance = u;
              u.voice = voice;
              u.lang = voice.lang;
              u.rate = 0.95;
              function cleanup() { clearTimeout(timer); signal.removeEventListener("abort", cancel); }
              function cancel() { cleanup(); resolve(); }
              const timer = setTimeout(() => { cleanup(); synth.cancel(); reject(new Error("Browser voice timed out.")); }, 45000);
              u.onend = () => { cleanup(); resolve(); };
              u.onerror = () => { cleanup(); reject(new Error("Browser voice could not play.")); };
              signal.addEventListener("abort", cancel, { once: true });
              synth.speak(u);
            });
          }
          nativeWorked = true;
        } catch {
          if (!signal.aborted) synth.cancel();
        }
      }
    }
    if (signal.aborted) return;
    if (!nativeWorked) {
      if (!onlineSpeech) throw new Error("No matching browser voice. Enable online speech or install a matching language voice.");
      if (clean.length > 4000) throw new Error("This answer is too long for online speech. Ask for a shorter explanation.");
      onStatus?.("Preparing audio");
      const result = await onlineSpeech(clean, language, signal);
      if (signal.aborted) return;
      if (result.mimeType !== "audio/wav" || !result.audioBase64) throw new Error("Speech audio was unavailable.");
      const bytes = Uint8Array.from(atob(result.audioBase64), c => c.charCodeAt(0));
      const objectUrl=URL.createObjectURL(new Blob([bytes],{type:"audio/wav"}));
      const audio = new Audio(objectUrl);
      // Browsers can block autoplay after an async network request. Present an explicit
      // player instead of relying on gesture state that has already expired.
      if(onAudioReady){onAudioReady(objectUrl);onStatus?.("Audio ready");return;}
      await new Promise((resolve, reject) => {
        const cancel = () => { audio.pause(); audio.removeAttribute("src"); audio.load(); if(!onAudioReady)URL.revokeObjectURL(objectUrl);resolve(); };
        signal.addEventListener("abort", cancel, { once: true });
        audio.onended = () => { signal.removeEventListener("abort", cancel);if(!onAudioReady)URL.revokeObjectURL(objectUrl);resolve(); };
        audio.onerror = () => { signal.removeEventListener("abort", cancel); reject(new Error("Audio could not play.")); };
        audio.play().then(() => onStatus?.("Speaking")).catch(() => {
          signal.removeEventListener("abort", cancel);
          if (signal.aborted) return resolve();
          // Offer a user-initiated playback control when autoplay is blocked.
          onStatus?.("Ready to play");
          reject(Object.assign(new Error("Press play below to listen."), { audioSrc: audio.src }));
        });
      });
    }
  } catch (error) {
    if (!signal.aborted) onError?.(error);
  } finally {
    if (active === controller) {
      active = null;
      onEnd?.();
    }
  }
}

export function startListening(onResult, onEnd, language = "en", onError) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) { onError?.("Microphone recognition isn't supported in this browser."); onEnd?.(); return null; }
  const recognition = new Recognition();
  recognition.lang = LANG_MAP[language] || LANG_MAP.en;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;
  recognition.onresult = event => onResult?.(event.results[0][0].transcript);
  recognition.onend = () => onEnd?.();
  recognition.onerror = event => { onError?.("Microphone: " + event.error + ". Check browser permissions."); onEnd?.(); };
  try { recognition.start(); return recognition; }
  catch { onError?.("Microphone could not start."); onEnd?.(); return null; }
}

export function stopListening(recognition) {
  try { recognition?.stop(); } catch { /* already stopped */ }
}
