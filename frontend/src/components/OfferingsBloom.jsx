import React, { useEffect, useRef, useState } from 'react';
import useReveal from './useReveal';

// What We Offer: a 10-petal flower carousel.
// Four petals are visible at a time, arranged as a flower around a centre disc.
// Next turns the flower 90° clockwise and blooms the next four offerings;
// Previous turns it counterclockwise. It wraps seamlessly after petal 10.
// All 10 offerings are also listed for screen readers, and a live region
// announces which four are showing.

const PETALS = [
  { title: 'Complete 9-Month Journey', text: 'A planned Garbh Sanskar program for expecting mothers.', icon: 'moon' },
  { title: '36 Weekly Learning Videos', text: 'One recorded session every week, with guidance and stories.', icon: 'play' },
  { title: '7 Days of Daily Activities', text: 'Different Garbh Sanskar activities for every day.', icon: 'sun' },
  { title: 'Yoga & Pranayama', text: 'Mindful movement and breathing awareness.', icon: 'lotus' },
  { title: 'Meditation & Mindfulness', text: 'Space for stillness, reflection and calm.', icon: 'drop' },
  { title: 'Prarthana, Stories & Shlokas', text: 'Prayers, stories and Garbh Samvad with your baby.', icon: 'book' },
  { title: 'Garbh Sangeet & Sanskar Geet', text: 'Soothing sounds and traditional songs.', icon: 'music' },
  { title: 'Nutrition Awareness', text: 'The foundations of pregnancy nutrition.', icon: 'leaf' },
  { title: 'Pregnancy & Newborn Care', text: 'Learning for pregnancy and your baby’s first days.', icon: 'heart' },
  { title: 'Parenting Guidance', text: 'Thoughtful approaches to early parenthood.', icon: 'hands' },
];

const ICONS = {
  moon: <path d="M15 3a8 8 0 1 0 6 11 6.5 6.5 0 1 1-6-11z" />,
  play: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5 3.5-5 3.5z" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  lotus: <><path d="M12 20c-4 0-8-2-9-6 3 0 6 1 9 4 3-3 6-4 9-4-1 4-5 6-9 6z" /><path d="M12 18c-2-2-3-5-3-8 1-2 2-4 3-5 1 1 2 3 3 5 0 3-1 6-3 8z" /></>,
  drop: <><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5" /></>,
  book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></>,
  music: <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>,
  leaf: <><path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15" /><path d="M5 19l8-8" /></>,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  hands: <><path d="M7 11V6a1.5 1.5 0 0 1 3 0v5" /><path d="M10 10V4.5a1.5 1.5 0 0 1 3 0V10" /><path d="M13 10V6a1.5 1.5 0 0 1 3 0v6c0 4-2.5 8-6.5 8S4 17 4 14v-2a1.5 1.5 0 0 1 3 0" /></>,
};

const SHOW = 4;
const TURN = 820; // ms, keep in step with --turn in sections.css
const AUTO = 4200; // ms between automatic clockwise turns
const SLOT_ANGLES = [-45, 45, 135, 225]; // top-left, top-right, bottom-right, bottom-left (clockwise)

export default function OfferingsBloom({ tr, go }) {
  const ref = useReveal();
  const [start, setStart] = useState(0);
  const [rot, setRot] = useState(0);
  const [fading, setFading] = useState(false);
  const [shift, setShift] = useState(0); // quarter turns already applied to the content
  const busy = useRef(false);
  const timers = useRef([]);

  const startRef = useRef(0);
  const paused = useRef(false);  // hover or keyboard focus on the flower or its controls
  const inView = useRef(false);  // only turn while the section is on screen

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { startRef.current = start; }, [start]);

  // Turn clockwise on its own, continuously. Pauses on hover/focus, when the
  // section is off screen or the tab is hidden, and never runs for reduced motion.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const section = ref.current;
    let io;
    if (section && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(([e]) => { inView.current = e.isIntersecting; }, { threshold: 0.35 });
      io.observe(section);
    } else {
      inView.current = true;
    }
    const id = setInterval(() => {
      if (!paused.current && inView.current && !document.hidden) turnRef.current(1);
    }, AUTO);
    return () => { clearInterval(id); if (io) io.disconnect(); };
  }, [ref]);

  const turn = (dir) => {
    if (busy.current) return; // never start a turn while one is running
    busy.current = true;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nextStart = (startRef.current + dir * SHOW + PETALS.length * 3) % PETALS.length;
    startRef.current = nextStart;
    if (reduce) {
      setRot((r) => r + dir * 90);
      setShift((n) => n + dir);
      setStart(nextStart);
      busy.current = false;
      return;
    }
    setRot((r) => r + dir * 90);
    setFading(true);
    timers.current.push(setTimeout(() => { setStart(nextStart); setShift((n) => n + dir); setFading(false); }, TURN * 0.42));
    timers.current.push(setTimeout(() => { busy.current = false; }, TURN + 40));
  };

  const turnRef = useRef(turn);
  turnRef.current = turn;
  const hold = { onMouseEnter: () => { paused.current = true; }, onMouseLeave: () => { paused.current = false; }, onFocus: () => { paused.current = true; }, onBlur: () => { paused.current = false; } };

  // Petals in reading order: top-left, top-right, bottom-right, bottom-left.
  const visible = Array.from({ length: SHOW }, (_, i) => (start + i) % PETALS.length);
  const first = visible[0] + 1;
  const last = visible[SHOW - 1] + 1;
  // Each slot travels with the flower, so pick its petal from where it rests now:
  // the slot sitting top-left always shows the first of the four.
  const slotPetal = (i) => visible[(((i + shift) % SHOW) + SHOW) % SHOW];

  return (
    <section id="offerings" className="gs-offer" aria-labelledby="offer-title" ref={ref}>
      <span className="gs-offer-glow" aria-hidden="true" />
      <div className="wrap gs-offer-grid">
        <div className="gs-offer-copy" data-reveal>
          <p className="gs-kicker">✦ &nbsp;{tr('WHAT WE OFFER')}</p>
          <h2 id="offer-title">{tr('Our 9-Month')} <em>{tr('Program')}</em></h2>
          <p className="gs-offer-lead">{tr('Ten gentle parts of one journey. The flower turns on its own; hover to pause or use the arrows.')}</p>

          <div className="gs-flower-nav" {...hold}>
            <button type="button" onClick={() => turn(-1)} aria-label={tr('Previous offerings (turn counterclockwise)')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.7" /><path d="M4 4v4.5h4.5" /></svg>
            </button>
            <div className="gs-flower-count" aria-hidden="true">
              <strong>{String(first).padStart(2, '0')}–{String(last).padStart(2, '0')}</strong>
              <span>/ 10</span>
            </div>
            <button type="button" className="is-next" onClick={() => turn(1)} aria-label={tr('Next offerings (turn clockwise)')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.7" /><path d="M20 4v4.5h-4.5" /></svg>
            </button>
          </div>
          <ol className="gs-flower-pips" aria-hidden="true">
            {PETALS.map((p, i) => <li key={p.title} className={visible.includes(i) ? 'is-on' : ''} />)}
          </ol>
          <p className="gs-sr" aria-live="polite">
            {tr('Showing offerings {first}–{last} of {total}', { first, last, total: 10 })}
          </p>

          <div className="gs-offer-foot">
            <a
              href="/courses"
              className="gs-text-link"
              onClick={(e) => { e.preventDefault(); go('courses'); }}
            >
              {tr('Explore the program')} <span aria-hidden="true">→</span>
            </a>
            <p>{tr('Planned progress tracking for weekly video sessions and daily activity completion. Course materials and progress features are being prepared.')}</p>
            <small>{tr('Wellness content is educational and should be reviewed with your healthcare professional.')}</small>
          </div>
        </div>

        <div className="gs-flower-stage" data-reveal {...hold}>
          <div className={`gs-flower${fading ? ' is-fading' : ''}`} style={{ '--rot': `${rot}deg` }} aria-hidden="true">
            {SLOT_ANGLES.map((angle, i) => {
              const idx = slotPetal(i);
              const p = PETALS[idx];
              return (
                <div key={angle} className={`gs-fslot tone-${idx % 4}`} style={{ '--a': `${angle}deg` }}>
                  <div className="gs-fpetal">
                    <div className="gs-fpetal-body">
                      <span className="gs-fpetal-num">{String(idx + 1).padStart(2, '0')}</span>
                      <svg className="gs-fpetal-icon" viewBox="0 0 24 24">{ICONS[p.icon]}</svg>
                      <h3>{tr(p.title)}</h3>
                      <p>{tr(p.text)}</p>
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="gs-flower-core">
              <span>9</span>
              <small>{tr('MONTHS')}</small>
            </div>
          </div>
        </div>

        {/* Every offering, always available to assistive technology */}
        <ul className="gs-sr" aria-label={tr('All program offerings')}>
          {PETALS.map((p) => <li key={p.title}>{tr(p.title)}: {tr(p.text)}</li>)}
        </ul>
      </div>
    </section>
  );
}
