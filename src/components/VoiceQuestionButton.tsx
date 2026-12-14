import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { languageMeta, t, type SupportedLang } from "../lib/i18n";

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  onspechend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal?: boolean;
    0?: { transcript?: string };
  }>;
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function VoiceQuestionButton({
  lang,
  disabled,
  onTranscript,
  onSend,
}: {
  lang: SupportedLang;
  disabled?: boolean;
  onTranscript: (text: string) => void;
  onSend: (text: string) => void;
}) {
  const Ctor = getSpeechRecognitionCtor();
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestTextRef = useRef("");
  const sentRef = useRef(false);

  const stopCleanup = useCallback(() => {
    if (pauseTimerRef.current) {
      clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    try {
      recRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    recRef.current = null;
    setListening(false);
  }, []);

  useEffect(() => {
    return () => {
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
      try {
        recRef.current?.abort();
      } catch {
        // Ignore
      }
    };
  }, []);

  // Hidden when the Web Speech API is unsupported.
  if (!Ctor) return null;

  const commitTranscript = () => {
    const text = latestTextRef.current.trim();
    if (text && !sentRef.current) {
      sentRef.current = true;
      stopCleanup();
      onSend(text);
    } else {
      stopCleanup();
    }
  };

  const toggleListening = () => {
    if (listening) {
      commitTranscript();
      return;
    }

    const rec = new Ctor();
    rec.lang = languageMeta(lang).speechLocale;
    rec.continuous = true;
    rec.interimResults = true;
    latestTextRef.current = "";
    sentRef.current = false;

    rec.onresult = (ev) => {
      let combined = "";
      for (let i = 0; i < ev.results.length; i++) {
        combined += ev.results[i]?.[0]?.transcript ?? "";
      }
      const clean = combined.trim();
      latestTextRef.current = clean;
      if (clean) {
        onTranscript(clean);
      }
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = setTimeout(() => {
        commitTranscript();
      }, 1250);
    };

    rec.onspechend = () => {
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = setTimeout(() => {
        commitTranscript();
      }, 650);
    };

    rec.onerror = () => {
      stopCleanup();
    };

    rec.onend = () => {
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
      const text = latestTextRef.current.trim();
      if (text && !sentRef.current) {
        sentRef.current = true;
        onSend(text);
      }
      setListening(false);
      recRef.current = null;
    };

    try {
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      stopCleanup();
    }
  };

  return (
    <button
      type="button"
      className={listening ? "aisle-voice-btn is-listening" : "aisle-voice-btn"}
      onClick={toggleListening}
      disabled={disabled}
      aria-label={listening ? t(lang, "voiceStop") : t(lang, "voiceStart")}
      aria-pressed={listening}
      title={listening ? t(lang, "voiceListening") : t(lang, "voiceStart")}
      data-testid="voice-ask-btn"
    >
      {listening ? <MicOff size={17} aria-hidden /> : <Mic size={17} aria-hidden />}
    </button>
  );
}
