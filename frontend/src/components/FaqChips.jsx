import React, { useState } from 'react';
import useReveal from './useReveal';

// FAQ: centered accordion with topic chips. One answer open at a time,
// smooth height animation (grid rows 0fr -> 1fr), plus/minus icon.

const TOPICS = [
  { id: 'all', label: 'All' },
  { id: 'course', label: 'The course' },
  { id: 'enrol', label: 'Enrolment & fees' },
  { id: 'care', label: 'Care & safety' },
];

const FAQS = [
  { topic: 'course', q: 'Who is the Garbh Sanskar course for?', a: 'The program is intended for expecting mothers who would like to explore Garbh Sanskar traditions and pregnancy wellness education.' },
  { topic: 'course', q: 'How long is the course?', a: 'The planned course covers nine months and 36 weeks, with one planned video per week and daily activity slots.' },
  { topic: 'enrol', q: 'How can I enroll?', a: 'Create an account, choose the course, complete the details, and pay securely through the UPI QR. Course access starts after centre approval.' },
  { topic: 'enrol', q: 'How much does the course cost?', a: 'The current course price is shown securely at checkout. Contact the care team if you need help before paying.' },
  { topic: 'care', q: 'Does this replace medical advice?', a: 'No. The platform is for education and general wellness. Always follow your own healthcare professional’s advice.' },
];

export default function FaqChips({ tr }) {
  const [topic, setTopic] = useState('all');
  const [open, setOpen] = useState(FAQS[0].q);
  const ref = useReveal();
  const list = FAQS.filter((f) => topic === 'all' || f.topic === topic);

  const pickTopic = (id) => {
    setTopic(id);
    const first = FAQS.find((f) => id === 'all' || f.topic === id);
    setOpen(first ? first.q : null);
  };

  return (
    <section id="faq" className="gs-faq" aria-labelledby="faq-title" ref={ref}>
      <span className="gs-faq-mark" aria-hidden="true">?</span>
      <div className="wrap gs-faq-inner">
        <div className="gs-faq-head" data-reveal>
          <p className="gs-kicker">✦ &nbsp;{tr('QUESTIONS MOTHERS ASK')}</p>
          <h2 id="faq-title">{tr('Before you enroll')}</h2>
          <p>{tr('A few helpful answers as you consider your journey with us.')}</p>
        </div>

        <div className="gs-faq-chips" role="group" aria-label={tr('Filter questions by topic')} data-reveal>
          {TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={topic === t.id ? 'is-active' : ''}
              aria-pressed={topic === t.id}
              onClick={() => pickTopic(t.id)}
            >
              {tr(t.label)}
            </button>
          ))}
        </div>

        <div className="gs-faq-list" data-reveal>
          {list.map((f, i) => {
            const isOpen = open === f.q;
            const id = `faq-panel-${FAQS.indexOf(f)}`;
            return (
              <div key={f.q} className={`gs-faq-item${isOpen ? ' is-open' : ''}`} style={{ '--i': i }}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={id}
                    onClick={() => setOpen(isOpen ? null : f.q)}
                  >
                    <span>{tr(f.q)}</span>
                    <span className="gs-faq-icon" aria-hidden="true"><i /><i /></span>
                  </button>
                </h3>
                <div className="gs-faq-panel" id={id} role="region" aria-hidden={!isOpen}>
                  <div><p>{tr(f.a)}</p></div>
                </div>
              </div>
            );
          })}
        </div>

        <a href="#contact" className="gs-text-link gs-faq-more" data-reveal>
          {tr('Still have questions? Contact us')} <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}
