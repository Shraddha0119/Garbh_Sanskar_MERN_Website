import React, { useState } from 'react';
import useReveal from './useReveal';

// FAQ: centered accordion with topic chips. One answer open at a time,
// smooth height animation (grid rows 0fr -> 1fr), plus/minus icon.
// Some answers are "rich": a short article with a heading, our own illustration
// and a "Read more" part (see RichAnswer below). All text goes through tr().

const TOPICS = [
  { id: 'all', label: 'All' },
  { id: 'course', label: 'The course' },
  { id: 'enrol', label: 'Enrolment & fees' },
  { id: 'care', label: 'Care & safety' },
];

const FAQS = [
  {
    topic: 'course',
    q: 'Who is the Garbh Sanskar course for?',
    a: 'The program is intended for expecting mothers who would like to explore Garbh Sanskar traditions and pregnancy wellness education.',
    rich: {
      heading: 'Who will find it helpful',
      art: 'family',
      body: 'Whether this is your first baby or not, the course gives your pregnancy a calm daily rhythm of learning, music, reading and gentle activities. Fathers and family members are welcome to join in too.',
      more: [
        { title: 'First-time mothers', text: 'Simple daily steps and weekly learning help you feel prepared and less anxious.' },
        { title: 'Mothers who have done this before', text: 'A quiet routine that gives this pregnancy its own special time.' },
        { title: 'Working mothers', text: 'Short activities that fit into a busy day, on your phone, at your own pace.' },
        { title: 'Fathers and family', text: 'Talking to the baby, music and reading together make everyone part of the journey.' },
      ],
      note: 'If your pregnancy needs special medical care, check with your doctor before starting any yoga or exercise.',
    },
  },
  { topic: 'course', q: 'How long is the course?', a: 'The planned course covers nine months and 36 weeks, with one planned video per week and daily activity slots.' },
  { topic: 'enrol', q: 'How can I enroll?', a: 'Create an account, choose the course, complete the details, and pay securely through the UPI QR. Course access starts after centre approval.' },
  { topic: 'enrol', q: 'How much does the course cost?', a: 'The current course price is shown securely at checkout. Contact the care team if you need help before paying.' },
  {
    topic: 'care',
    q: 'Does this replace medical advice?',
    a: 'No. The platform is for education and general wellness. Always follow your own healthcare professional’s advice.',
    rich: {
      heading: 'What science says',
      art: 'science',
      body: 'A baby’s brain and body begin forming in the very first weeks of pregnancy and keep growing every single day. That is why a mother’s physical health, emotional wellbeing, nutrition and daily lifestyle matter so much during these nine months.',
      lead: 'The aim of Garbh Sanskar is not to create a “perfect baby”. It is to help the mother feel calmer and more positive, deepen the bond between mother and baby, and bring nourishing food, gentle yoga, good reading, music and creative activities into everyday life.',
      more: [
        { title: 'Your baby can hear', text: 'From around the middle of pregnancy, babies begin to respond to sounds, and newborns often recognise their mother’s voice. Talking, singing and reading aloud are simple ways to connect.' },
        { title: 'Calm matters', text: 'Long-term stress is not good for mother or baby. Breathing practice, prayer, music and rest are gentle ways to feel more settled.' },
        { title: 'Food and movement', text: 'A balanced diet and doctor-approved activity support healthy growth.' },
      ],
      note: 'Garbh Sanskar works alongside your regular check-ups, never in place of them. Always follow your doctor’s advice.',
    },
  },
];

// Our own illustrations (no outside images): soft, painted look with glow and depth.
function Bokeh({ dots }) {
  return (
    <g filter="url(#gsArtSoft)">
      {dots.map(([x, y, r, c, o]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={c} opacity={o} />)}
    </g>
  );
}

function ArtDefs() {
  return (
    <defs>
      <filter id="gsArtSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
      <filter id="gsArtBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14" /></filter>
      <filter id="gsArtGlow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="8" result="b" />
        <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      <filter id="gsArtShadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#633B46" floodOpacity=".22" />
      </filter>
      <linearGradient id="gsArtWarm" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFF4E8" />
        <stop offset=".55" stopColor="#F9DCC8" />
        <stop offset="1" stopColor="#EFC2B0" />
      </linearGradient>
      <radialGradient id="gsArtSun" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#FFF3D6" stopOpacity=".95" />
        <stop offset="1" stopColor="#FFF3D6" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="gsArtSac" cx=".42" cy=".38" r=".62">
        <stop offset="0" stopColor="#FFF7EE" />
        <stop offset=".55" stopColor="#FBD9C6" />
        <stop offset=".85" stopColor="#F1AE97" />
        <stop offset="1" stopColor="#E28E7A" />
      </radialGradient>
      <radialGradient id="gsArtSkin" cx=".38" cy=".3" r=".8">
        <stop offset="0" stopColor="#FBD3BC" />
        <stop offset=".6" stopColor="#EFA58C" />
        <stop offset="1" stopColor="#D97F68" />
      </radialGradient>
      <radialGradient id="gsArtSkinHead" cx=".4" cy=".32" r=".75">
        <stop offset="0" stopColor="#FCDCC8" />
        <stop offset=".65" stopColor="#F0A990" />
        <stop offset="1" stopColor="#D9806A" />
      </radialGradient>
      <radialGradient id="gsArtOrbPlum" cx=".35" cy=".3" r=".8">
        <stop offset="0" stopColor="#9A6474" />
        <stop offset="1" stopColor="#4E2B36" />
      </radialGradient>
      <radialGradient id="gsArtOrbGold" cx=".35" cy=".3" r=".8">
        <stop offset="0" stopColor="#F3DDB4" />
        <stop offset="1" stopColor="#C5A16B" />
      </radialGradient>
      <radialGradient id="gsArtOrbSage" cx=".35" cy=".3" r=".8">
        <stop offset="0" stopColor="#DCE5D4" />
        <stop offset="1" stopColor="#8E9F86" />
      </radialGradient>
      <linearGradient id="gsArtLeaf" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#B9C8AE" />
        <stop offset="1" stopColor="#6F8566" />
      </linearGradient>
      <linearGradient id="gsArtRibbon" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#FFF3D6" stopOpacity="0" />
        <stop offset=".5" stopColor="#FFF3D6" stopOpacity=".95" />
        <stop offset="1" stopColor="#F3DDB4" stopOpacity=".2" />
      </linearGradient>
      <linearGradient id="gsArtDusk" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F7D9C4" />
        <stop offset=".6" stopColor="#FBE9DC" />
        <stop offset="1" stopColor="#FFF6EE" />
      </linearGradient>
      <linearGradient id="gsArtMother" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8A5463" />
        <stop offset="1" stopColor="#4E2B36" />
      </linearGradient>
      <linearGradient id="gsArtFather" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#9DAE93" />
        <stop offset="1" stopColor="#66785E" />
      </linearGradient>
    </defs>
  );
}

function Leaves({ x, y, flip }) {
  return (
    <svg x={x} y={y} width="140" height="140" viewBox="0 0 140 140" overflow="visible">
      <g transform={flip ? 'matrix(-1,0,0,1,140,0)' : undefined}>
        <path d="M20 140 C30 100 50 70 92 40" fill="none" stroke="#6F8566" strokeWidth="3" strokeLinecap="round" />
        <path d="M44 96 C20 92 6 72 8 52 C30 56 46 74 44 96Z" fill="url(#gsArtLeaf)" />
        <path d="M60 74 C62 50 80 32 102 30 C100 52 84 70 60 74Z" fill="url(#gsArtLeaf)" />
        <path d="M78 54 C70 34 76 14 92 2 C102 20 96 42 78 54Z" fill="url(#gsArtLeaf)" opacity=".9" />
        <path d="M34 118 C16 120 2 108 0 92 C18 92 32 102 34 118Z" fill="url(#gsArtLeaf)" opacity=".85" />
        <path d="M44 96 C34 84 22 70 12 56 M60 74 C72 60 86 44 100 32" fill="none" stroke="#E7EEDF" strokeWidth="1.2" opacity=".7" />
      </g>
    </svg>
  );
}

function ScienceArt() {
  return (
    <svg className="gs-faq-art" viewBox="0 0 600 360" aria-hidden="true" focusable="false">
      <ArtDefs />
      <rect width="600" height="360" fill="url(#gsArtWarm)" />
      <circle cx="120" cy="70" r="170" fill="url(#gsArtSun)" />
      <Bokeh dots={[[60, 60, 18, '#FFF8EC', 0.8], [150, 300, 26, '#FFFFFF', 0.45], [540, 40, 22, '#FFF8EC', 0.7], [470, 320, 30, '#F6C9B6', 0.6], [40, 210, 14, '#FFFFFF', 0.6], [360, 30, 12, '#FFFFFF', 0.7]]} />

      {/* light ribbons flowing from the baby to the bubbles */}
      <g fill="none" strokeLinecap="round" filter="url(#gsArtGlow)">
        <path d="M300 150 C360 100 420 80 478 84" stroke="url(#gsArtRibbon)" strokeWidth="3" />
        <path d="M320 186 C390 176 440 186 500 190" stroke="url(#gsArtRibbon)" strokeWidth="2.5" />
        <path d="M300 230 C370 260 420 282 470 286" stroke="url(#gsArtRibbon)" strokeWidth="2.5" />
        <path d="M120 120 C160 90 200 90 230 110" stroke="url(#gsArtRibbon)" strokeWidth="2" />
      </g>

      {/* the womb: glowing sac */}
      <ellipse cx="250" cy="190" rx="150" ry="140" fill="#FFE7D2" opacity=".55" filter="url(#gsArtBlur)" />
      <circle cx="250" cy="188" r="124" fill="url(#gsArtSac)" filter="url(#gsArtShadow)" />
      <circle cx="250" cy="188" r="124" fill="none" stroke="#FFF7EE" strokeWidth="3" opacity=".9" />
      <path d="M168 110 C196 84 240 72 282 80" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity=".55" />
      <path d="M150 150 C150 140 154 130 160 122" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity=".45" />

      {/* umbilical cord */}
      <path d="M300 236 C330 262 352 236 344 210 C336 186 360 170 372 196" fill="none" stroke="#E79A85" strokeWidth="7" strokeLinecap="round" />
      <path d="M300 236 C330 262 352 236 344 210 C336 186 360 170 372 196" fill="none" stroke="#F8C7B5" strokeWidth="2.5" strokeLinecap="round" opacity=".8" />

      {/* curled baby */}
      <g filter="url(#gsArtShadow)">
        <path d="M196 168 C176 210 190 268 246 284 C296 298 332 274 330 238 C328 210 306 196 282 200 C266 202 258 214 256 226 C250 206 236 192 214 176Z" fill="url(#gsArtSkin)" />
        <path d="M282 200 C312 190 334 206 332 232 C330 252 312 262 292 256 C274 250 268 232 274 214Z" fill="url(#gsArtSkin)" />
        <path d="M288 254 C296 270 286 284 270 282 C262 280 262 272 270 268 C278 266 282 262 288 254Z" fill="#E8957C" />
        <circle cx="236" cy="140" r="52" fill="url(#gsArtSkinHead)" />
        <path d="M250 196 C262 188 274 182 284 178 C292 176 296 184 290 188 C280 194 268 200 256 206Z" fill="#EFA48B" />
        <ellipse cx="288" cy="182" rx="9" ry="7" fill="#F4B49C" />
      </g>
      <path d="M255 132 q9 -6 18 0" fill="none" stroke="#9A5A55" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M262 160 q6 4 12 0" fill="none" stroke="#B86E62" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="216" cy="144" rx="10" ry="12" fill="#E0907A" opacity=".55" />
      <circle cx="264" cy="148" r="7" fill="#F6A994" opacity=".55" />
      <path d="M206 108 C214 96 230 90 246 92" fill="none" stroke="#FFF0E6" strokeWidth="5" strokeLinecap="round" opacity=".7" />

      {/* bubbles: brain, DNA, music */}
      <g filter="url(#gsArtShadow)">
        <circle cx="500" cy="86" r="50" fill="url(#gsArtOrbPlum)" />
        <circle cx="526" cy="196" r="40" fill="url(#gsArtOrbGold)" />
        <circle cx="486" cy="290" r="36" fill="url(#gsArtOrbSage)" />
      </g>
      <circle cx="500" cy="86" r="50" fill="none" stroke="#F3DDB4" strokeWidth="2" opacity=".8" />
      <g fill="none" stroke="#FCE3D6" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M498 60 C486 56 474 62 474 74 C464 78 464 94 474 98 C474 110 488 114 498 108 Z" />
        <path d="M502 60 C514 56 526 62 526 74 C536 78 536 94 526 98 C526 110 512 114 502 108 Z" />
        <path d="M484 76 C490 80 492 86 488 92 M516 76 C510 80 508 86 512 92 M500 62 V108" />
      </g>
      <g fill="#FFE9B8" filter="url(#gsArtGlow)">
        <circle cx="480" cy="82" r="2.6" /><circle cx="520" cy="96" r="2.6" /><circle cx="506" cy="70" r="2" />
      </g>
      <g fill="none" strokeLinecap="round" strokeWidth="3">
        <path d="M514 168 C538 180 514 196 538 208 C514 220 538 232 514 224" stroke="#633B46" />
        <path d="M538 168 C514 180 538 196 514 208 C538 220 514 232 538 224" stroke="#FFF6EA" />
      </g>
      <g stroke="#633B46" strokeWidth="1.6" opacity=".6">
        <path d="M519 178 H533 M519 198 H533 M519 218 H533" />
      </g>
      <g fill="#4E2B36">
        <ellipse cx="478" cy="302" rx="8" ry="6.5" />
        <ellipse cx="500" cy="296" rx="8" ry="6.5" />
      </g>
      <path d="M485 302 V272 L507 266 V296" fill="none" stroke="#4E2B36" strokeWidth="3" strokeLinejoin="round" />

      <Leaves x="-10" y="226" />
      <Leaves x="372" y="232" flip />
      <Bokeh dots={[[30, 340, 22, '#B9C8AE', 0.55], [590, 250, 16, '#FFFFFF', 0.5]]} />
    </svg>
  );
}

function FamilyArt() {
  return (
    <svg className="gs-faq-art" viewBox="0 0 600 360" aria-hidden="true" focusable="false">
      <ArtDefs />
      <rect width="600" height="360" fill="url(#gsArtWarm)" />
      <circle cx="300" cy="120" r="200" fill="url(#gsArtSun)" />
      <Bokeh dots={[[70, 70, 20, '#FFF8EC', 0.8], [540, 60, 24, '#FFFFFF', 0.6], [520, 300, 28, '#F6C9B6', 0.55], [90, 300, 22, '#FFFFFF', 0.5], [430, 30, 12, '#FFFFFF', 0.7]]} />

      {/* arch window at dusk */}
      <g filter="url(#gsArtShadow)">
        <path d="M180 330 V156 A120 120 0 0 1 420 156 V330Z" fill="url(#gsArtDusk)" />
      </g>
      <path d="M180 330 V156 A120 120 0 0 1 420 156 V330" fill="none" stroke="#FFFFFF" strokeWidth="6" opacity=".85" />
      <path d="M180 330 V156 A120 120 0 0 1 420 156 V330" fill="none" stroke="#E9BDAF" strokeWidth="2" />
      <circle cx="300" cy="150" r="70" fill="#FFF1D8" opacity=".9" filter="url(#gsArtBlur)" />
      <path d="M352 82 a28 28 0 1 0 24 44 a22 22 0 1 1 -24 -44Z" fill="#C5A16B" filter="url(#gsArtGlow)" />
      <g fill="#C5A16B">
        <circle cx="232" cy="104" r="2.4" /><circle cx="250" cy="76" r="1.8" /><circle cx="392" cy="150" r="2" />
      </g>
      <path d="M184 300 C240 286 300 296 360 286 C390 282 410 288 418 292 V330 H184Z" fill="#CFD8C6" />

      {/* mother: soft side profile with baby bump */}
      <g filter="url(#gsArtShadow)">
        <path d="M262 330 C254 290 252 250 262 214 C268 194 276 184 284 180 C300 178 308 188 306 200 C320 214 334 236 334 262 C334 282 320 292 304 296 C306 308 308 320 308 330Z" fill="url(#gsArtMother)" />
        <circle cx="282" cy="152" r="24" fill="url(#gsArtMother)" />
        <path d="M260 146 C258 126 274 116 290 120 C276 122 268 134 270 150 C270 170 262 182 252 188 C256 176 260 162 260 146Z" fill="#4E2B36" />
      </g>
      <path d="M302 154 C306 156 306 162 302 164" fill="none" stroke="#F3DDB4" strokeWidth="2" strokeLinecap="round" opacity=".8" />
      <path d="M284 232 C296 246 312 250 322 244" fill="none" stroke="#B5788A" strokeWidth="5" strokeLinecap="round" />
      {/* father beside her */}
      <g filter="url(#gsArtShadow)">
        <path d="M336 330 C332 288 334 244 344 214 C350 200 362 194 374 194 C388 194 398 202 402 216 C410 246 410 290 404 330Z" fill="url(#gsArtFather)" />
        <circle cx="372" cy="170" r="22" fill="url(#gsArtFather)" />
      </g>
      <path d="M352 222 C340 232 330 242 322 250" fill="none" stroke="#7F9177" strokeWidth="10" strokeLinecap="round" />
      {/* glowing heart over the bump */}
      <path d="M314 246 c0 -8 11 -9 12 -1 c1 -8 12 -7 12 1 c0 9 -12 15 -12 15 s-12 -6 -12 -15Z" fill="#F6C9B6" filter="url(#gsArtGlow)" />

      {/* lotus and a little book on the left */}
      <svg x="70" y="232" width="100" height="80" overflow="visible">
        <ellipse cx="50" cy="66" rx="52" ry="8" fill="#B9C8AE" opacity=".6" />
        <path d="M50 60 C36 40 40 16 50 4 C60 16 64 40 50 60Z" fill="#F2B7A3" />
        <path d="M50 60 C28 54 12 36 12 20 C32 22 48 40 50 60Z" fill="#F7D0C2" />
        <path d="M50 60 C72 54 88 36 88 20 C68 22 52 40 50 60Z" fill="#F7D0C2" />
        <path d="M50 60 C34 58 18 50 6 40 C24 38 42 46 50 60Z" fill="#FBE1D6" />
        <path d="M50 60 C66 58 82 50 94 40 C76 38 58 46 50 60Z" fill="#FBE1D6" />
      </svg>
      <svg x="450" y="246" width="110" height="70" overflow="visible">
        <path d="M0 18 C22 6 44 10 55 18 C66 10 88 6 110 18 V64 C88 54 66 56 55 64 C44 56 22 54 0 64Z" fill="#FFFDF9" stroke="#C5A16B" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M55 18 V64" stroke="#C5A16B" strokeWidth="2" />
        <g stroke="#E9BDAF" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M12 30 C24 24 36 24 46 30" /><path d="M12 42 C24 36 36 36 46 42" />
          <path d="M64 30 C76 24 88 24 98 30" /><path d="M64 42 C76 36 88 36 98 42" />
        </g>
      </svg>
      <g fill="#633B46">
        <ellipse cx="112" cy="150" rx="8" ry="6.5" />
        <ellipse cx="134" cy="144" rx="8" ry="6.5" />
      </g>
      <path d="M119 150 V118 L141 112 V144" fill="none" stroke="#633B46" strokeWidth="3" strokeLinejoin="round" />
      <Leaves x="-20" y="250" />
      <Leaves x="500" y="200" flip />
    </svg>
  );
}

const ART = { science: ScienceArt, family: FamilyArt };

function RichAnswer({ tr, answer, rich }) {
  const [more, setMore] = useState(false);
  const Art = ART[rich.art];
  return (
    <div className="gs-faq-rich">
      <p>{tr(answer)}</p>
      <article className="gs-faq-article">
      <h4>{tr(rich.heading)}</h4>
      <figure className="gs-faq-figure"><Art /></figure>
      <p>{tr(rich.body)}</p>
      {rich.lead && <p>{tr(rich.lead)}</p>}
      <div className={`gs-faq-extra${more ? ' is-open' : ''}`} aria-hidden={!more}>
        <div>
          <ul>
            {rich.more.map((m) => (
              <li key={m.title}><strong>{tr(m.title)}</strong> {tr(m.text)}</li>
            ))}
          </ul>
          <p className="gs-faq-note">{tr(rich.note)}</p>
        </div>
      </div>
      <button type="button" className="gs-faq-readmore" aria-expanded={more} onClick={() => setMore(!more)}>
        {more ? tr('Show less') : tr('Read more')} <span aria-hidden="true">{more ? '↑' : '↓'}</span>
      </button>
      </article>
    </div>
  );
}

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
                  <div>{f.rich ? <RichAnswer tr={tr} answer={f.a} rich={f.rich} /> : <p>{tr(f.a)}</p>}</div>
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
