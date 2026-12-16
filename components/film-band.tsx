"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

const controls = {
  paused: [Play, "Play film"],
  playing: [Pause, "Pause film"],
  ended: [RotateCcw, "Play again"],
} as const;

/** Full-width silent film. Plays once when it comes into view, then rests on its last frame. */
export function FilmBand({ id, titleId, film, poster, label, children }: {
  id: string; titleId: string; film: string; poster: string; label: string; children: ReactNode;
}) {
  const [state, setState] = useState<keyof typeof controls>("paused");
  const video = useRef<HTMLVideoElement>(null);
  const rest = useRef(false);

  useEffect(() => {
    const element = video.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) element.pause();
      else if (!rest.current) element.play().catch(() => { /* The browser blocks autoplay: the play button stays. */ });
    }, { threshold: 0.4 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const toggle = () => {
    rest.current = state === "playing";
    if (rest.current) video.current?.pause();
    else void video.current?.play();
  };
  const [Icon, text] = controls[state];

  return <section className="photo-band film-band" id={id} aria-labelledby={titleId}>
    <video ref={video} src={film} poster={poster} aria-label={label} muted playsInline preload="none"
      onPlay={() => setState("playing")}
      onPause={event => setState(event.currentTarget.ended ? "ended" : "paused")}
      onEnded={() => { rest.current = true; setState("ended"); }} />
    <div className="wrap photo-copy">{children}</div>
    <div className="film-tools">
      <button type="button" onClick={toggle}><Icon size={16} aria-hidden="true" />{text}</button>
      <span>AI-generated film</span>
    </div>
  </section>;
}
