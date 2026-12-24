import React, { useRef, useState } from 'react';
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
  {
    topic: 'course',
    q: 'How long is the course?',
    a: 'The planned course covers nine months and 36 weeks, with one planned video per week and daily activity slots.',
    rich: {
      heading: 'What the nine months look like',
      art: 'journey',
      body: 'The course walks with your pregnancy week by week. Each week brings one learning video, and each day has a few small activities such as music, reading, prayer, gentle yoga and talking to your baby.',
      more: [
        { title: 'Weekly video', text: 'A new learning video for every week of pregnancy.' },
        { title: 'Daily activities', text: 'Short activities for mind, body and heart that take only a few minutes.' },
        { title: 'At your own pace', text: 'Do the activities at a time that suits your day, from your phone or computer.' },
      ],
    },
  },
  {
    topic: 'enrol',
    q: 'How can I enroll?',
    a: 'Create an account, choose the course, complete the details, and pay securely through the UPI QR. Course access starts after centre approval.',
    rich: {
      heading: 'Four simple steps',
      art: 'enrol',
      body: 'Joining takes only a few minutes from your phone. After you pay, our care team checks the payment and opens your course.',
      more: [
        { title: '1. Create your account', text: 'Sign up with your email or with Google.' },
        { title: '2. Choose the course', text: 'Open the course and fill in a few details.' },
        { title: '3. Pay by UPI QR', text: 'Scan the QR with any UPI app and enter the transaction ID.' },
        { title: '4. Get access', text: 'The care team verifies the payment and approves your course access.' },
      ],
      note: 'Need help at any step? Use the contact form and our team will guide you.',
    },
  },
  {
    topic: 'enrol',
    q: 'How much does the course cost?',
    a: 'The current course price is shown securely at checkout. Contact the care team if you need help before paying.',
    rich: {
      heading: 'What your fee includes',
      art: 'fees',
      body: 'You see the exact price on the checkout page before you pay. Payment is made by UPI QR, and the course opens once the care team has verified it.',
      more: [
        { title: 'The full nine-month journey', text: 'Weekly learning videos and daily activities for every week of pregnancy.' },
        { title: 'Your own dashboard', text: 'See your week, today’s activities and your progress in one place.' },
        { title: 'Care team support', text: 'Reach the team through the contact form whenever you have a question.' },
      ],
    },
  },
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

function JourneyArt() {
  const stops = [[70, 282], [128, 250], [186, 262], [244, 226], [300, 196], [352, 210], [404, 170], [456, 140], [512, 104]];
  return (
    <svg className="gs-faq-art" viewBox="0 0 600 360" aria-hidden="true" focusable="false">
      <ArtDefs />
      <rect width="600" height="360" fill="url(#gsArtWarm)" />
      <circle cx="520" cy="70" r="180" fill="url(#gsArtSun)" />
      <Bokeh dots={[[60, 60, 18, '#FFF8EC', 0.8], [300, 40, 14, '#FFFFFF', 0.7], [200, 110, 22, '#FFFFFF', 0.45], [560, 300, 26, '#F6C9B6', 0.55]]} />
      <path d="M0 250 C120 210 220 260 340 226 S520 170 600 190 V360 H0Z" fill="#DCE3D2" />
      <path d="M0 300 C140 270 260 316 400 286 S560 260 600 272 V360 H0Z" fill="#B9C8AE" />
      <path d="M0 336 C160 318 300 350 460 326 S580 316 600 320 V360 H0Z" fill="#94A68B" />
      {/* the path through nine months */}
      <path d="M40 300 C100 270 120 246 186 262 S260 220 300 196 S380 216 404 170 S480 120 540 92" fill="none" stroke="#FFF6EA" strokeWidth="16" strokeLinecap="round" opacity=".9" />
      <path d="M40 300 C100 270 120 246 186 262 S260 220 300 196 S380 216 404 170 S480 120 540 92" fill="none" stroke="#E9BDAF" strokeWidth="2" strokeDasharray="3 9" strokeLinecap="round" />
      {stops.map(([x, y], i) => (
        <g key={x} filter="url(#gsArtShadow)">
          <circle cx={x} cy={y} r={i === 8 ? 22 : 16} fill={i === 8 ? 'url(#gsArtOrbPlum)' : 'url(#gsArtOrbGold)'} />
          <text x={x} y={y + 5} textAnchor="middle" fontSize={i === 8 ? 16 : 13} fontWeight="700" fill={i === 8 ? '#FFF6EA' : '#633B46'} className="gs-faq-art-num">{i + 1}</text>
        </g>
      ))}
      <path d="M540 50 a16 16 0 1 0 14 24 a12 12 0 1 1 -14 -24Z" fill="#C5A16B" filter="url(#gsArtGlow)" />
      <Leaves x="-14" y="200" />
      <Leaves x="470" y="230" flip />
    </svg>
  );
}

function EnrolArt() {
  const qr = [];
  for (let r = 0; r < 7; r += 1) for (let c = 0; c < 7; c += 1) if ((r * 3 + c * 5 + r * c) % 3 !== 0) qr.push([c, r]);
  return (
    <svg className="gs-faq-art" viewBox="0 0 600 360" aria-hidden="true" focusable="false">
      <ArtDefs />
      <rect width="600" height="360" fill="url(#gsArtWarm)" />
      <circle cx="300" cy="170" r="190" fill="url(#gsArtSun)" />
      <Bokeh dots={[[70, 70, 20, '#FFF8EC', 0.8], [540, 60, 22, '#FFFFFF', 0.6], [520, 310, 26, '#F6C9B6', 0.55], [90, 310, 22, '#FFFFFF', 0.5]]} />
      <path d="M0 300 C140 270 260 316 400 286 S560 260 600 272 V360 H0Z" fill="#CFD8C6" />
      {/* dotted arc linking the four steps */}
      <path d="M120 250 C140 120 220 70 300 64 C380 70 460 120 480 250" fill="none" stroke="#C5A16B" strokeWidth="2.5" strokeDasharray="3 9" strokeLinecap="round" />
      {/* phone */}
      <g filter="url(#gsArtShadow)">
        <rect x="236" y="86" width="128" height="232" rx="24" fill="url(#gsArtMother)" />
        <rect x="246" y="100" width="108" height="204" rx="16" fill="#FFFBF6" />
      </g>
      <rect x="282" y="92" width="36" height="5" rx="2.5" fill="#B5788A" />
      <rect x="258" y="114" width="84" height="84" rx="10" fill="#FFFFFF" stroke="#E9BDAF" strokeWidth="2" />
      <g fill="#633B46">
        {qr.map(([c, r]) => <rect key={`${c}-${r}`} x={266 + c * 10} y={122 + r * 10} width="8" height="8" rx="1.5" />)}
      </g>
      <rect x="258" y="212" width="84" height="12" rx="6" fill="#F3E3D3" />
      <rect x="258" y="232" width="60" height="12" rx="6" fill="#F3E3D3" />
      <rect x="258" y="260" width="84" height="28" rx="14" fill="#C5A16B" />
      <path d="M290 274 l6 6 l12 -12" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* four step bubbles */}
      {[[120, 250, 'url(#gsArtOrbSage)'], [170, 120, 'url(#gsArtOrbGold)'], [430, 120, 'url(#gsArtOrbGold)'], [480, 250, 'url(#gsArtOrbPlum)']].map(([x, y, f], i) => (
        <g key={x} filter="url(#gsArtShadow)">
          <circle cx={x} cy={y} r="30" fill={f} />
          <text x={x} y={y + 7} textAnchor="middle" fontSize="20" fontWeight="700" fill={i === 3 ? '#FFF6EA' : '#4E2B36'} className="gs-faq-art-num">{i + 1}</text>
        </g>
      ))}
      <circle cx="502" cy="228" r="12" fill="#A2B09A" stroke="#FFFFFF" strokeWidth="3" />
      <path d="M496 228 l4 4 l8 -8" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <Leaves x="-10" y="226" />
      <Leaves x="470" y="236" flip />
    </svg>
  );
}

function FeesArt() {
  return (
    <svg className="gs-faq-art" viewBox="0 0 600 360" aria-hidden="true" focusable="false">
      <ArtDefs />
      <rect width="600" height="360" fill="url(#gsArtWarm)" />
      <circle cx="300" cy="170" r="200" fill="url(#gsArtSun)" />
      <Bokeh dots={[[60, 60, 18, '#FFF8EC', 0.8], [540, 50, 22, '#FFFFFF', 0.6], [520, 310, 26, '#F6C9B6', 0.55], [90, 320, 22, '#FFFFFF', 0.5]]} />
      <path d="M0 300 C140 270 260 316 400 286 S560 260 600 272 V360 H0Z" fill="#CFD8C6" />
      {/* glowing lotus at the centre */}
      <ellipse cx="300" cy="200" rx="120" ry="90" fill="#FFE7D2" opacity=".7" filter="url(#gsArtBlur)" />
      <svg x="220" y="120" width="160" height="140" viewBox="0 0 100 80" overflow="visible">
        <ellipse cx="50" cy="70" rx="46" ry="7" fill="#A2B09A" opacity=".7" />
        <path d="M50 64 C36 44 40 18 50 4 C60 18 64 44 50 64Z" fill="#E9A08B" />
        <path d="M50 64 C28 58 12 38 12 20 C32 22 48 42 50 64Z" fill="#F2B7A3" />
        <path d="M50 64 C72 58 88 38 88 20 C68 22 52 42 50 64Z" fill="#F2B7A3" />
        <path d="M50 64 C32 62 14 54 2 42 C22 40 42 50 50 64Z" fill="#F7D0C2" />
        <path d="M50 64 C68 62 86 54 98 42 C78 40 58 50 50 64Z" fill="#F7D0C2" />
        <circle cx="50" cy="40" r="4" fill="#FFF3D6" />
      </svg>
      <g fill="none" strokeLinecap="round" filter="url(#gsArtGlow)">
        <path d="M250 160 C210 130 180 110 150 104" stroke="url(#gsArtRibbon)" strokeWidth="3" />
        <path d="M350 160 C390 130 420 110 450 104" stroke="url(#gsArtRibbon)" strokeWidth="3" />
        <path d="M300 250 C300 270 300 280 300 290" stroke="url(#gsArtRibbon)" strokeWidth="3" />
      </g>
      {/* video */}
      <g filter="url(#gsArtShadow)">
        <rect x="70" y="62" width="110" height="78" rx="16" fill="#FFFDF9" />
        <circle cx="125" cy="101" r="22" fill="url(#gsArtOrbPlum)" />
      </g>
      <path d="M119 90 L135 101 L119 112Z" fill="#FFF6EA" />
      {/* calendar */}
      <g filter="url(#gsArtShadow)">
        <rect x="420" y="56" width="104" height="88" rx="16" fill="#FFFDF9" />
        <rect x="420" y="56" width="104" height="24" rx="12" fill="#E9BDAF" />
      </g>
      <g fill="#A2B09A">
        <circle cx="442" cy="98" r="6" /><circle cx="462" cy="98" r="6" /><circle cx="482" cy="98" r="6" /><circle cx="502" cy="98" r="6" />
        <circle cx="442" cy="122" r="6" /><circle cx="462" cy="122" r="6" /><circle cx="482" cy="122" r="6" />
      </g>
      <circle cx="502" cy="122" r="7" fill="#633B46" />
      {/* care team chat */}
      <g filter="url(#gsArtShadow)">
        <path d="M262 274 h76 a16 16 0 0 1 16 16 v20 a16 16 0 0 1 -16 16 h-44 l-14 12 v-12 h-18 a16 16 0 0 1 -16 -16 v-20 a16 16 0 0 1 16 -16Z" fill="#FFFDF9" />
      </g>
      <path d="M288 296 c0 -7 10 -8 11 -1 c1 -7 11 -6 11 1 c0 8 -11 13 -11 13 s-11 -5 -11 -13Z" fill="#E9A08B" />
      <Leaves x="-14" y="230" />
      <Leaves x="474" y="226" flip />
    </svg>
  );
}

const ART = { science: ScienceArt, family: FamilyArt, journey: JourneyArt, enrol: EnrolArt, fees: FeesArt };

// After an answer opens or closes, the page can jump (the old answer shrinks above it).
// Bring the question back under the fixed header if it went out of view.
function keepInView(el) {
  if (!el) return;
  window.setTimeout(() => {
    const top = el.getBoundingClientRect().top;
    if (top < 90 || top > window.innerHeight - 120) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 480);
}

function RichAnswer({ tr, answer, rich }) {
  const [more, setMore] = useState(false);
  const boxRef = useRef(null);
  const Art = ART[rich.art];
  return (
    <div className="gs-faq-rich" ref={boxRef}>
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
          {rich.note && <p className="gs-faq-note">{tr(rich.note)}</p>}
        </div>
      </div>
      <button type="button" className="gs-faq-readmore" aria-expanded={more} onClick={() => { if (more) keepInView(boxRef.current?.closest('.gs-faq-item')); setMore(!more); }}>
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
                    onClick={(e) => {
                      setOpen(isOpen ? null : f.q);
                      if (!isOpen) keepInView(e.currentTarget.closest('.gs-faq-item'));
                    }}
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
