import React, { useState } from 'react';

// Nine-Month Journey, design "Bloom Timeline": nine months on one gold line,
// grouped into three stages, each dot a little larger than the last.
// Choosing a month shows its theme and its four weeks.
// Keeps id="journey" (hero and About link here) and id="journey-months".

const MONTHS = [
  'New beginnings',
  'Gentle connection',
  'Mindful moments',
  'Growing together',
  'Nurturing care',
  'Calm & confidence',
  'Meaningful rituals',
  'Preparing with love',
  'A beautiful welcome',
];

const STAGES = [
  { key: 'rooting', label: 'MONTHS 1–3 · ROOTING' },
  { key: 'growing', label: 'MONTHS 4–6 · GROWING' },
  { key: 'blossoming', label: 'MONTHS 7–9 · BLOSSOMING' },
];

const STEPS = [
  ['01', 'Create your account', 'Begin with a simple registration.'],
  ['02', 'Request course access', 'Our centre will review your request.'],
  ['03', 'Learn at your own pace', 'Explore lessons and activities as they become available.'],
];

const pad = n => String(n).padStart(2, '0');

export default function JourneyBloom({ tr, courseText }) {
  const [selected, setSelected] = useState(0);
  const firstWeek = selected * 4 + 1;
  const weeks = [0, 1, 2, 3].map(i => firstWeek + i);

  const onKeyDown = event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = (selected + (event.key === 'ArrowRight' ? 1 : MONTHS.length - 1)) % MONTHS.length;
    setSelected(next);
    const buttons = event.currentTarget.querySelectorAll('button');
    buttons[next]?.focus();
  };

  return (
    <section id="journey" className="journey-bloom">
      <span className="jb-thread" aria-hidden="true" />
      <div className="wrap">
        <div className="jb-head">
          <div>
            <p className="home-kicker">✦ &nbsp; {tr('THE NINE-MONTH JOURNEY')}</p>
            <h2>
              {tr('A journey to cherish,')}
              <br />
              <em>{tr('one week at a time.')}</em>
            </h2>
          </div>
          <div className="jb-intro jb-rise">
            <p className="jb-lead">{courseText}</p>
            <p>{tr('Our planned journey is organised into four weeks per month, with weekly lessons and daily activities. Course access is subject to centre approval.')}</p>
          </div>
        </div>

        <div className="jb-track" id="journey-months">
          <div className="jb-track-inner">
            <div className="jb-stages" aria-hidden="true">
              {STAGES.map(stage => (
                <p key={stage.key} className={'jb-stage jb-stage-' + stage.key}>{tr(stage.label)}</p>
              ))}
            </div>
            <div className="jb-months" role="group" aria-label={tr('Choose a month')} onKeyDown={onKeyDown}>
              <span className="jb-line" aria-hidden="true" />
              {MONTHS.map((theme, i) => {
                const active = i === selected;
                return (
                  <button
                    type="button"
                    key={theme}
                    className={'jb-month jb-stage-' + STAGES[Math.floor(i / 3)].key + (active ? ' is-active' : '')}
                    aria-pressed={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setSelected(i)}
                    style={{ '--jb-order': i, '--jb-size': 16 + i * 3.5 + 'px' }}
                  >
                    <span className="jb-dot-wrap" aria-hidden="true"><span className="jb-dot" /></span>
                    <small>{tr('MONTH')} {pad(i + 1)}</small>
                    <strong>{tr(theme)}</strong>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="jb-detail jb-rise" aria-live="polite">
          <div className="jb-detail-copy" key={selected}>
            <p className="jb-detail-meta">
              {tr('MONTH')} {pad(selected + 1)} · {tr('Weeks')} {firstWeek}–{firstWeek + 3}
            </p>
            <p className="jb-detail-title">{tr(MONTHS[selected])}</p>
            <p className="jb-detail-text">
              {tr('Every week: one recorded live session and seven days of different Garbh Sanskar activities.')}
            </p>
          </div>
          <ol className="jb-weeks" key={'w' + selected}>
            {weeks.map(week => (
              <li key={week}>
                <small>{tr('WEEK')}</small>
                <strong>{week}</strong>
              </li>
            ))}
          </ol>
        </div>

        <div className="jb-steps jb-rise">
          {STEPS.map(([n, title, text]) => (
            <p key={n}>
              <span aria-hidden="true">{n}</span>
              <span>
                <strong>{tr(title)}</strong>
                <small>{tr(text)}</small>
              </span>
            </p>
          ))}
          <a className="home-button jb-cta" href="#journey-months">
            {tr('Explore 9-Month Journey')}
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </section>
  );
}
