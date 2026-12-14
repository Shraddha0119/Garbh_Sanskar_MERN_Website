import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const VIDEO_SRC = '/doctor-introduction-demo.mp4';
const POSTER = '/doctor-video-cover.svg';

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4.5v15l12.5-7.5Z" />
    </svg>
  );
}

export default function DoctorIntro({ tr }) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const preview = document.querySelector('.doctor-intro-v2 .doctor-intro-preview');
    const wasPlaying = preview && !preview.paused;
    preview?.pause();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (wasPlaying) preview.play().catch(() => {});
      triggerRef.current?.focus();
    };
  }, [open]);

  return (
    <section className="doctor-intro doctor-intro-v2" aria-labelledby="doctor-intro-title">
      <div className="wrap doctor-intro-full">
        <div className="doctor-intro-stage">
        <span className="doctor-intro-deco doctor-intro-deco-a" aria-hidden="true"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 8c4 5 4 12 0 18-4-6-4-13 0-18Zm0 18c6-3 12-3 17 1-6 3-12 3-17-1Zm0 0c-6-3-12-3-17 1 6 3 12 3 17-1Zm0 0c3 6 3 11 0 15-3-4-3-9 0-15Z"/></svg></span>
        <span className="doctor-intro-deco doctor-intro-deco-b" aria-hidden="true"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 8c4 5 4 12 0 18-4-6-4-13 0-18Zm0 18c6-3 12-3 17 1-6 3-12 3-17-1Zm0 0c-6-3-12-3-17 1 6 3 12 3 17-1Zm0 0c3 6 3 11 0 15-3-4-3-9 0-15Z"/></svg></span>
        <div className="doctor-intro-media">
          <video
            className="doctor-intro-preview"
            muted
            loop
            playsInline
            preload="metadata"
            poster={POSTER}
            aria-hidden="true"
            tabIndex={-1}
          >
            <source src={VIDEO_SRC} type="video/mp4" />
          </video>
          <div className="doctor-intro-shade" aria-hidden="true" />
          <span className="doctor-intro-frame" aria-hidden="true" />
          <div className="doctor-intro-caption">
            <div className="doctor-intro-text">
              <p className="home-kicker">{tr('A PERSONAL WELCOME')}</p>
              <h2 id="doctor-intro-title">{tr('Meet your wellness guide')}</h2>
              <p className="doctor-intro-name">{tr('Dr. Snehal Khadse')}</p>
              <p className="doctor-intro-sub">{tr('A gentle hello from the heart of your Garbh Sanskar journey.')}</p>
            </div>
            <div className="doctor-intro-watch">
              <span>{tr('WATCH')} · 0:16</span>
              <button
                ref={triggerRef}
                type="button"
                className="doctor-intro-play"
                onClick={() => setOpen(true)}
                aria-label={tr('Play the introduction video by Dr. Snehal Khadse')}
              >
                <span className="doctor-intro-ring" />
                <span className="doctor-intro-ring" />
                <PlayIcon />
              </button>
            </div>
          </div>
        </div>
        </div>
      </div>

      {open && createPortal(
        <div className="doctor-video-modal" role="dialog" aria-modal="true" aria-label={tr('Dr. Snehal Khadse')}>
          <button type="button" className="doctor-video-backdrop" aria-label={tr('Close video')} onClick={() => setOpen(false)} />
          <div className="doctor-video-dialog">
            <video src={VIDEO_SRC} poster={POSTER} controls autoPlay playsInline />
            <button ref={closeRef} type="button" className="doctor-video-close" aria-label={tr('Close video')} onClick={() => setOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
