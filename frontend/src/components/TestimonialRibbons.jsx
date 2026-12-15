import React from 'react';
import useReveal from './useReveal';

// Testimonials: two gently gliding ribbons of review cards.
// IMPORTANT: these are placeholder previews, not real customer reviews.
// Replace PREVIEWS with genuine reviews only after each family gives permission.

const PREVIEWS = [
  { q: 'The weekly practices gave our family a calmer rhythm and a meaningful way to learn together.', who: 'Course participant' },
  { q: 'The guidance feels gentle, clear, and easy to bring into everyday life without pressure.', who: 'Expecting mother' },
  { q: 'A warm space to pause, reflect, and feel supported throughout the pregnancy journey.', who: 'Community member' },
  { q: 'Genuine family stories will appear here after the centre receives clear permission to publish them.', who: 'Verified reviews coming soon' },
];

function Ribbon({ items, tr, reverse, tone }) {
  // The list is rendered twice for a seamless loop; the copy is hidden from screen readers.
  const card = (p, key, hidden) => (
    <li key={key} className={`gs-rv-card ${tone}`} aria-hidden={hidden || undefined}>
      <div className="gs-rv-top">
        <span className="gs-rv-stars" role="img" aria-label={tr('Sample rating display')}>★★★★★</span>
        <span className="gs-rv-quote" aria-hidden="true">”</span>
      </div>
      <blockquote>{tr(p.q)}</blockquote>
      <p className="gs-rv-who"><strong>{tr(p.who)}</strong> · {tr('Placeholder preview')}</p>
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
          <p className="gs-kicker">✦ &nbsp;{tr("MOTHERS' EXPERIENCES")}</p>
          <h2 id="reviews-title">{tr('Words from')} <em>{tr('families')}</em></h2>
        </div>
        <div className="gs-reviews-note">
          <p>
            <span className="gs-badge">{tr('Placeholder previews')}</span>
            {tr('Genuine stories appear here only after each family gives permission.')}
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
