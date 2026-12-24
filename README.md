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

This is an advanced demonstration, not a production-ready release. The Mother User dashboard includes calendar and weekly views, a 36-week roadmap, daily activities, database-backed activity/video completion, announcements and weekly release locks. The Admin Panel includes categories, suggestions, weekly video metadata, a daily activity builder and protected local media upload for supported files up to 100 MB. Files are kept outside the public frontend and are served only after role, enrollment and release checks. For production, replace local disk storage with private object storage and signed or streamed delivery. The policy text, consent wording and data retention process need centre and legal review. Verify all centre and healthcare professional details before publication, and have pregnancy-related content reviewed by an appropriately qualified professional. Configure HTTPS, production secrets, database backups and operational monitoring before launch.

No payment, medical diagnosis, or unverified contact details are included.

## Authentication setup

The login, registration and forgot-password pages are available at `/login`, `/register` and `/forgot-password`. The backend uses the same User collection for password and Google accounts. Registration always creates the `user` role; existing password accounts are not automatically linked to a Google identity with the same email. Admin accounts must be created with the documented admin setup script. Google-only admin linking is not implemented.

For Google sign-in, create a Google Identity Services Web client and configure its authorized JavaScript origins (for example `http://127.0.0.1:5174`). Set the same client ID in `backend/.env` as `GOOGLE_CLIENT_ID` and in `frontend/.env` as `VITE_GOOGLE_CLIENT_ID`. Restart both servers. Google sign-in remains unavailable until configured. Never put a client secret in the frontend.

For sign-up codes, password codes and website contact notifications, set `GMAIL_SCRIPT_URL` and `GMAIL_SCRIPT_SECRET` (setup steps in `backend/scripts/gmail-mailer.gs`) or `BREVO_API_KEY` and `MAIL_FROM` (one of these is needed on Render's free plan, which blocks SMTP), or configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `CONTACT_EMAIL` and the exact frontend origin in `CLIENT_URL` in `backend/.env`. The supplied example routes website contact messages to `garbhsanskarcenter@gmail.com`. For Gmail, enable 2-Step Verification and use a Google App Password as `SMTP_PASS`; never use or commit the normal Gmail password. Contact submissions are still saved in MongoDB and remain visible to admins if email delivery is temporarily unavailable. Sign up and Forgot Password each email a 6-digit code (`backend/src/otp.js`) that works once, for 10 minutes and 5 tries. Without email settings, sign up works with no code and Forgot Password is unavailable. Email delivery and real Google sign-in cannot be tested without provider configuration.

Remember Me stores an expiring bearer token in local storage; without it the token is stored for the browser session. Logout and password resets revoke prior tokens. Browser storage tokens are vulnerable to XSS: before production, use an audited HTTP-only cookie/session or refresh-token design, add CSRF protection as applicable, a strict CSP and an independent security review. The privacy and terms pages are placeholders awaiting approved policy text; do not deploy registration for real users until they are supplied.

## Course purchasing foundation (in progress)

The planned nine-month course price is INR 4,999 (499900 paise); an admin can create or edit a course, its price, benefits, weekly lessons and activities in the dashboard. Public course details appear only after an admin publishes them. The planned public course description is a placeholder until then.

The current checkout is a demonstration flow only. It creates a server-side order, displays a dummy QR and lets a signed-in user simulate a successful or failed payment. It never transfers money and never asks for banking details, a UPI PIN or OTP. A successful demo payment creates an admin approval request; course access remains locked until an admin approves it. Real payments still require a provider-specific server-side order and verified webhook flow before launch. Course media should be stored in a private directory configured using `COURSE_MEDIA_DIR` (never `frontend/public`); the enrolled-user API checks ownership, approval and weekly release timing before returning lessons or media.

The current foundation includes course management, demo QR purchase records, admin approval, idempotent enrollment, a 36-week release schedule, 252 activity slots, activity/video completion, multilingual activity metadata, activity categories, announcements, protected local media upload and the personalized Mother User dashboard. It does not include real payment processing, resumable large-file uploads or production-grade adaptive video streaming. Until provider integration and production security review are completed, do not launch real paid sales.
