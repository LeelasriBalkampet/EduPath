import { useState, useRef, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { speak, stopSpeaking, startListening, stopListening } from "../../utils/chatbot";
import { Send, Volume2, VolumeX, Mic, MicOff, BookOpen, User, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import api from "../../utils/api";

const COPY = {
  en: { greeting: "What would you like to learn today?", detail: "Ask about any subject, request an example, or work through a concept step by step.", placeholder: "Ask a question about any subject…", choices: ["Explain photosynthesis", "How do database joins work?", "Help me understand probability"] },
  hi: { greeting: "आज आप क्या सीखना चाहते हैं?", detail: "किसी भी विषय पर सवाल पूछें, उदाहरण माँगें या किसी अवधारणा को चरणबद्ध तरीके से समझें।", placeholder: "किसी भी विषय पर सवाल पूछें…", choices: ["प्रकाश संश्लेषण समझाइए", "डेटाबेस जॉइन कैसे काम करते हैं?", "प्रायिकता समझाइए"] },
  te: { greeting: "ఈ రోజు మీరు ఏమి నేర్చుకోవాలనుకుంటున్నారు?", detail: "ఏ విషయంపైనైనా ప్రశ్న అడగండి, ఉదాహరణ కోరండి లేదా ఒక అంశాన్ని దశలవారీగా నేర్చుకోండి.", placeholder: "ఏ విషయంపైనైనా ప్రశ్న అడగండి…", choices: ["కిరణజన్య సంయోగక్రియను వివరించండి", "డేటాబేస్ జాయిన్లు ఎలా పనిచేస్తాయి?", "సంభావ్యతను వివరించండి"] }
};
const NAMES = { en: "English", hi: "हिंदी", te: "తెలుగు" };
export default function StudentChat() {
  const { currentStudent } = useAuth();
  const studentId = currentStudent?.id || currentStudent?._id;
  const language = currentStudent?.preferredLanguage || "en";
  const copy = COPY[language] || COPY.en;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [speechStatus, setSpeechStatus] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [audioSrc, setAudioSrc] = useState("");
  const [cloudVoice, setCloudVoice] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const messagePane = useRef(null);
  const recognitionRef = useRef(null);
  const sendInFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    let cancelled = false;
    setLoadingHistory(true);
    setHistoryError("");
    if (!studentId) { setLoadingHistory(false); return; }
    api.chat.getHistory(studentId).then(data => {
      if (!cancelled) setMessages((data.messages || []).filter(m => m.role === "assistant" || m.role === "user").map(m => ({
        id: m._id || crypto.randomUUID(), role: m.role, content: m.content, language: m.language || "en"
      })));
    }).catch(() => { if (!cancelled) setHistoryError("Previous messages couldn't be loaded. You can still ask a question."); })
      .finally(() => { if (!cancelled) setLoadingHistory(false); });
    return () => { cancelled = true; };
  }, [studentId]);

  useEffect(() => {
    if (messagePane.current) messagePane.current.scrollTop = messagePane.current.scrollHeight;
  }, [messages, isTyping]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stopSpeaking(); stopListening(recognitionRef.current); };
  }, []);

  async function handleSend(text = input) {
    const question = text.trim();
    if (!question || sendInFlight.current || loadingHistory) return;
    sendInFlight.current = true;
    setMessages(prev => [...prev, { id: crypto.randomUUID(), role: "user", content: question, language }]);
    setInput("");
    setIsTyping(true);
    try {
      const data = await api.chat.sendMessage(question, language);
      const content = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("\n").trim();
      if (!content) throw new Error("The tutor did not return an answer. Please try again.");
      if (mounted.current) setMessages(prev => [...prev, { id: crypto.randomUUID(), role: "assistant", content, language }]);
    } catch (error) {
      if (mounted.current) setMessages(prev => [...prev, { id: crypto.randomUUID(), role: "assistant", content: error.message || "The tutor is unavailable. Try again.", language, error: true }]);
    } finally {
      sendInFlight.current = false;
      if (mounted.current) setIsTyping(false);
    }
  }

  function handleSpeak(message) {
    stopSpeaking();
    setAudioSrc("");
    setSpeechError("");
    if (speakingId === message.id) { setSpeakingId(null); return; }
    setSpeakingId(message.id);
    setSpeechStatus("Preparing");
    speak(message.content, message.language || language, {
      onlineSpeech: cloudVoice ? api.chat.speech : undefined,
      onStatus: setSpeechStatus,
      onEnd: () => setSpeakingId(null),
      onError: error => { setSpeechError(error.message); if (error.audioSrc) setAudioSrc(error.audioSrc); }
    });
  }

  function handleMic() {
    if (isListening) { stopListening(recognitionRef.current); setIsListening(false); return; }
    setSpeechError("");
    setIsListening(true);
    recognitionRef.current = startListening(
      transcript => setInput(prev => (prev ? prev + " " : "") + transcript),
      () => { setIsListening(false); recognitionRef.current = null; },
      language, setSpeechError
    );
  }

  return (
    <section className="tutor-panel">
      <div className="tutor-bar">
        <div className="flex items-center gap-3">
          <span className="app-icon"><BookOpen size={19} /></span>
          <div><h2 className="font-semibold">AI Study Tutor</h2><p className="text-xs text-muted-foreground">Response language: {NAMES[language]}</p></div>
        </div>
        <label className="text-xs flex gap-2 items-center cursor-pointer" title="If your device has no matching voice, send the selected answer to Gemini for speech generation.">
          <input type="checkbox" checked={cloudVoice} onChange={e => setCloudVoice(e.target.checked)} className="accent-primary" />
          Online voice fallback
        </label>
      </div>
      <div ref={messagePane} className="tutor-messages" aria-live="polite">
        {loadingHistory ? <div className="flex items-center gap-2 text-muted-foreground py-8 justify-center"><Loader2 className="animate-spin" size={18} /> Loading conversation…</div> : null}
        {historyError && <p className="text-sm text-muted-foreground">{historyError}</p>}
        {!loadingHistory && !messages.length && (
          <div className="tutor-empty">
            <span className="app-icon tutor-empty-icon"><BookOpen size={26} /></span>
            <h2>{copy.greeting}</h2>
            <p>{copy.detail}</p>
            <div className="tutor-prompts">{copy.choices.map(question => <button key={question} onClick={() => handleSend(question)}>{question}<Send size={14} /></button>)}</div>
          </div>
        )}
        {messages.map(m => (
          <div key={m.id} className={`tutor-message ${m.role === "user" ? "is-user" : ""}`}>
            {m.role === "assistant" && <span className="tutor-avatar"><BookOpen size={16} /></span>}
            <div className="tutor-message-body">
              <div className={`tutor-bubble ${m.role === "assistant" ? "tutor-markdown" : ""}`} lang={m.language}>
                {m.role === "assistant" ? <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{ a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" /> }}>{m.content}</ReactMarkdown> : m.content}
              </div>
              {m.role === "assistant" && !m.error && <button className="tutor-listen" onClick={() => handleSpeak(m)} aria-pressed={speakingId === m.id}>
                {speakingId === m.id ? <VolumeX size={15} /> : <Volume2 size={15} />}
                {speakingId === m.id ? speechStatus + " · Stop" : "Listen"}
              </button>}
            </div>
            {m.role === "user" && <span className="tutor-avatar user-avatar"><User size={16} /></span>}
          </div>
        ))}
        {isTyping && <div className="flex gap-2 items-center text-muted-foreground text-sm"><Loader2 size={17} className="animate-spin" /> Preparing your explanation…</div>}
      </div>
      <div className="tutor-compose">
        {speechError && <p role="status" className="text-sm mb-2 text-destructive">{speechError}</p>}
        {audioSrc && <audio controls src={audioSrc} className="w-full mb-2" />}
        {cloudVoice && <p className="text-xs mb-2 text-muted-foreground">If a local voice is unavailable, the selected answer will be sent to Gemini. API access and quota are required.</p>}
        {isListening && <p className="text-xs mb-2 text-primary">Listening… speak now.</p>}
        <form className="flex items-center gap-2" onSubmit={e => { e.preventDefault(); handleSend(); }}>
          <button type="button" className={`tutor-control ${isListening ? "text-destructive" : ""}`} onClick={handleMic} title={isListening ? "Stop microphone" : "Speak your question"} aria-label={isListening ? "Stop microphone" : "Speak your question"}>{isListening ? <MicOff size={19} /> : <Mic size={19} />}</button>
          <input value={input} onChange={e => setInput(e.target.value)} placeholder={copy.placeholder} className="min-w-0 flex-1 border rounded-lg px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" maxLength={4000} disabled={isListening} aria-label="Your question" />
          <button type="submit" className="app-button shrink-0" disabled={!input.trim() || isListening || isTyping || loadingHistory} aria-label="Send"><Send size={18} /><span className="hidden sm:inline">Send</span></button>
        </form>
        <p className="text-xs text-muted-foreground mt-2">AI explanations may contain errors. Verify important information with your course materials.</p>
      </div>
    </section>
  );
}
