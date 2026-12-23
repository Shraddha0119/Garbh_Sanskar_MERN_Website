import React from 'react';
import useReveal from './useReveal';

// What mothers can expect: two gently gliding ribbons of promise cards.
// These are the centre's promises, not customer reviews. Add genuine reviews here
// only after each family gives permission.

const PREVIEWS = [
  { q: 'A calmer daily rhythm, with one short practice for you and your baby each day.', who: 'Daily practice' },
  { q: 'Guidance that feels gentle and clear, and fits into everyday life without pressure.', who: 'Simple guidance' },
  { q: 'A warm space to pause, reflect and feel supported through all nine months.', who: 'Steady support' },
  { q: 'Lessons in English, Hindi and Marathi, so the whole family can join in.', who: 'For the whole family' },
];

function Ribbon({ items, tr, reverse, tone }) {
  // The list is rendered twice for a seamless loop; the copy is hidden from screen readers.
  const card = (p, key, hidden) => (
    <li key={key} className={`gs-rv-card ${tone}`} aria-hidden={hidden || undefined}>
      <div className="gs-rv-top">
        <span className="gs-rv-stars" aria-hidden="true">✦</span>
        <span className="gs-rv-quote" aria-hidden="true">”</span>
      </div>
      <blockquote>{tr(p.q)}</blockquote>
      <p className="gs-rv-who"><strong>{tr(p.who)}</strong> · {tr('Our promise')}</p>
    </li>
  );
  return (
    <div className="gs-rv-ribbon">
      <ul className={`gs-rv-track${reverse ? ' is-reverse' : ''}`}>
        {items.map((p, i) => card(p, `a${i}`, false))}
        {items.map((p, i) => card(p, `b${i}`, true))}
      </ul>
    </div>
  );
}

export default function TestimonialRibbons({ tr }) {
  const ref = useReveal();
  const second = [PREVIEWS[2], PREVIEWS[3], PREVIEWS[0], PREVIEWS[1]];
  return (
    <section className="gs-reviews" aria-labelledby="reviews-title" ref={ref}>
      {/* Compact header row: title on the left, permission note + link on the right. */}
      <div className="wrap gs-reviews-head" data-reveal>
        <div className="gs-reviews-title">
          <p className="gs-kicker">✦ &nbsp;{tr('OUR PROMISE')}</p>
          <h2 id="reviews-title">{tr('What every')} <em>{tr('mother can expect')}</em></h2>
        </div>
        <div className="gs-reviews-note">
          <p>
            {tr('Real stories from our families will be shared here, with their permission.')}
          </p>
          <a className="gs-text-link" href="#contact">{tr('Share your experience')} <span aria-hidden="true">↗</span></a>
        </div>
      </div>
      <div className="gs-rv-rows" data-reveal>
        <Ribbon items={PREVIEWS} tr={tr} tone="is-ivory" />
        <Ribbon items={second} tr={tr} tone="is-peach" reverse />
      </div>
    </section>
  );
}
