import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, MicOff, Loader2, Volume2, VolumeX, Settings2 } from "lucide-react";
import { chat } from "../lib/api/chat.functions";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Me-Bot — Voice Interview Bot" },
      {
        name: "description",
        content:
          "Ask interview questions out loud and hear answers in my voice. Powered by browser speech + AI.",
      },
    ],
  }),
  component: Index,
});

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTED = [
  "What should we know about your life story in a few sentences?",
  "What's your #1 superpower?",
  "What are the top 3 areas you'd like to grow in?",
  "What misconception do your coworkers have about you?",
  "How do you push your boundaries and limits?",
];

function Index() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [persona, setPersona] = useState("");

  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const speechSupported = useMemo(() => {
    if (typeof window === "undefined") return false;
    return Boolean(
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition,
    );
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, interim]);

  useEffect(() => {
    // Load saved persona
    try {
      const p = localStorage.getItem("mebot.persona");
      if (p) setPersona(p);
    } catch {}
  }, []);

  function speak(text: string) {
    if (muted || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    // Strip symbols/punctuation that shouldn't be spoken aloud
    const spoken = text
      .replace(/[`?><"'{}\[\]*!~)(#@^_|\\/+=$%&]/g, " ")
      .replace(/\s+([.,;:])/g, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();
    const u = new SpeechSynthesisUtterance(spoken);
    // Slightly faster pace with lower pitch for a soothing male tone
    u.rate = 1.1;
    u.pitch = 0.9;
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    // Prefer a male English voice for a soothing tone
    const voices = window.speechSynthesis.getVoices();
    const maleVoice =
      voices.find((v) => /\bMale\b/i.test(v.name) && v.lang?.startsWith("en")) ||
      voices.find((v) => /\b(David|Mark|Paul|Daniel|George|Alex|Tom|James|John)\b/i.test(v.name)) ||
      voices.find((v) => v.lang?.startsWith("en") && /\b(Male|Man)\b/i.test(v.name));
    if (maleVoice) {
      u.voice = maleVoice;
    } else {
      // Fallback to any natural English voice
      const preferred =
        voices.find((v) => /Google.*US English/i.test(v.name)) ||
        voices.find((v) => /Natural|Neural/i.test(v.name)) ||
        voices.find((v) => v.lang?.startsWith("en"));
      if (preferred) u.voice = preferred;
    }
    window.speechSynthesis.speak(u);
  }

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || thinking) return;
    setError(null);
    const next: Msg[] = [...messages, { role: "user", content: clean }];
    setMessages(next);
    setThinking(true);
    try {
      const { reply } = await chat({
        data: { messages: next, persona: persona || undefined },
      });
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
      speak(reply);
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong");
    } finally {
      setThinking(false);
    }
  }

  function startListening() {
    if (!speechSupported) {
      setError(
        "Speech recognition isn't supported in this browser. Try Chrome or Edge on desktop, or type below.",
      );
      return;
    }
    setError(null);
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (ev: any) => {
      let interimText = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finalText += t;
        else interimText += t;
      }
      setInterim(interimText);
    };
    rec.onerror = (ev: any) => {
      setError(`Mic error: ${ev.error ?? "unknown"}`);
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
      setInterim("");
      if (finalText.trim()) sendMessage(finalText);
    };
    recognitionRef.current = rec;
    setListening(true);
    window.speechSynthesis?.cancel();
    rec.start();
  }

  function stopListening() {
    recognitionRef.current?.stop();
  }

  function toggleMute() {
    if (!muted) window.speechSynthesis?.cancel();
    setMuted((m) => !m);
  }

  function savePersona() {
    try {
      localStorage.setItem("mebot.persona", persona);
    } catch {}
    setShowSettings(false);
  }

  const [typed, setTyped] = useState("");

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0a0a1a] text-slate-100">
      {/* Animated fictional background */}
      <div className="pointer-events-none absolute inset-0">
        {/* Deep cosmic gradient base */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_#1a1a3e_0%,_#0a0a1a_50%,_#050510_100%)]" />

        {/* Floating orbs */}
        <div
          className="absolute left-[10%] top-[15%] h-72 w-72 rounded-full opacity-30 blur-3xl"
          style={{
            background: "radial-gradient(circle, #4f46e5 0%, transparent 70%)",
            animation: "float 8s ease-in-out infinite",
          }}
        />
        <div
          className="absolute bottom-[20%] right-[10%] h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{
            background: "radial-gradient(circle, #7c3aed 0%, transparent 70%)",
            animation: "float 10s ease-in-out infinite reverse",
          }}
        />
        <div
          className="absolute left-[60%] top-[60%] h-64 w-64 rounded-full opacity-25 blur-3xl"
          style={{
            background: "radial-gradient(circle, #0ea5e9 0%, transparent 70%)",
            animation: "float 12s ease-in-out infinite 2s",
          }}
        />

        {/* Subtle grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />

        {/* Animated ring */}
        <div
          className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full border opacity-[0.06]"
          style={{
            borderColor: "rgba(147, 51, 234, 0.3)",
            animation: "pulse-ring 6s ease-in-out infinite",
          }}
        />
        <div
          className="absolute left-1/2 top-1/2 h-[800px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full border opacity-[0.04]"
          style={{
            borderColor: "rgba(79, 70, 229, 0.3)",
            animation: "pulse-ring 8s ease-in-out infinite 1s",
          }}
        />
      </div>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-30px) scale(1.05); }
        }
        @keyframes pulse-ring {
          0%, 100% { transform: translate(-50%, -50%) scale(1); opacity: 0.06; }
          50% { transform: translate(-50%, -50%) scale(1.08); opacity: 0.03; }
        }
      `}</style>

      <main className="relative z-10 mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8 sm:py-12">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Me-Bot</h1>
            <p className="mt-1 text-sm text-slate-300">
              Hello, How may I help you!
            </p>
          </div>
          <button
            onClick={() => setShowSettings((s) => !s)}
            className="rounded-full p-2 text-slate-400 hover:bg-white/10 hover:text-slate-100"
            aria-label="Settings"
          >
            <Settings2 className="h-5 w-5" />
          </button>
        </header>

        {showSettings && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-lg backdrop-blur-md">
            <h2 className="text-sm font-semibold text-slate-100">Persona (optional)</h2>
            <p className="mt-1 text-xs text-slate-400">
              Paste a short bio so the bot answers as you. Leave blank to use the default
              demo persona.
            </p>
            <Textarea
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
              placeholder="e.g. I'm Jane, a product designer who…"
              className="mt-3 min-h-32 border-white/10 bg-white/5 text-slate-200 placeholder:text-slate-500"
            />
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowSettings(false)} className="text-slate-300 hover:bg-white/10 hover:text-slate-100">
                Cancel
              </Button>
              <Button onClick={savePersona}>Save</Button>
            </div>
          </div>
        )}

        <section
          ref={scrollRef}
          className="min-h-[280px] max-h-[50vh] overflow-y-auto rounded-2xl border border-white/10 bg-white/5 p-4 shadow-lg backdrop-blur-md"
        >
          {messages.length === 0 && !interim ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-400">Try asking:</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED.map((q) => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ul className="space-y-3">
              {messages.map((m, i) => (
                <li
                  key={i}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm ${
                      m.role === "user"
                        ? "bg-indigo-600/80 text-white"
                        : "bg-white/10 text-slate-200"
                    }`}
                  >
                    {m.content}
                  </div>
                </li>
              ))}
              {interim && (
                <li className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl bg-indigo-600/40 px-4 py-2 text-sm italic text-white">
                    {interim}…
                  </div>
                </li>
              )}
              {thinking && (
                <li className="flex justify-start">
                  <div className="rounded-2xl bg-white/10 px-4 py-2 text-sm text-slate-400">
                    <Loader2 className="inline h-4 w-4 animate-spin" /> thinking…
                  </div>
                </li>
              )}
            </ul>
          )}
        </section>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="flex flex-col items-center gap-4">
          <button
            onClick={listening ? stopListening : startListening}
            disabled={thinking}
            className={`relative flex h-24 w-24 items-center justify-center rounded-full shadow-lg transition-all disabled:opacity-50 ${
              listening
                ? "bg-red-500 text-white"
                : "bg-indigo-600 text-white hover:bg-indigo-500"
            }`}
            aria-label={listening ? "Stop listening" : "Start listening"}
          >
            {listening ? <MicOff className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
            {listening && (
              <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-40" />
            )}
          </button>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>
              {listening
                ? "Listening… speak now"
                : thinking
                  ? "Thinking…"
                  : speaking
                    ? "Speaking…"
                    : "Tap the mic to ask a question"}
            </span>
            <button
              onClick={toggleMute}
              className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-slate-100"
              aria-label={muted ? "Unmute" : "Mute"}
              title={muted ? "Unmute voice" : "Mute voice"}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!typed.trim()) return;
            sendMessage(typed);
            setTyped("");
          }}
          className="flex gap-2"
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="…or type your question"
            className="flex-1 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200 shadow-sm placeholder:text-slate-500 focus:border-white/20 focus:outline-none"
          />
          <Button type="submit" disabled={thinking || !typed.trim()} className="rounded-full bg-indigo-600 hover:bg-indigo-500">
            Send
          </Button>
        </form>

        <footer className="pt-2 text-center text-xs text-slate-400">
          Voice in/out runs in your browser. Answers powered by AI. No setup required.
        </footer>
      </main>
    </div>
  );
}
