# Garbh Sanskar — MERN website

An initial implementation of the Garbh Sanskar Centre website and learning-platform foundation. The repository contains separate `frontend` (React/Vite) and `backend` (Express/MongoDB) folders.

## Run locally

Requirements: Node.js 22 or newer and a running MongoDB instance.

1. Copy `backend/.env.example` to `backend/.env`. Set `MONGODB_URI`, a unique random `JWT_SECRET` of at least 32 characters, and `CLIENT_URL`.
2. Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` if needed.
3. Run `npm install` in both `backend` and `frontend`.
4. Run `npm run dev` in `backend`, and `npm run dev` in `frontend`. Open the Vite URL shown in the terminal.
5. To create an administrator, set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` of at least 12 characters in `backend/.env`, then run `npm run create-admin` in `backend`. Remove the password from the environment after use. Public registration always creates a user account.

## Implemented

- Responsive public introduction, nine-month roadmap and contact form; English, Hindi and Marathi translations for the main hero and navigation.
- Account registration and login with hashed passwords and expiring bearer tokens.
- Course requests, admin approval/rejection, in-app notifications and admin contact-message listing.
- MongoDB persistence, server-side role checks, validation and rate limiting.

## Work remaining before launch

This is an initial foundation, not a production-ready release. The dashboard does not yet provide course videos, activities, progress, review moderation, content management, password recovery or complete translations. The policy text, consent wording and data retention process need centre and legal review. Define a secure video delivery provider and the release schedule before adding course content. Verify all centre and healthcare professional details before publication, and have pregnancy-related content reviewed by an appropriately qualified professional. Configure HTTPS, production secrets, database backups and operational monitoring. The current token is stored in session storage and expires after eight hours; a production authentication and revocation strategy still needs to be implemented.

No payment, medical diagnosis, or unverified contact details are included.

## Authentication setup

The login, registration, forgot-password and reset-password pages are available at `/login`, `/register`, `/forgot-password` and `/reset-password`. The backend uses the same User collection for password and Google accounts. Registration always creates the `user` role; existing password accounts are not automatically linked to a Google identity with the same email. Admin accounts must be created with the documented admin setup script. Google-only admin linking is not implemented.

For Google sign-in, create a Google Identity Services Web client and configure its authorized JavaScript origins (for example `http://127.0.0.1:5174`). Set the same client ID in `backend/.env` as `GOOGLE_CLIENT_ID` and in `frontend/.env` as `VITE_GOOGLE_CLIENT_ID`. Restart both servers. Google sign-in remains unavailable until configured. Never put a client secret in the frontend.

For password reset, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` and the exact frontend origin in `CLIENT_URL` in `backend/.env`. The reset link expires after 30 minutes and can be used once. Email delivery and real Google sign-in cannot be tested without provider configuration.

Remember Me stores an expiring bearer token in local storage; without it the token is stored for the browser session. Logout and password resets revoke prior tokens. Browser storage tokens are vulnerable to XSS: before production, use an audited HTTP-only cookie/session or refresh-token design, add CSRF protection as applicable, a strict CSP and an independent security review. The privacy and terms pages are placeholders awaiting approved policy text; do not deploy registration for real users until they are supplied.

## Course purchasing foundation (in progress)

The planned nine-month course price is INR 4,999 (499900 paise); an admin can create or edit a course, its price, benefits, weekly lessons and activities in the dashboard. Public course details appear only after an admin publishes them. The planned public course description is a placeholder until then.

Purchases are not enabled: no payment provider has been selected or configured. The UI deliberately keeps checkout disabled, and there is no public API that marks a payment as successful. Before accepting payments, implement a provider-specific server-side order and verified webhook flow, idempotent purchase activation, payment failure/refund handling, and test the full transaction. Agree whether users gain immediate access to all lessons or follow a release schedule. Course media should be stored in a private directory configured using `COURSE_MEDIA_DIR` (never `frontend/public`); the paid-user API checks purchase ownership before returning lessons or media. Production should use protected object storage and expiring delivery, rather than a local directory.

The current foundation includes course management, lesson metadata, purchase inventory, individual activity completion and "My Courses". It does not yet include payment processing, automatic purchase activation, video completion tracking, full resource management or production-grade large video streaming. Until provider integration and production security review are completed, do not launch paid sales.
