"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { HomeFilm } from "@/lib/home-content";

/* The video between the hero and the ranks. On wide screens the section
   holds still while the card grows to about 80% of the screen, stays, and
   shrinks back. On laptops it also tilts up into place in 3D while drawing
   tools drift past it at their own speeds.
   On phones and upright tablets it only grows almost to the screen's edges as it
   passes the middle, so nothing in the picture is cut off.

   It plays muted by itself while on screen. The first tap starts it again
   from the beginning with sound and brings up the controls. Visitors who
   prefer reduced motion get a still card, and they and those saving data
   press play themselves. The words, files and dates come from
   lib/home-content (HomeFilm). */

const WIDE = "(min-width:760px) and (min-aspect-ratio:1/1)";
/* The tilt and the drifting tools are for laptops; phones and tablets keep the plain zoom. */
const LAPTOP = "(min-width:1000px) and (min-aspect-ratio:1/1)";
const STEP = 10;

const clock = (s: number) => {
  const t = Number.isFinite(s) ? Math.max(0, Math.floor(s)) : 0;
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

const Icon = ({ d, fill }: { d: string; fill?: boolean }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={fill ? 0 : 1.9} strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const PLAY = "M8 5.2v13.6a.6.6 0 0 0 .9.5l10.8-6.8a.6.6 0 0 0 0-1L8.9 4.7a.6.6 0 0 0-.9.5z";
const PAUSE = "M7 5h3.4v14H7zM13.6 5H17v14h-3.4z";
const LOUD = "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11";
const QUIET = "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5";
const Skip = ({ back }: { back?: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
    <path d={back ? "M12 4.5a8 8 0 1 1-7.6 5.6M12 1.8 9 4.5l3 2.7" : "M12 4.5a8 8 0 1 0 7.6 5.6M12 1.8l3 2.7-3 2.7"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <text x="12" y="15.4" textAnchor="middle" fontSize="7.4" fontWeight="700" fill="currentColor">{STEP}</text>
  </svg>
);

/* Design-desk things that drift around the card at their own speeds. */
const Things = ({ front }: { front?: boolean }) => (
  <div className={`hv-things${front ? " front" : ""}`} aria-hidden="true">
    {front ? (
      <>
        <svg className="th-pencil" viewBox="0 0 40 220"><path d="M6 40h28v150H6z" fill="#FFC500" /><path d="M15 40h10v150H15z" fill="#FFE07A" /><path d="M6 40 20 4l14 36z" fill="#F6D7B0" /><path d="M15.4 16 20 4l4.6 12z" fill="#16181B" /><path d="M6 190h28v10H6z" fill="#C9D1D8" /><path d="M6 200h28v8a10 10 0 0 1-10 10h-8a10 10 0 0 1-10-10z" fill="#F0654F" /></svg>
        <svg className="th-cube" viewBox="0 0 120 134"><path d="M60 2 118 35 60 68 2 35z" fill="#7FD3F5" /><path d="M2 35 60 68v64L2 99z" fill="#209BD2" /><path d="M118 35 60 68v64l58-33z" fill="#16719A" /></svg>
        <svg className="th-dots" viewBox="0 0 90 90"><circle cx="20" cy="20" r="18" fill="#FFC500" /><circle cx="68" cy="20" r="18" fill="#209BD2" /><circle cx="20" cy="68" r="18" fill="#209BD2" /><circle cx="68" cy="68" r="18" fill="#FFC500" /></svg>
      </>
    ) : (
      <>
        <svg className="th-square" viewBox="0 0 200 200"><path fillRule="evenodd" d="M8 8v184h184zM42 92l66 66H42z" fill="#4FBDEB" fillOpacity=".85" /><path d="M8 40h12M8 64h18M8 88h12M8 112h18M8 136h12M8 160h18" stroke="#0E4F6E" strokeWidth="3" /></svg>
        <svg className="th-ring" viewBox="0 0 160 160"><circle cx="80" cy="80" r="62" fill="none" stroke="#F0654F" strokeWidth="30" /></svg>
        <svg className="th-ruler" viewBox="0 0 60 320"><rect width="60" height="320" rx="8" fill="#FFC500" /><path d="M0 20h26M0 40h16M0 60h16M0 80h26M0 100h16M0 120h16M0 140h26M0 160h16M0 180h16M0 200h26M0 220h16M0 240h16M0 260h26M0 280h16M0 300h16" stroke="#16181B" strokeWidth="3" /></svg>
      </>
    )}
  </div>
);

export function HomeVideo({ film }: { film: HomeFilm }) {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string>();
  /* The visitor has tapped: sound, controls and no more looping. */
  const [active, setActive] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(0);
  const [idle, setIdle] = useState(false);
  /* Paused by the visitor, or left with the sound on: it does not start by itself. */
  const held = useRef(false);
  const onScreen = useRef(false);
  const mouse = useRef("");
  const idleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /* ---------- the zoom: --e, from 0 (small) to 1 (full). Laptops also
     get --a (1 while arriving, 0 once up) and --b (0 until it leaves, then 1) for
     the tilt, and --s (-1 to 1, the whole way past) for the drifting tools, eased
     so they glide after the scroll. */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const wide = matchMedia(WIDE), still = matchMedia("(prefers-reduced-motion: reduce)"), laptop = matchMedia(LAPTOP);
    let frame = 0, last = 0;
    let now: number[] | undefined;
    const draw = (time = 0) => {
      frame = 0;
      const vh = innerHeight, r = el.getBoundingClientRect();
      let e = 0, d = 0, s = 0;
      if (still.matches) e = 0;
      else if (wide.matches) {
        const t = -r.top / vh, end = r.height / vh - 1;
        e = Math.min(smooth((t + 0.08) / 0.55), smooth((end + 0.05 - t) / 0.55));
        d = smooth((t - end + 0.5) / 1.1) - (1 - smooth((t + 0.6) / 1.1));
        s = (t - end / 2) / (end / 2 + 0.6);
      } else {
        const box = el.querySelector(".hv-frame")!.getBoundingClientRect();
        const off = 0.5 - (box.top + box.height / 2) / vh;
        e = smooth((0.46 - Math.abs(off)) / 0.3);
      }
      const deep = laptop.matches;
      if (!deep) d = s = 0;
      const to = [e, d, Math.max(-1.2, Math.min(1.2, s))];
      const k = now && deep ? 1 - Math.exp(-(last ? time - last : 16) / 80) : 1;
      now = to.map((v, i) => { const was = now ? now[i] : v; return Math.abs(v - was) < 0.0008 ? v : was + (v - was) * k; });
      last = time;
      el.style.setProperty("--e", now[0].toFixed(4));
      el.style.setProperty("--a", Math.max(0, -now[1]).toFixed(4));
      el.style.setProperty("--b", Math.max(0, now[1]).toFixed(4));
      el.style.setProperty("--s", now[2].toFixed(4));
      /* Still gliding: draw again. A slow computer takes bigger steps, not longer. */
    };
    function ask() { if (!frame) frame = requestAnimationFrame(draw); }
    draw();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    still.addEventListener("change", ask);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", ask);
      removeEventListener("resize", ask);
      still.removeEventListener("change", ask);
    };
  }, []);

  /* ---------- loads when near, plays when seen */
  const start = useCallback(() => { video.current?.play().catch(() => setPlaying(false)); }, []);

  useEffect(() => {
    const el = root.current?.querySelector(".hv-frame"), v = video.current;
    if (!el || !v) return;
    v.muted = true;
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (saving || matchMedia("(prefers-reduced-motion: reduce)").matches) held.current = true;
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      setSrc(matchMedia("(min-width:1000px)").matches && !saving ? film.src : film.srcSmall || film.src);
    }, { rootMargin: "25% 0px" });
    const seen = new IntersectionObserver(([e]) => {
      onScreen.current = e.isIntersecting;
      if (e.isIntersecting) { if (!held.current && v.src) start(); return; }
      if (!v.paused) { if (!v.muted) held.current = true; v.pause(); }
    }, { threshold: 0.35 });
    near.observe(el);
    seen.observe(el);
    return () => { near.disconnect(); seen.disconnect(); };
  }, [film, start]);

  useEffect(() => { if (src && onScreen.current && !held.current) start(); }, [src, start]);

  /* ---------- one sound at a time on the page */
  useEffect(() => {
    const onPlay = (e: Event) => {
      const v = video.current, other = e.target;
      if (!v || !(other instanceof HTMLVideoElement)) return;
      if (other !== v) { if (!v.muted && !v.paused) { held.current = true; v.pause(); } return; }
      if (!v.muted) document.querySelectorAll("video").forEach((o) => { if (o !== v && !o.paused) o.pause(); });
    };
    document.addEventListener("play", onPlay, true);
    return () => document.removeEventListener("play", onPlay, true);
  }, []);

  /* ---------- the controls */
  const wake = useCallback(() => {
    setIdle(false);
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setIdle(true), 2800);
  }, []);
  useEffect(() => () => clearTimeout(idleTimer.current), []);

  /* Browsers also report a move when the page shifts under a still mouse. */
  const moved = (x: number, y: number) => { const now = x + "," + y, was = mouse.current; mouse.current = now; return was !== now; };

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (!v.src) { setSrc(film.srcSmall || film.src); held.current = false; return; }
    held.current = !v.paused;
    if (v.paused) start(); else v.pause();
    wake();
  };
  const listen = () => {
    const v = video.current;
    if (!v) return;
    if (!v.src) v.src = film.srcSmall || film.src;
    held.current = false;
    v.muted = false;
    v.currentTime = 0;
    setActive(true);
    start();
    wake();
  };
  /* A tap on the picture: sound first, then the controls, then pause. */
  const tap = () => { if (!active) listen(); else if (idle && playing) wake(); else toggle(); };
  const seek = (to: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.min(v.duration || 0, Math.max(0, to));
    setAt(v.currentTime);
    wake();
  };
  const mute = () => { const v = video.current; if (v) { v.muted = !v.muted; wake(); } };

  const hide = active && idle && playing;
  return (
    <section ref={root} className="hv" id="video" data-dot="Video" aria-label={film.title}>
      <div className="hv-stage">
        <div className="hv-frame">
        <Things />
        <div className={`hv-box${hide ? " idle" : ""}`} style={film.background ? ({ "--hv-bg": film.background } as CSSProperties) : undefined} onPointerMove={(e) => { if (active && e.pointerType === "mouse" && moved(e.clientX, e.clientY)) wake(); }} onFocus={() => { if (active) wake(); }}>
          <video
            ref={video}
            src={src}
            poster={film.poster}
            width={1920}
            height={1080}
            preload="none"
            playsInline
            muted
            loop={!active}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => { if (active) setAt(e.currentTarget.currentTime); }}
            onLoadedMetadata={(e) => setLength(e.currentTarget.duration)}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          />
          <button type="button" className="hv-hit" tabIndex={active ? -1 : 0} aria-label={!active ? "Play the video with sound" : playing ? "Pause" : "Play"} onClick={tap} />
          {active ? (
            <div className="hv-ctl" role="group" aria-label="Video controls">
              <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={toggle}><Icon d={playing ? PAUSE : PLAY} fill /></button>
              <button type="button" aria-label={`Back ${STEP} seconds`} onClick={() => seek((video.current?.currentTime ?? 0) - STEP)}><Skip back /></button>
              <button type="button" aria-label={`Forward ${STEP} seconds`} onClick={() => seek((video.current?.currentTime ?? 0) + STEP)}><Skip /></button>
              <input type="range" min={0} max={length || 1} step={0.1} value={Math.min(at, length || 1)} aria-label="Position in the video" aria-valuetext={`${clock(at)} of ${clock(length)}`} style={{ "--p": `${length ? (at / length) * 100 : 0}%` } as CSSProperties} onChange={(e) => seek(Number(e.target.value))} />
              <span className="hv-time">{clock(at)} / {clock(length)}</span>
              <button type="button" aria-label={muted ? "Turn the sound on" : "Mute"} onClick={mute}><Icon d={muted ? QUIET : LOUD} /></button>
            </div>
          ) : (
            <div className="hv-top">
              <button type="button" className="hv-round" aria-label={playing ? "Pause the video" : "Play the video without sound"} onClick={toggle}><Icon d={playing ? PAUSE : PLAY} fill /></button>
              <button type="button" className="hv-sound" onClick={listen}><Icon d={QUIET} />Tap for sound</button>
            </div>
          )}
        </div>
        <Things front />
        </div>
        {film.cta ? (
          <p className="hv-foot">
            <a className="btn" href={film.cta.href}>{film.cta.text} <svg className="arr" width="16" height="16" aria-hidden="true"><use href="#arrow" /></svg></a>
          </p>
        ) : null}
      </div>
    </section>
  );
}
