import React from 'react';

// About: "The Heart of Garbh Sanskar". A compact three-part composition:
// heading on the left, an arched photo with an overlapping illustration in the
// middle, and the three principles on a gold vine on the right.
// The <section> keeps id="about" and the about-profile class so the
// slide-over-the-doctor-video scroll and the reveal observer keep working.

const PRINCIPLES = [
  {
    title: 'A calm mind',
    text: 'Peace is your baby’s first home.',
    icon: (
      <>
        <path d="M12 21c-5-3-8-7-8-11a8 8 0 0 1 16 0c0 4-3 8-8 11z" />
        <path d="M12 8v6M9 11h6" />
      </>
    ),
  },
  {
    title: 'Sound & bond',
    text: 'Garbh Sangeet, mantras and stories.',
    icon: (
      <>
        <path d="M9 18V5l11-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="17" cy="16" r="3" />
      </>
    ),
  },
  {
    title: 'Nourish & move',
    text: 'Wholesome food, gentle yoga, mindful breath.',
    icon: (
      <>
        <path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15" />
        <path d="M5 19l8-8" />
      </>
    ),
  },
];

export default function AboutHeart({ tr }) {
  return (
    <section id="about" className="about-profile about-heart">
      <div className="wrap ah-grid">
        <div className="ah-copy">
          <h2 className="ah-title">
            <span>{tr('The Heart of')}</span>{' '}
            <em>{tr('Garbh Sanskar')}</em>
          </h2>
          <p className="ah-subtitle ah-rise">{tr('Where a mother’s calm becomes her baby’s first lullaby.')}</p>
          <p className="ah-intro ah-rise">{tr('A timeless Indian tradition of nurturing your baby before birth.')}</p>
          <a className="ah-cta ah-rise" href="#journey">
            {tr('Discover Our Course')} <span aria-hidden="true">↗</span>
          </a>
        </div>

        <div className="ah-visual">
          <span className="ah-halo" aria-hidden="true" />
          <span className="ah-arch-outline" aria-hidden="true" />
          <figure className="ah-arch">
            <img src="/about-meditation.svg" alt={tr('Illustration of an expectant mother meditating beside a lotus and two diyas')} loading="lazy" />
          </figure>
          <figure className="ah-circle">
            <img src="/garbh-sanskar-illustration.svg" alt={tr('Illustration of an expectant mother cradling her bump in a sunrise garden')} loading="lazy" />
          </figure>
        </div>

        <ul className="ah-vine">
          {PRINCIPLES.map((p, i) => (
            <li className="ah-principle ah-rise" key={p.title} style={{ '--ah-order': i }}>
              <span className="ah-bead">
                <svg viewBox="0 0 24 24" aria-hidden="true">{p.icon}</svg>
              </span>
              <div>
                <h3>{tr(p.title)}</h3>
                <p>{tr(p.text)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="wrap ah-disclaimer">
        {tr('Wellness content is educational and should be reviewed with your healthcare professional.')}
      </p>
    </section>
  );
}
