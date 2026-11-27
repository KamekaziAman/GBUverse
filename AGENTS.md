# AGENTS.md — GBUverse AI Coding Assistant Guide

This file provides essential context, architecture details, conventions, and guardrails for AI coding assistants working in the **GBUverse** repository.

---

## 1. Project Overview

**GBUverse** is a full-stack, university-exclusive social media and digital campus ecosystem for **Gautam Buddha University** (verified students, faculty, official clubs, and administration). It uses a three-column campus layout with academic hierarchy personalization and campus-wide discovery.

### Core Features
- **Verified University Onboarding & Auth:** Multi-step registration with official university email validation (`@gbu.ac.in` and subdomains such as `@student.gbu.ac.in`, `@faculty.gbu.ac.in`, `@mygbu.in`), OTP email verification, password creation, and academic profile setup, plus a demo persona switcher for testing roles.
- **Social Feed (`posts`):** Feed posts, image carousels, polls with live percentage voting, comments, likes, saves, and hashtags.
- **Academic Personalization (`profiles`):** Department (e.g., SOICT, SOM), course, branch, academic year, roll number, skills, interests, verified badges, and follow system.
- **Communities & Clubs (`communities`, `clubs`):** Student interest circles (Tech, Academic, Career, Gaming, Sports, Lost & Found, Hostel) and official university chapters (e.g., IEEE GBU, GBU Coding Club, Tarang, Drishti).
- **Campus Discovery (`events`, `notices`, `campus`):** Campus events with horizontal scroller and e-ticket passes, official notices/circulars (Registrar, Examination Cell, Library, Hostel), and an interactive map of the 511-acre campus.
- **Academic Library & Marketplace (`library`, `marketplace`):** Hierarchical academic resources (Department → Course → Year/Semester → Subject → Notes/PYQs/Lab Manuals) and a student-to-student campus exchange.
- **Safety, Alerts & Discovery (`notifications`, `moderation`, `search`, `recommendations`):** Real-time notifications, content reporting/user blocking, global omni-search across 7 entity types, and affinity-based recommendations.

---

## 2. Tech Stack

### Frontend (`frontend/`)
- **Framework:** React `^19.2.8` + Vite `^8.3.0` (`@vitejs/plugin-react`)
- **Styling:** Tailwind CSS `^4.3.3` (`@tailwindcss/vite`), `styled-components`, and Plus Jakarta Sans & Inter typography
- **Routing:** React Router DOM `^7.18.4` (`BrowserRouter`, `Routes`, `Route`)
- **HTTP Client:** Axios `^1.20.0` (configured with JWT Bearer token interceptors)
- **Icons:** `lucide-react` `^1.49.0`
- **Linting:** `oxlint` `^1.81.0` (configured in `frontend/.oxlintrc.json`)

### Backend (`backend/`)
- **Framework:** Python + Django 5.2.17 (configured with `gbu_social` project) + Django REST Framework (DRF)
- **Authentication:** Custom `accounts.User` (`AbstractUser` with `USERNAME_FIELD = 'email'`) + PyJWT (`HS256`, 7-day expiry, `token_version` invalidation) via `accounts.authentication.JWTAuthentication` + keyed-HMAC OTP verification (`OTP_SECRET`, 5-min expiry, 5 max attempts, 60s resend cooldown)
- **Email Service:** Centralized Nodemailer service (`backend/email_service/`) using Brevo SMTP (`STARTTLS` port 587) bridged via `accounts.email_service` with daily free-tier quota guard (`DailyEmailQuota`)
- **CORS:** `django-cors-headers`

### Database
- **Default (Local Dev):** SQLite (`backend/db.sqlite3`, zero-config)
- **Production / Optional:** PostgreSQL via `dj-database-url` (`DATABASE_URL` environment variable)

---

## 3. Project Structure

```text
GBUverse/
├── .env.example                 # Root environment variable template
├── .gitignore                   # Ignores .env, db.sqlite3, media/, node_modules/, dist/
├── README.md                    # Project overview and quickstart
├── backend/                     # Django + DRF backend
│   ├── .env.example             # Backend-specific environment template
│   ├── manage.py                # Django CLI entrypoint
│   ├── seed_data.py             # Populates demo users, posts, events, notices, etc.
│   ├── gbu_social/              # Core Django project configuration
│   │   ├── settings.py          # Installed apps, DRF, JWT, CORS, DB, email settings
│   │   ├── urls.py              # Root URL router (/admin/, /api/*)
│   │   └── api_views.py         # GlobalSearchView & AIRecommendationsView
│   ├── accounts/                # Custom User, EmailVerification (OTP), JWT auth, persona switch
│   ├── profiles/                # Academic profiles, onboarding state, follow system
│   ├── posts/                   # Feed posts, carousels, polls, likes, comments, saves
│   ├── communities/             # Student interest circles
│   ├── clubs/                   # Official university clubs & recruitment
│   ├── events/                  # Campus events & e-ticket passes
│   ├── notices/                 # Official circulars & exam/hostel notices
│   ├── library/                 # AcademicResource hierarchy (Notes, PYQs, Lab Manuals)
│   ├── marketplace/             # Campus peer-to-peer listings
│   ├── campus/                  # Interactive campus map locations
│   ├── notifications/           # User notifications & mark-all-read
│   └── moderation/              # Content reports & user blocking
└── frontend/                    # React + Vite frontend
    ├── .oxlintrc.json           # oxlint rules (react, oxc plugins)
    ├── index.html               # HTML entry
    ├── package.json             # Dependencies & scripts (dev, build, lint, preview)
    ├── vite.config.js           # Vite + Tailwind plugin + `@` alias -> ./src
    ├── public/                  # Static assets & images/
    └── src/
        ├── App.jsx              # Route definitions (public onboarding + ProtectedRoute)
        ├── main.jsx             # React root mount
        ├── index.css / App.css  # Global styles
        ├── context/
        │   └── AuthContext.jsx  # Auth state, login/register/logout, demo persona switcher
        ├── services/
        │   └── api.js           # Axios instance with baseURL & JWT Bearer interceptors
        ├── components/          # Feature-grouped UI components
        │   ├── auth/            # AuthModal, ProtectedRoute
        │   ├── communities/     # CommunityCard
        │   ├── feed/            # CreatePostBox, CreatePostModal, PostCard, UpcomingEventsBar
        │   ├── layout/          # Header, LeftSidebar, RightSidebar, MobileNav
        │   ├── library/         # ModernBookCover, ModernBookCoverPreview
        │   └── marketplace/     # Card
        └── pages/               # Route-level page components (HomePage, OnboardingPage, etc.)
```

---

## 4. Setup Commands

### Environment Variables
Copy `.env.example` to `.env` in the repository root (or `backend/.env`) if custom keys or PostgreSQL are needed. `backend/gbu_social/settings.py` automatically loads `backend/.env` and then root `.env`.
- Backend keys: `DJANGO_SECRET_KEY` (or `SECRET_KEY`), `DEBUG`, `ALLOWED_HOSTS`, `JWT_SECRET_KEY`, `OTP_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `BREVO_DAILY_EMAIL_LIMIT`, `DATABASE_URL` (optional; defaults to SQLite).
- Frontend keys: `VITE_API_URL` (defaults to `http://127.0.0.1:8000/api`), `VITE_APP_NAME`.

### Backend (Django) & Email Service (Nodemailer)
```bash
cd backend/email_service
npm install
cd ..
python manage.py migrate
python seed_data.py          # Populates demo personas & campus data
python manage.py runserver 127.0.0.1:8000
```
*(Use `python3` on Linux/macOS if `python` is not mapped to Python 3.)*

### Frontend (Vite + React)
```bash
cd frontend
npm install
npm run dev
```
The frontend dev server runs on `http://localhost:5173` (`vite.config.js` sets `port: 5173`, `host: true`).

### Production Frontend Build
```bash
cd frontend
npm run build
npm run preview
```

---

## 5. Coding Standards

### Python / Django (`backend/`)
- **Modular Apps:** Keep each domain in its own Django app (`models.py`, `serializers.py`, `views.py`, `urls.py`, `admin.py`, `tests.py`).
- **Naming:** `PascalCase` for models, serializers, and class-based views (`GlobalSearchView`, `EmailVerification`); `snake_case` for functions, fields, variables, and URL route names (`auth-step1-email`).
- **Migrations:** Always generate and commit Django migrations (`python manage.py makemigrations`) when modifying `models.py`.
- **Validation:** Use `django.core.exceptions.ValidationError` or DRF serializer validation for domain rules (e.g., `validate_gbu_university_email`).

### JavaScript / React (`frontend/`)
- **Components & Pages:** `PascalCase` filenames and exports (`HomePage.jsx`, `PostCard.jsx`, `AuthContext.jsx`).
- **Services & Hooks:** `camelCase` for utility modules, functions, and hooks (`api.js`, `useAuth`, `switchPersona`).
- **Path Alias:** `@` resolves to `frontend/src` (configured in `frontend/vite.config.js`).
- **Linting:** Follow `frontend/.oxlintrc.json`:
  - `react/rules-of-hooks`: `"error"`
  - `react/only-export-components`: `"warn"` (`allowConstantExport: true`)
- **Styling:** Prefer Tailwind CSS utility classes over custom CSS unless complex animations/layout rules require it.

---

## 6. Architecture

### API Routes (`backend/gbu_social/urls.py`)
All API endpoints are prefixed with `/api/` (plus `/admin/` for Django Admin):
- `/api/auth/` → `accounts.urls` (`step1-email/`, `step2-verify-otp/`, `step2-resend-otp/`, `step3-create-password/`, `academic-metadata/`, `step4-profile-setup/`, `forgot-password/`, `forgot-password/resend-otp/`, `forgot-password/verify-otp/`, `reset-password/`, `login/`, `me/`, `demo-users/`, `switch-persona/`)
- `/api/profiles/` → `profiles.urls`
- `/api/posts/` → `posts.urls`
- `/api/communities/` → `communities.urls`
- `/api/clubs/` → `clubs.urls`
- `/api/events/` → `events.urls`
- `/api/notices/` → `notices.urls`
- `/api/library/` → `library.urls`
- `/api/marketplace/` → `marketplace.urls`
- `/api/campus/` → `campus.urls`
- `/api/notifications/` → `notifications.urls`
- `/api/moderation/` → `moderation.urls`
- `/api/search/` → `GlobalSearchView` (accepts `?q=`, minimum 2 characters)
- `/api/recommendations/` → `AIRecommendationsView`

DRF defaults (`settings.py`): `PageNumberPagination` with `PAGE_SIZE = 20`.

### Authentication & Data Flow
1. **Custom User & Email Domain Gate:** `accounts.User` sets `USERNAME_FIELD = 'email'` with roles `student`, `faculty`, `club_admin`, `moderator`, `admin`. Emails must match `@gbu.ac.in` or `*.gbu.ac.in` (`validate_gbu_university_email`). Note that `ALLOWED_UNIVERSITY_DOMAINS` in `settings.py` also lists `mygbu.in`, though `validate_gbu_university_email` currently enforces `@gbu.ac.in` / `.gbu.ac.in`.
2. **JWT Generation & Verification:** `accounts.authentication.generate_jwt_token(user)` signs an `HS256` token (`user_id`, `email`, `username`, `role`, 7-day `exp`) using `settings.JWT_SECRET_KEY`. `JWTAuthentication` reads `Authorization: Bearer <token>` on incoming requests.
3. **Frontend Auth Flow:**
   - `frontend/src/services/api.js` injects `Bearer <token>` from `localStorage` (`gbu_token` or `gbu_social_token`) on every Axios request.
   - If `/auth/me/` returns `401` or `403`, the response interceptor clears stored tokens and user state.
   - `AuthContext.jsx` hydrates `user`, `profile`, and `demoUsers` on mount and exposes `login`, `register`, `logout`, `switchPersona`, `updateProfile`, and `refreshUser`.
   - `App.jsx` wraps authenticated pages (`/`, `/communities`, `/clubs`, `/events`, `/notices`, `/library`, `/marketplace`, `/campus-map`, `/messages`, `/profile`, `/profile/:username`) in `<ProtectedRoute>`, while `/login`, `/register`, `/signup`, and `/onboarding` render `OnboardingPage`.

---

## 7. AI Instructions & Guardrails

- **Respect Domain Boundaries:** Do not bypass university email validation (`validate_gbu_university_email`), JWT authentication, or `ProtectedRoute` guards.
- **Do Not Commit Secrets or Local Artifacts:** Never commit `.env`, `db.sqlite3`, `media/`, or `node_modules/`. Keep `.env.example` free of real credentials.
- **Preserve Existing Modularity:** Add new endpoints inside the appropriate domain app (`posts`, `library`, etc.) rather than bloating `gbu_social/api_views.py`, unless the feature is genuinely cross-cutting like search or recommendations.
- **Verify API Contracts Across Stack:** When changing a serializer field or URL path in `backend/`, update the corresponding Axios call and state handling in `frontend/src/` (e.g., `AuthContext.jsx` calls `/auth/me/`, `/auth/login/`, `/auth/switch-persona/`, `/profiles/me/`).
- **Avoid Breaking Seed Data:** If you change required model fields, update `backend/seed_data.py` and create a migration so local onboarding/demo persona switching continues to work.
- **Minimal, Targeted Edits:** Do not refactor unrelated apps or UI pages when fixing a scoped issue.

---

## 8. Testing & Validation

### Backend Validation
Currently, each Django app has a placeholder `tests.py` (2 lines). When adding backend features or fixes, add unit/API tests in the relevant `<app>/tests.py` and run:
```bash
cd backend
python manage.py check
python manage.py test
```
To test a specific app:
```bash
python manage.py test accounts
```

### Frontend Validation
Run the linter and production build check after making frontend changes:
```bash
cd frontend
npm run lint
npm run build
```
Both `npm run lint` (`oxlint`) and `npm run build` (`vite build`) should exit with code `0` before considering frontend changes complete.

