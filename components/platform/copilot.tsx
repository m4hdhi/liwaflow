"use client";

import { Bot, LoaderCircle, Send, Sparkles, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { streamCopilot } from "../../lib/api";
import { parseCopilotText, type Inline } from "../../lib/copilot-format";

type Turn = { role: "user" | "assistant"; content: string; mode?: "claude" | "rules"; tools?: string[]; note?: string };

/** A question another part of the portal asks on the user's behalf; a new id asks it again. */
export type CopilotRequest = { id: number; text: string };

/** Starter questions. The second one follows the farm's current top alert, so it never asks about a resolved one. */
function startersFor(focusZone?: string) {
  return [
    "What should I check first today?",
    focusZone ? `Why is Zone ${focusZone} flagged?` : "Are all zones within tolerance?",
    "How much leakage have verified repairs avoided?",
    "Show planned vs observed water this week",
  ];
}

export function CopilotPanel({ token, simulated, onClose, focusZone, request }: {
  token: string; simulated: boolean; onClose?: () => void; focusZone?: string; request?: CopilotRequest | null;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const askLatest = useRef<(question: string) => Promise<void>>(async () => {});
  const answered = useRef<number | null>(null);
  const starters = useMemo(() => startersFor(focusZone), [focusZone]);

  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [turns]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { askLatest.current = ask; });
  // Asked on the next tick so a mount that React immediately re-runs (as Strict Mode does) cannot cancel it.
  useEffect(() => {
    if (!request || answered.current === request.id) return;
    const timer = setTimeout(() => {
      answered.current = request.id;
      void askLatest.current(request.text);
    }, 0);
    return () => clearTimeout(timer);
  }, [request]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setInput("");
    setError(null);
    const history = [...turns.map(turn => ({ role: turn.role, content: turn.content })), { role: "user" as const, content: text }].slice(-12);
    setTurns(current => [...current, { role: "user", content: text }, { role: "assistant", content: "", tools: [] }]);
    setBusy(true);
    const controller = new AbortController();
    abort.current = controller;
    const patch = (update: (turn: Turn) => Turn) => setTurns(current => [...current.slice(0, -1), update(current.at(-1)!)]);
    try {
      await streamCopilot(token, history.filter(turn => turn.content), event => {
        if (event.event === "text") patch(turn => ({ ...turn, content: turn.content + event.delta }));
        if (event.event === "tool") patch(turn => ({ ...turn, tools: [...(turn.tools ?? []), event.label] }));
        if (event.event === "status") patch(turn => ({ ...turn, note: event.message }));
        if (event.event === "done") patch(turn => ({ ...turn, mode: event.mode }));
      }, controller.signal);
    } catch (caught) {
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : "The Copilot is unavailable.");
        setTurns(current => current.at(-1)?.content ? current : current.slice(0, -1));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="pf-copilot" aria-label="AI Copilot">
      <header className="pf-copilot-head">
        <span className="pf-copilot-icon"><Sparkles size={17} /></span>
        <div>
          <h2>AI Copilot</h2>
          <p>Answers from this farm&apos;s data{simulated ? " (simulated telemetry)" : ""}. Anomalies are possible causes, not diagnoses.</p>
        </div>
        {onClose && <button type="button" className="pf-icon-button" onClick={onClose} aria-label="Close Copilot"><X size={18} /></button>}
      </header>
      <div className="pf-copilot-log" ref={log} aria-live="polite">
        {!turns.length && (
          <div className="pf-copilot-empty">
            <p>Ask about zones, alerts, repairs or water use.</p>
            <div className="pf-chips">{starters.map(starter => <button key={starter} type="button" onClick={() => ask(starter)}>{starter}</button>)}</div>
          </div>
        )}
        {turns.map((turn, index) => (
          <div key={index} className={`pf-turn pf-turn-${turn.role}`}>
            {turn.role === "assistant" && !!turn.tools?.length && <p className="pf-turn-tools">{[...new Set(turn.tools)].join(" · ")}</p>}
            {turn.note && <p className="pf-turn-note">{turn.note}</p>}
            <div className="pf-turn-text">{turn.content
              ? (turn.role === "assistant" ? <CopilotText text={turn.content} /> : <p dir="auto">{turn.content}</p>)
              : (busy && index === turns.length - 1 ? <LoaderCircle className="pf-spin" size={16} aria-label="Thinking" /> : null)}</div>
            {turn.mode && (
              <p className="pf-turn-mode">
                <Bot size={12} /> {turn.mode === "claude" ? "Answered by Claude using farm data tools" : "Rule-based answer (AI service not configured or unavailable)"}
              </p>
            )}
          </div>
        ))}
        {error && <p className="pf-error">{error}</p>}
      </div>
      <form className="pf-copilot-form" onSubmit={event => { event.preventDefault(); void ask(input); }}>
        <label className="sr-only" htmlFor="copilot-input">Ask the Copilot</label>
        <input id="copilot-input" value={input} onChange={event => setInput(event.target.value)} placeholder="Ask about this farm…" maxLength={1000} autoComplete="off" dir="auto" />
        <button className="pf-button" disabled={busy || !input.trim()} aria-label="Send"><Send size={16} /></button>
      </form>
    </section>
  );
}

function Inlines({ parts }: { parts: Inline[] }) {
  return parts.map((part, index) =>
    part.code ? <code key={index}>{part.text}</code>
      : part.bold ? <strong key={index}>{part.text}</strong>
        : <Fragment key={index}>{part.text}</Fragment>);
}

/**
 * Renders the Copilot's light Markdown (bold, lists, headings) as elements, never as HTML.
 * Each block sets its own direction from its text, so Arabic answers read right to left.
 */
function CopilotText({ text }: { text: string }) {
  const blocks = useMemo(() => parseCopilotText(text), [text]);
  return blocks.map((block, index) => {
    if (block.type === "heading") return <p key={index} className="pf-md-heading" dir="auto"><Inlines parts={block.content} /></p>;
    if (block.type === "list") {
      const items = block.items.map((item, itemIndex) => <li key={itemIndex}><Inlines parts={item} /></li>);
      return block.ordered ? <ol key={index} start={block.start} dir="auto">{items}</ol> : <ul key={index} dir="auto">{items}</ul>;
    }
    return <p key={index} dir="auto">{block.lines.map((line, lineIndex) => <Fragment key={lineIndex}>{lineIndex > 0 && <br />}<Inlines parts={line} /></Fragment>)}</p>;
  });
}
