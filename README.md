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
