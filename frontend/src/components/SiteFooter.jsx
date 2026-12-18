import React, { useState } from 'react';

// Footer: deep plum "statement wordmark" layout, compact spacing.
// Final CTA + brand on the left, three link columns, a legal bar, then a
// large Garbh Sanskar wordmark as the closing flourish.

const EMAIL = 'garbhsanskarcenter@gmail.com';
const PHONE = '+917588801255';
const PHONE_LABEL = '+91 75888 01255';
const WHATSAPP = 'https://wa.me/917588801255?text=' + encodeURIComponent('Hello, I would like to know more about Garbh Sanskar.');
const INSTAGRAM = 'https://www.instagram.com/reel/CoE4fnLg181/';

export default function SiteFooter({ tr, go }) {
  const home = (hash) => ({ href: `/${hash}`, onClick: () => go('home') });
  // On phones each link group folds into a tap-to-open row; on larger screens the groups are always open.
  const [open, setOpen] = useState({});
  const head = (key, label) => (
    <strong className="gs-ft-head">
      <button type="button" className="gs-ft-toggle" aria-expanded={!!open[key]} onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))}>
        {label}<span className="gs-ft-plus" aria-hidden="true">{open[key] ? '−' : '+'}</span>
      </button>
    </strong>
  );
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

          <nav className={'gs-ft-col' + (open.explore ? ' is-open' : '')} aria-label={tr('Footer navigation')}>
            {head('explore', tr('EXPLORE'))}
            <a {...home('')}>{tr('Home')}</a>
            <a {...home('#about')}>{tr('About Us')}</a>
            <a {...home('#journey')}>{tr('Our Journey')}</a>
            <a {...home('#faq')}>{tr('FAQ')}</a>
            <a {...home('#contact')}>{tr('Contact')}</a>
          </nav>

          <nav className={'gs-ft-col' + (open.program ? ' is-open' : '')} aria-label={tr('Program')}>
            {head('program', tr('PROGRAM'))}
            <a {...home('#offerings')}>{tr('9-Month Journey')}</a>
            <a {...home('#offerings')}>{tr('Weekly Learning Videos')}</a>
            <a {...home('#offerings')}>{tr('Daily Activities')}</a>
            <a {...to('courses', '/courses')}>{tr('Full Garbh Sanskar Course')}</a>
          </nav>

          <div className={'gs-ft-col' + (open.contact ? ' is-open' : '')}>
            {head('contact', tr('CONTACT'))}
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <a href={`tel:${PHONE}`}>{PHONE_LABEL}</a>
            <span className="gs-ft-muted">{tr('Course and centre enquiries')}</span>
            <div className="gs-ft-social">
              <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label={tr('Chat on WhatsApp (opens in a new tab)')} title="WhatsApp">
                {/* Chat bubble with a handset inside, so it reads as WhatsApp rather than a plain message */}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3.5 20.5l1.3-4.2A8.6 8.6 0 1 1 8 19.3z" />
                  <path d="M9.2 8.4c.2-.4.6-.5.9-.3l.9 1c.2.3.2.6 0 .9l-.4.5c.5 1 1.3 1.8 2.3 2.3l.5-.4c.3-.2.6-.2.9 0l1 .9c.2.3.1.7-.3.9-.6.4-1.3.5-2 .3a7 7 0 0 1-4.1-4.1c-.2-.7-.1-1.4.3-2z" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" aria-label={tr('Instagram (opens in a new tab)')} title="Instagram">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a href={`mailto:${EMAIL}`} aria-label={tr('Email us')} title={EMAIL}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3.5 7l8.5 6 8.5-6" /></svg>
              </a>
              <a href={`tel:${PHONE}`} aria-label={tr('Call us')} title={PHONE_LABEL}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16.4v2.8a1.9 1.9 0 0 1-2.1 1.9 18.8 18.8 0 0 1-8.2-2.9 18.5 18.5 0 0 1-5.7-5.7 18.8 18.8 0 0 1-2.9-8.2A1.9 1.9 0 0 1 4 2.2h2.8a1.9 1.9 0 0 1 1.9 1.6c.1.9.4 1.8.7 2.7a1.9 1.9 0 0 1-.4 2L7.8 9.6a15.2 15.2 0 0 0 5.7 5.7l1.1-1.2a1.9 1.9 0 0 1 2-.4c.9.3 1.8.6 2.7.7a1.9 1.9 0 0 1 1.7 2z" /></svg>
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
