// Uses the documented Gemini Interactions audio response format.
// A user-requested AI tutor answer is the only content passed to this provider.
async function generateSpeech(text, fetchImpl = fetch) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        const error = new Error('No matching browser voice. Configure GEMINI_API_KEY on the backend to enable online speech.');
        error.status = 503;
        throw error;
    }
    const response = await fetchImpl('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        signal: AbortSignal.timeout(65000),
        body: JSON.stringify({
            model: process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts',
            input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
            response_format: { type: 'audio', mime_type: 'audio/wav' },
            generation_config: { speech_config: [{ voice: 'Kore' }] },
            store: false
        })
    });
    if (!response.ok) {
        const e = new Error(response.status === 429 ? 'Online speech quota reached. Try again later.' : 'Online speech is unavailable. Check Gemini key and TTS model access.');
        e.status = response.status === 429 ? 429 : 502;
        throw e;
    }
    const data = await response.json();
    const audio = (data.steps || []).filter(s => s.type === 'model_output').flatMap(s => s.content || []).filter(c => c.type === 'audio').at(-1);
    if (typeof audio?.data !== 'string' || audio.data.length > 32_000_000) throw new Error('No usable speech audio returned.');
    const bytes = Buffer.from(audio.data, 'base64');
    if (bytes.length < 44 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') throw new Error('Unexpected speech audio format.');
    return { audioBase64: bytes.toString('base64'), mimeType: 'audio/wav' };
}
module.exports = { generateSpeech };
