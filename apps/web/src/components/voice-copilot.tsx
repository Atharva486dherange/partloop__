"use client";

import { Mic, Volume2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useRef, useState } from "react";
import { CopilotContext } from "./copilot-context";

interface Recognition {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

type VoiceLink = { title: string; href: string; command: string };

export function VoiceCopilot({ name, page, links }: { name: string; page: string; links: VoiceLink[] }) {
  const [listening, setListening] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [typedCommand, setTypedCommand] = useState("");
  const active = useRef<Recognition | null>(null);
  const context = useContext(CopilotContext);
  const router = useRouter();
  const assessmentPage = name === "SecondLife" && page === "Assessment";
  const resultsPage = name === "SecondLife" && page === "Results";
  const recoveryPage = name === "Recovery Lab" && page !== "Overview";
  const recoveryExamples: Record<string, string> = {
    Inventory: "Inspect device DEMO-01", "Compatibility explorer": "Read compatibility",
    Optimizer: "Set budget 400", Report: "Explain recovery plan",
  };
  const example = assessmentPage ? "Read question" : resultsPage ? "Explain results"
    : (recoveryPage && recoveryExamples[page]) || "Open " + links[1].command;

  useEffect(() => () => {
    if (active.current) {
      active.current.onresult = null;
      active.current.onerror = null;
      active.current.onend = null;
      active.current.abort();
      active.current = null;
    }
    window.speechSynthesis?.cancel();
  }, []);

  function speak(text: string) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setFeedback(text + " Speech playback is unavailable in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(text);
    speech.onerror = ({ error }) => {
      if (error !== "canceled" && error !== "interrupted") setFeedback(text + " Speech playback could not finish.");
    };
    window.speechSynthesis.speak(speech);
  }

  function runCommand(input: string) {
    const command = input.toLowerCase().trim().replace(/[.!?]+$/, "").replace(/\s+/g, " ");
    const contextual = context?.run(command);
    if (contextual) {
      setFeedback(contextual.feedback);
      if (contextual.read) speak(contextual.read);
      return;
    }
    const link = links.find(({ command: slug, title }) => command === "open " + slug || command === "open " + title.toLowerCase());
    if (link) {
      setFeedback("Opened " + link.title + ".");
      router.push(link.href);
      return;
    }
    setFeedback(`Try “${example}” or “Open overview.”`);
  }

  function listen() {
    const speechWindow = window as SpeechWindow;
    const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition || !window.isSecureContext) {
      setFeedback("Voice input is unavailable here. Use the on-screen controls.");
      return;
    }
    if (active.current) return;
    const recognition = new SpeechRecognition();
    recognition.lang = document.documentElement.lang || "en";
    recognition.onresult = (event) => runCommand(event.results[0]?.[0]?.transcript ?? "");
    recognition.onerror = ({ error }) => {
      setFeedback(error === "not-allowed" || error === "service-not-allowed"
        ? "Microphone access is unavailable. Use the on-screen controls."
        : "Voice input could not finish. Try again or use the on-screen controls.");
    };
    recognition.onend = () => {
      active.current = null;
      setListening(false);
    };
    try {
      active.current = recognition;
      setListening(true);
      setFeedback("Listening for a command.");
      recognition.start();
    } catch {
      active.current = null;
      setListening(false);
      setFeedback("Voice input could not start. Use the on-screen controls.");
    }
  }

  return (
    <aside className="voice-panel" aria-labelledby="voice-heading">
      <h2 id="voice-heading"><Mic size={19} aria-hidden="true" /> Voice Copilot</h2>
      <p>{assessmentPage ? "Select a device, report symptoms or move through the assessment." : resultsPage
        ? "Hear the saved recommendation and its reasoning." : recoveryPage ? "Inspect assets and hear compatibility or plan details." : "Open workspace sections or listen to the current page name."}</p>
      <div className="voice-actions">
        <button className="button primary" type="button" onClick={listen} disabled={listening}>
          <Mic size={16} aria-hidden="true" /> {listening ? "Listening…" : "Start listening"}
        </button>
        <button className="button secondary" type="button" onClick={() => resultsPage || assessmentPage
          ? runCommand(example) : speak(`You are in ${name}, on the ${page} page.`)}>
          <Volume2 size={16} aria-hidden="true" /> {resultsPage ? "Explain results" : assessmentPage ? "Read question" : "Read page name"}
        </button>
      </div>
      <p className="voice-privacy">Your browser may use its speech service for microphone input.</p>
      {(assessmentPage || resultsPage || recoveryPage) && <details className="voice-options">
        <summary>Keyboard help and examples</summary>
        <form className="voice-command" onSubmit={(event) => {
          event.preventDefault();
          runCommand(typedCommand);
          setTypedCommand("");
        }}>
          <label className="field">Type a command
            <input value={typedCommand} onChange={(event) => setTypedCommand(event.target.value)} maxLength={100} placeholder={example} />
          </label>
          <button className="button secondary" type="submit" disabled={!typedCommand.trim()}>Run command</button>
        </form>
        {assessmentPage && <p>Try “Select ThinkPad T480,” “Select charging problems,” or “Next step.”</p>}
      </details>}
      <p className="voice-feedback" role="status">{feedback}</p>
    </aside>
  );
}
