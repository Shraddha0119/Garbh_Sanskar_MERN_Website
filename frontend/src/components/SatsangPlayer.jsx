import React, { useEffect, useMemo, useRef, useState } from "react";

// Garbh Satsang listening card: a glowing stage that shows the shlok being heard,
// with play / pause and a progress bar. The shlok lines come from the entry text
// ("1) ...", "2) ..."), and the line on stage moves along with the recording.

const NUMBERED = /^\s*\d+\)\s*/;
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Google Drive will not play a file straight inside another site, so Drive
// recordings go through the website's own server.
const playable = (url) => {
  const m = /drive\.(google|usercontent\.google)\.com/.test(url || "") && /(?:[?&]id=|\/d\/)([\w-]{20,})/.exec(url);
  return m ? `${API}/satsang-audio/${m[1]}` : url || "";
};

const fmt = (s) => {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

// Fixed bokeh dots so the stage looks the same on every render.
const DOTS = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100,
  top: (i * 53) % 100,
  size: 6 + ((i * 7) % 22),
  delay: (i * 0.7) % 6,
  dur: 6 + ((i * 3) % 7),
  pink: i % 3 === 0,
}));

export default function SatsangPlayer({ text, activity, loadMedia, t }) {
  const verses = useMemo(
    () => (text || "").split(/\n+/).map((l) => l.trim()).filter((l) => NUMBERED.test(l)).map((l) => l.replace(NUMBERED, "")),
    [text],
  );
  const [src, setSrc] = useState(playable(activity?.audioUrl));
  const [state, setState] = useState(activity?.audioUrl ? "ready" : activity?.mediaNames?.audio ? "loading" : "none");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [idle, setIdle] = useState(0);
  const audio = useRef(null);

  useEffect(() => {
    if (activity?.audioUrl || !activity?.mediaNames?.audio || !loadMedia) return undefined;
    let live = true;
    let made = "";
    loadMedia(activity.lesson, "activity-audio", activity._id)
      .then((u) => { made = u; if (live) { setSrc(u); setState("ready"); } })
      .catch(() => live && setState("failed"));
    return () => { live = false; if (made && made.startsWith("blob:")) URL.revokeObjectURL(made); };
  }, [activity?._id]);

  // With no recording playing, the stage slowly walks through the shloks.
  useEffect(() => {
    if (playing || verses.length < 2) return undefined;
    const id = setInterval(() => setIdle((i) => (i + 1) % verses.length), 6000);
    return () => clearInterval(id);
  }, [playing, verses.length]);

  if (!verses.length) return null;
  const index = playing || time > 0
    ? Math.min(verses.length - 1, Math.floor((time / (dur || 1)) * verses.length))
    : idle;

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {}); else a.pause();
  };
  const seek = (e) => {
    const a = audio.current;
    if (!a || !dur) return;
    const r = e.currentTarget.getBoundingClientRect();
    a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur;
  };

  return (
    <section className={`mj-satsang${playing ? " playing" : ""}`} aria-label={t("Listen")}>
      <div className="mj-satsang-stage">
        <div className="mj-satsang-bokeh" aria-hidden="true">
          {DOTS.map((d, i) => (
            <i key={i} className={d.pink ? "pink" : ""} style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size, height: d.size, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s` }} />
          ))}
        </div>
        <p className="mj-satsang-count">{t("Shlok")} {index + 1} / {verses.length}</p>
        <p key={index} className="mj-satsang-verse">{verses[index].split(/(?<=।)\s*/).map((half, i) => <span key={i}>{half}</span>)}</p>
      </div>
      <div className="mj-satsang-bar">
        <button type="button" className="mj-satsang-play" onClick={toggle} disabled={state !== "ready"} aria-label={playing ? t("Pause") : t("Play")}>
          {playing ? <span className="pause" aria-hidden="true"><i /><i /></span> : <span className="tri" aria-hidden="true" />}
        </button>
        <div className="mj-satsang-track">
          {state === "ready" ? (
            <>
              <div className="mj-satsang-progress" onClick={seek} role="presentation"><span style={{ width: `${dur ? (time / dur) * 100 : 0}%` }} /></div>
              <small>{fmt(time)} / {fmt(dur)}</small>
            </>
          ) : (
            <small>{state === "loading" ? t("Loading…") : state === "failed" ? t("This file could not be opened. Please try again later.") : t("Audio coming soon")}</small>
          )}
        </div>
      </div>
      {src && (
        <audio ref={audio} src={src} preload="metadata" controlsList="nodownload"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
          onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} />
      )}
    </section>
  );
}
