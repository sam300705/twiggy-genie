import { useEffect, useRef, useState } from "react";

interface Recognition {
  lang: string;
  processLocally?: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: {
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
}
interface Speech {
  new (): Recognition;
  available?: (options: {
    langs: string[];
    processLocally: true;
  }) => Promise<string>;
}
export function Voice({
  draft,
  cancel,
}: {
  draft: (s: string) => void;
  cancel: () => void;
}) {
  const browser = window as Window & {
    SpeechRecognition?: Speech;
    webkitSpeechRecognition?: Speech;
  };
  const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const active = useRef<Recognition | null>(null);
  const [lang, language] = useState("en-IN");
  const [phase, setPhase] = useState<
    "idle" | "starting" | "listening" | "finishing"
  >("idle");
  const recording = phase !== "idle";
  const finishTimer = useRef<number | undefined>(undefined);
  const [status, notify] = useState("");
  const [text, update] = useState("");
  function discard() {
    window.clearTimeout(finishTimer.current);
    const r = active.current;
    active.current = null;
    r?.abort();
  }
  useEffect(() => {
    const leave = () => {
      discard();
      setPhase("idle");
      update("");
      notify("Voice draft cancelled.");
    };
    const visibility = () => {
      if (document.hidden) leave();
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", visibility);
      discard();
    };
  }, []);
  async function start() {
    if (!Engine || active.current) return;
    update("");
    let r: Recognition;
    try {
      r = new Engine();
    } catch {
      notify("Voice unavailable. Keep typing instead.");
      return;
    }
    active.current = r;
    setPhase("starting");
    notify("Starting microphone…");
    r.lang = lang;
    let final = "";
    r.onresult = (e) => {
      if (active.current !== r) return;
      final = Array.from(e.results)
        .filter((result) => result.isFinal)
        .map((result) => result[0].transcript)
        .join(" ")
        .trim();
    };
    r.onerror = (e) => {
      if (active.current !== r) return;
      window.clearTimeout(finishTimer.current);
      active.current = null;
      setPhase("idle");
      notify(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone access denied. You can still type."
          : e.error === "no-speech"
            ? "No speech heard. Try again or type."
            : "Voice unavailable. Try typing instead.",
      );
    };
    r.onend = () => {
      if (active.current !== r) return;
      window.clearTimeout(finishTimer.current);
      active.current = null;
      setPhase("idle");
      if (final.length > 500)
        return notify("Draft too long. Try a shorter message or type instead.");
      update(final);
      notify(
        final
          ? "Check the draft before using it."
          : "No speech heard. Try again or type.",
      );
    };
    try {
      const local = await Engine.available?.({
        langs: [lang],
        processLocally: true,
      }).catch(() => "unavailable");
      if (active.current !== r) return;
      if (local === "available") r.processLocally = true;
      notify(
        local === "available" ? "Listening on this device…" : "Listening…",
      );
      setPhase("listening");
      r.start();
    } catch {
      r.onerror({ error: "unavailable" });
    }
  }
  return (
    <>
      <p>
        The microphone turns speech into an editable draft. When on-device
        recognition is unavailable, your browser provider may process audio
        remotely. Twiggy does not store audio or send drafts automatically.
      </p>
      {Engine ? (
        <>
          <label>
            Speech language
            <select
              value={lang}
              disabled={recording}
              onChange={(e) => language(e.target.value)}
            >
              <option value="en-IN">English (India)</option>
              <option value="hi-IN">हिन्दी (India)</option>
            </select>
          </label>
          <p role="status">{status}</p>
          {text && <p>{text}</p>}
          <div className="mealRefine">
            {recording ? (
              <button
                className="dark"
                disabled={phase === "finishing"}
                onClick={() => {
                  const r = active.current;
                  if (!r || phase === "finishing") return;
                  if (phase === "starting") {
                    discard();
                    setPhase("idle");
                    notify("Voice draft cancelled.");
                    return;
                  }
                  // stop() may deliver a final result before the native end event.
                  setPhase("finishing");
                  notify("Finishing dictation…");
                  finishTimer.current = window.setTimeout(() => {
                    if (active.current !== r) return;
                    discard();
                    setPhase("idle");
                    notify("Dictation timed out. Try again or type.");
                  }, 8000);
                  try {
                    r.stop();
                  } catch {
                    r.onerror({ error: "unavailable" });
                  }
                }}
              >
                Stop
              </button>
            ) : (
              <button className="outline" onClick={start}>
                Start dictation
              </button>
            )}
            {text && (
              <button className="primary" onClick={() => draft(text)}>
                Use draft
              </button>
            )}
            <button
              onClick={() => {
                discard();
                cancel();
              }}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            Voice recognition is unavailable in this browser. You can still type
            your message.
          </p>
          <button onClick={cancel}>Back to typing</button>
        </>
      )}
    </>
  );
}
