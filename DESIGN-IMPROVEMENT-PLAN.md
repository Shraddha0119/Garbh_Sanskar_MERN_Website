# Garbh Sanskar design improvement plan

## Existing structure

The React frontend uses `main.jsx` for public routes and authentication, with separate member, commerce, and admin components. The Express backend owns authentication, content, purchases, and approval. Existing CSS spans `style.css`, `home.css`, `auth.css`, `hero-cleanup.css`, and component stylesheets. Preserve these workflows during visual changes.

## Design direction

Use warm ivory, deep plum, sage, dusty peach, antique gold, espresso, and white as shared tokens. Keep the existing Garbh Sanskar imagery and logo until approved brand assets are available. Align type scale, spacing, focus states, cards, forms, and motion across public, auth, member, and admin views. Respect reduced-motion settings.

## Priority order

1. Correct misleading payment and testimonial content. Submitted QR references must remain pending until verified by the centre.
2. Consolidate colour and spacing rules, then refine the home, course, login, registration, member, and admin views.
3. Replace unfinished content with meaningful empty states. Add real testimonials and expert credentials only with consent and verification.
4. Review desktop, tablet, and mobile layouts, keyboard access, navigation, forms, video playback, and API workflows.

## Release checks

Build the frontend and check backend syntax. Test real account login and registration, Google sign-in when configured, QR payment review, member access, weekly videos, daily activities, and admin publishing against a connected database. Do not declare payment confirmed from a user-entered reference alone.
