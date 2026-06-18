# After18 — 18+ Uncensored Self-Expression Social Platform

Welcome to the core codebase of **After18**, an illuminated new-age 3D interactive adult-focused social platform.

## Monorepo Project Structure

This project is set up as an npm workspaces monorepo:

- `/backend` — Express app with TypeScript, Prisma, and PostgreSQL.
- `/frontend` — React 18, Vite, and TypeScript.
- `/docker-compose.yml` — Container definitions for local PostgreSQL and Redis services.

---

## Getting Started

### 1. Requirements
Ensure you have the following installed:
- Node.js (v18+)
- Docker and Docker Compose

### 2. Set Up Local Databases
Start local PostgreSQL and Redis services using:
```bash
npm run db:up
```

### 3. Install Dependencies
Run from the root directory to install all workspaces dependencies:
```bash
npm install
```

### 4. Database Setup & Migrations
Prisma schema is set up in `/backend/prisma/schema.prisma` with fully featured models:
- **Users**: Complete authentication details, Stripe identifiers, and verification fields (OCR ID hash + Selfie validation + SMS verification for strict age compliance).
- **Posts, Likes, & Comments**: Core social network interactions.
- **EmojiReactions**: Allows unlimited, customized emoji reactions per post (essential for premium packs sales).
- **Creator Subscriptions**: Facilitates monetized channels ($9.99 - $99/mo).
- **Bounties**: An escrow-backed UGC marketplace where brands can hold and release reward payments safely.
- **DirectMessages & Calls**: High-fidelity messaging with in-DM tipping, and WebRTC signal loggers for voice/video calls.

To run migrations and generate the Prisma Client, run:
```bash
npm run prisma:migrate
npm run prisma:generate
```

### 5. Running the Application
To run both backend and frontend simultaneously in development mode with hot-reloading:
```bash
npm run dev
```

---

## API Documentation

### Auth `/api/auth`
- `POST /signup` — Register a new account.
- `POST /login` — Log in and receive JWT token.
- `POST /verify-age` — Mocks ID OCR, face validation, and creates sha256 records for compliance.
- `POST /verify-sms` — Verify phone using SMS validation code (mocked for MVP).

### Posts `/api/posts`
- `POST /` — Create a new feed post (images, short video, or text).
- `GET /` — Fetch personal/trending feed with real-time comments, likes, and unlimited reactions metrics.
- `POST /:id/like` — Like/Unlike a post.
- `POST /:id/comment` — Comment on a post.
- `POST /:id/react` — React to a post with custom or premium emoji packs.

### Bounties `/api/bounties`
- `POST /` — Brands post UGC bounties and secure reward amounts in escrow (`escrowStatus: "held"`).
- `GET /` — List active, won, and completed bounties.
- `POST /:id/award` — Brand selects a winner, transitioning escrow status to `"released"`.

### Calls `/api/calls`
- `POST /initiate` — Logs signaling of a voice/video WebRTC call.
- `POST /:id/connect` — Receiver answers and connects to call.
- `POST /:id/end` — Terminates call session and logs total duration (seconds).
- `GET /history` — Get personal call history logs.

---

## Tech Stack Summary

- **Frontend**: React 18, Vite, Tailwind CSS, TypeScript, Three.js (for futuristic glowing 3D space themes)
- **Backend**: Node.js, Express, TypeScript, Prisma ORM, JSON Web Tokens
- **Caching & Sessions**: Redis
- **Media Upload**: AWS S3 & Multer
- **Payments**: Stripe Connect (Creator subs, direct DM tipping, escrows)
