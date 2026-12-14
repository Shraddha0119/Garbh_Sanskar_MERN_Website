import React from 'react';

// Footer: deep plum "statement wordmark" layout, compact spacing.
// Final CTA + brand on the left, three link columns, a legal bar, then a
// large Garbh Sanskar wordmark as the closing flourish.

const EMAIL = 'garbhsanskarcenter@gmail.com';
const PHONE = '+917588801255';
const PHONE_LABEL = '+91 75888 01255';
const WHATSAPP = 'https://wa.me/917588801255';
const INSTAGRAM = 'https://www.instagram.com/reel/CoE4fnLg181/';

export default function SiteFooter({ tr, go }) {
  const home = (hash) => ({ href: `/${hash}`, onClick: () => go('home') });
  const to = (view, path) => ({ href: path, onClick: (e) => { e.preventDefault(); go(view); } });

  return (
    <footer className="gs-footer">
      <div className="wrap">
        <div className="gs-ft-grid">
          <div className="gs-ft-cta">
            <a className="gs-ft-brand" {...to('home', '/')}>
              <img src="/garbh-sanskar-logo.png" alt="" />
              <span>GARBH SANSKAR<small>{tr('A thoughtful beginning')}</small></span>
            </a>
            <h2>
              {tr('Ready to begin your')}<br />
              <em>{tr('nine-month journey?')}</em>
            </h2>
            <p>{tr('A gentle space for learning, connection, and care throughout pregnancy.')}</p>
            <div className="gs-ft-actions">
              <a className="gs-ft-primary" {...to('courses', '/courses')}>{tr('Start the program')} <span aria-hidden="true">↗</span></a>
              <a className="gs-ft-ghost" {...home('#contact')}>{tr('Talk to our care team')}</a>
            </div>
          </div>

          <nav className="gs-ft-col" aria-label={tr('Footer navigation')}>
            <strong>{tr('EXPLORE')}</strong>
            <a {...home('')}>{tr('Home')}</a>
            <a {...home('#about')}>{tr('About Us')}</a>
            <a {...home('#journey')}>{tr('Our Journey')}</a>
            <a {...home('#faq')}>{tr('FAQ')}</a>
            <a {...home('#contact')}>{tr('Contact')}</a>
          </nav>

          <nav className="gs-ft-col" aria-label={tr('Program')}>
            <strong>{tr('PROGRAM')}</strong>
            <a {...home('#offerings')}>{tr('9-Month Journey')}</a>
            <a {...home('#offerings')}>{tr('Weekly Learning Videos')}</a>
            <a {...home('#offerings')}>{tr('Daily Activities')}</a>
            <a {...to('courses', '/courses')}>{tr('Full Garbh Sanskar Course')}</a>
          </nav>

          <div className="gs-ft-col">
            <strong>{tr('CONTACT')}</strong>
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <a href={`tel:${PHONE}`}>{PHONE_LABEL}</a>
            <span className="gs-ft-muted">{tr('Course and centre enquiries')}</span>
            <div className="gs-ft-social">
              <a href={WHATSAPP} target="_blank" rel="noreferrer" aria-label="WhatsApp">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.5A8.4 8.4 0 1 1 21 11.5z" /></svg>
              </a>
              <a href={INSTAGRAM} target="_blank" rel="noreferrer" aria-label="Instagram">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.3" cy="6.7" r=".6" /></svg>
              </a>
              <a href={`mailto:${EMAIL}`} aria-label={tr('Email us')}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 6l-10 7L2 6" /></svg>
              </a>
              <a href={`tel:${PHONE}`} aria-label={tr('Call us')}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></svg>
              </a>
            </div>
          </div>
        </div>

        <p className="gs-ft-care">
          {tr('Our content supports education and general wellness. It does not replace medical advice, diagnosis, or treatment from your healthcare professional.')}
        </p>

        <div className="gs-ft-bar">
          <span>© {new Date().getFullYear()} Garbh Sanskar. {tr('All rights reserved.')}</span>
          <span className="gs-ft-legal">
            <a {...to('terms', '/terms')}>{tr('Terms & Conditions')}</a>
            <a {...to('privacy', '/privacy')}>{tr('Privacy Policy')}</a>
            <span>{tr('Made with care ♡')}</span>
          </span>
        </div>
      </div>
      <div className="gs-ft-wordmark" aria-hidden="true">Garbh <em>Sanskar</em></div>
    </footer>
  );
}
