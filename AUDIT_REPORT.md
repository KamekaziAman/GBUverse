# GBUverse — End-to-End Technical, QA & Security Audit Report

**Audit Date:** November 26, 2026  
**Repository:** `GBUverse` (`c:\Users\kamekazi\Desktop\minor-project\GBUverse`)  
**Auditor Role:** Senior Full-Stack Developer, QA Engineer & Security Auditor  
**Scope:** Full codebase inspection (`backend/` + `frontend/`), Django system/deploy/migration checks, isolated API test execution (66 test cases against an isolated in-memory SQLite test DB), live HTTP/CORS checks, and frontend lint/build verification.

---

## 1. Executive Summary & Overall Project Completion

### Overall Project Completion: **~52% (MVP Prototype / Demo Stage)**

| Layer / Area | Estimated Completion | Justification |
| :--- | :---: | :--- |
| **Core Backend Domain Models & Migrations** | **80%** | 12 Django apps (`accounts`, `profiles`, `posts`, `communities`, `clubs`, `events`, `notices`, `library`, `marketplace`, `campus`, `notifications`, `moderation`) have clean models, migrations, and seed data (`seed_data.py`). |
| **Backend API Security, Permissions & Validation** | **25%** | Critical auth bypasses (`step4-profile-setup`, `switch-persona`), OTP leaked in API responses, unauthenticated `AllowAny` fallbacks to `User.objects.first()` on write/delete endpoints, unvalidated inputs causing 500s (`?tag=`, `?max_price=`), and missing endpoints (`/auth/register/`, messaging, club applications, CRUD completion). |
| **Frontend UI Shell & Routing** | **70%** | 11 pages and 3-column layout are built with React 19, Tailwind CSS v4, and React Router v7; production Vite build succeeds (`dist/`). |
| **Frontend–Backend Integration & Real Functionality** | **40%** | Several modules rely on hardcoded/mock data or silent `catch` fallbacks that mask API failures (`MessagesPage`, `LibraryPage` resource rendering, `ClubsPage` applications, `NoticesPage` PDF download, `CampusMapPage` simulated canvas/alert, `PostCard` repost/report/first-liker, `LeftSidebar` hardcoded follower counts). |
| **Automated Test Coverage & DevOps Readiness** | **10%** | All 12 `tests.py` files are empty (`0` unit tests); 149 `oxlint` warnings; insecure `settings.py` defaults; zero production deployment config. |

> **Verdict:** GBUverse is currently a **visually polished clickable prototype / academic demo**, **not production-ready**. Exposing it on a public network in its current state would allow immediate full administrative account takeover and arbitrary data tampering without authentication.

---

## 2. Feature & Module Status Matrix

### A. Fully Functional (End-to-End Verified via API + Code Inspection)
*Note: Even "functional" modules below have security/permission gaps documented in Section 4 unless noted.*
1. **Academic Metadata Endpoint (`GET /api/auth/academic-metadata/`)** — Returns structured GBU schools, departments, courses, specializations, and batches (`backend/accounts/academic_metadata.py`).
2. **Core Social Feed Read/Like/Save/Comment/Poll (`GET/POST /api/posts/`, `/like/`, `/save/`, `/comments/`, `/vote/`)** — Works against SQLite for standard feed listing, liking, saving, commenting, and poll voting (excluding `?tag=` filter and auth/validation issues).
3. **Communities List, Filter, Create & Join (`GET/POST /api/communities/`, `/suggested/`, `/<id>/join/`)** — Backend persistence and `CommunityCard` UI integration work (with minor frontend state edge cases).
4. **Campus Events Listing (`GET /api/events/`, `/<id>/`)** — Seeded events display and category filtering work.
5. **University Notices Read & Filter (`GET /api/notices/`, `/<id>/`)** — Listing, category filtering, search, and detail modal display work.
6. **Global Omni-Search (`GET /api/search/?q=...`)** — Queries across 7 models (`Profile`, `Post`, `Community`, `Club`, `Event`, `Notice`, `AcademicResource`) and returns structured grouped results.
7. **Notifications Read & Mark-All-Read (`GET/PATCH /api/notifications/`)** — Returns unread counts and marks notifications read in DB.

### B. Partially Implemented
1. **Onboarding & Authentication (`accounts`, `OnboardingPage.jsx`, `AuthContext.jsx`):**
   - Multi-step registration (`step1-email` → `step2-verify-otp` → `step3-create-password` → `step4-profile-setup`) works for happy paths, but leaks the OTP in JSON, allows unauthenticated takeover in Step 4, fails roll-number login, and leaves seeded users with `is_onboarded=False`.
   - `AuthModal.jsx` and `AuthContext.jsx` `register()` target `/api/auth/register/` which does not exist (`404`).
   - Quick Demo login for Jane Cooper in `OnboardingPage.jsx` uses `'admin123'` while `seed_data.py` sets `'password123'` (`401`).
2. **User Profiles (`profiles`, `ProfilePage.jsx`, `LeftSidebar.jsx`):**
   - Viewing own/other profiles, follow toggle, and updating display name/bio/avatar/cover work at the API level, **but** `LeftSidebar.jsx` hardcodes `298.4K` Followers and `2.07M` Following for every user, `ProfilePage.jsx` falls back to `298400` / `'120'` when counts are `0`, `Edit Profile` omits skills/interests/academic fields, and `Follow` toggle does not update the follower's `following_count`.
3. **Academic Library (`library`, `LibraryPage.jsx`):**
   - Backend API (`GET/POST /api/library/`, `/bookmark/`, `/download/`) works, **but** `LibraryPage.jsx` fetches `resources` into state and **never renders them**—it only renders `ModernBookCoverPreview` with 6 hardcoded static books (`Cuicui`, `Modul`, etc.). Uploaded resources, `Saved Notes` filtering, and `toggleBookmark()` are completely invisible/unused in the UI.
4. **Marketplace (`marketplace`, `MarketplacePage.jsx`):**
   - Listing, filtering (except invalid `max_price`), and creating items work, **but** `Contact Seller` modal is purely local state (no backend message sent), sellers cannot mark items as sold or delete listings from the UI, and `PATCH /api/marketplace/<pk>/` has zero authentication/ownership enforcement.
5. **Events Registration (`events`, `EventsPage.jsx`, `HomePage.jsx`):**
   - Backend `POST /api/events/<pk>/register/` toggles registration on/off, **but** `EventsPage.jsx` and `HomePage.jsx` treat every click—even on an already-registered event (`Registered • View Pass`)—as a new registration confirmation, actually cancelling the user's registration while displaying `"Event Pass Confirmed!"` with fallback code `GBU-PASS-2026`.
6. **Clubs (`clubs`, `ClubsPage.jsx`):**
   - Read-only listing and detail modal work, **but** club recruitment applications (`Apply Now`) only trigger a 2-second fake success alert with no backend model or endpoint.
7. **Campus Map (`campus`, `CampusMapPage.jsx`):**
   - Backend `CampusLocation` list/detail API works, **but** the frontend uses a simulated CSS gradient box with a decorative SVG curve instead of `leaflet`/`react-leaflet` (installed in `package.json` but unused) or the 41 campus images in `public/images/campus/`. `Get Route` only shows `window.alert()`.
8. **Moderation (`moderation`, `PostCard.jsx`):**
   - Backend endpoints `/api/moderation/report/` and `/api/moderation/block/<username>/` exist and persist records, **but** `PostCard.jsx` `Report Post` only shows a local toast without calling `/api/moderation/report/`, there is no UI for blocking users or reviewing reports, and blocked users' content is never filtered out of feeds/profiles/comments.
9. **AI Recommendations (`AIRecommendationsView`):**
   - Returns static hardcoded queries (`CSE`, `3rd Year`, `Computer`) regardless of the user's actual department/year/interests, and returns a hardcoded `confidence_score: 0.94`. No frontend component consumes `/api/recommendations/`.

### C. Missing Features
1. **Campus Direct & Group Messaging (`MessagesPage.jsx`):** Zero backend app (`models`, `views`, `urls`, WebSockets/polling). `MessagesPage.jsx` is 100% hardcoded static mock conversations with a `setTimeout` auto-reply (`"Sounds good! See you there. 🚀"`).
2. **Real-Time / Event-Driven Notifications:** `Notification` records are only seeded in `seed_data.py`; liking, commenting, following, or posting notices never creates `Notification` rows.
3. **Password Reset / Forgot Password & Change Password:** No endpoints or UI exist for resetting forgotten passwords or changing passwords.
4. **Role-Gated Admin/Club/Notice Creation:** No API endpoints or UI to create/edit/delete official `Notice` circulars, `Event` listings, `Club` announcements/projects, or `CampusLocation` entries.
5. **Media / File Upload Storage:** Images (`CreatePostBox`, `ProfilePage`, `OnboardingPage`) are base64 data URLs stored directly in `TextField`/`JSONField` in SQLite; Library resources have no actual file upload (`file_url` defaults to W3C `dummy.pdf`).
6. **Moderator Dashboard & Blocked-User Enforcement:** No moderation queue UI/API (`GET/PATCH /api/moderation/reports/`) and `UserBlock` is not enforced in `PostListCreateView`, `ProfileDetailView`, or `GlobalSearchView`.
7. **Automated Test Suite:** Zero unit or integration tests exist across all 12 Django apps and frontend components.

---

## 3. Broken Features & Functional Bugs

### P0 — Critical Bugs
1. **Unauthenticated Account Takeover via `Step4ProfileSetupView`**
   - **Affected File:** `backend/accounts/views.py` (Lines 246–350)
   - **Root Cause:** `permission_classes = [permissions.AllowAny]` combined with trusting unauthenticated `roll_number` / `email` from `request.data` (or falling back to `User.objects.last()`), overwriting the target user's profile and issuing a fresh JWT via `generate_jwt_token(user)`. Verified via API test: unauthenticated `POST /api/auth/step4-profile-setup/` with `email: "235ucd010@gbu.ac.in"` returned `200 OK` with a valid JWT for `role=admin`.
   - **Recommended Solution:** Require `IsAuthenticated` on `Step4ProfileSetupView` and bind updates strictly to `request.user` (never accept `email`/`roll_number`/`User.objects.last()` to select a user).
   - **Estimated Effort:** 1–2 hours.

2. **Unauthenticated Admin Impersonation via `SwitchPersonaView`**
   - **Affected File:** `backend/accounts/views.py` (Lines 399–413)
   - **Root Cause:** `SwitchPersonaView` has `permission_classes = [permissions.AllowAny]` and no `DEBUG` or admin guard. Verified via API test: unauthenticated `POST /api/auth/switch-persona/` with `{"user_id": 1}` returned `200 OK` and a valid JWT for `admin`.
   - **Recommended Solution:** Remove from production or restrict strictly behind `settings.DEBUG` + explicit feature flag (`ENABLE_DEMO_PERSONA_SWITCHER=False` by default) and/or require `IsAdminUser`.
   - **Estimated Effort:** 1 hour.

3. **500 Internal Server Error on Post Hashtag Filtering (`GET /api/posts/?tag=GBU`)**
   - **Affected File:** `backend/posts/views.py` (Lines 15–19)
   - **Root Cause:** `queryset.filter(tags__contains=[tag])` uses `JSONField` `__contains`, which raises `django.db.utils.NotSupportedError: contains lookup is not supported on this database backend.` on SQLite. Verified via API test (`500`).
   - **Recommended Solution:** Normalize hashtags into a relational `Tag` / `PostTag` M2M model (works identically on SQLite and PostgreSQL and supports indexed queries), or filter safely in Python when using SQLite.
   - **Estimated Effort:** 2–3 hours.

4. **500 Internal Server Error on Invalid Marketplace `max_price` (`GET /api/marketplace/?max_price=abc`)**
   - **Affected File:** `backend/marketplace/views.py` (Lines 24–25)
   - **Root Cause:** Unhandled `float(max_price)` raises `ValueError: could not convert string to float: 'abc'`. Verified via API test (`500`).
   - **Recommended Solution:** Validate `max_price` using `Decimal` / `try-except (ValueError, InvalidOperation)` and return `400 Bad Request` on invalid input.
   - **Estimated Effort:** 30 minutes.

### P1 — High Priority Bugs
5. **Library Page Never Displays Backend Resources, Search/Filter Results, or Uploaded Items**
   - **Affected Files:** `frontend/src/pages/LibraryPage.jsx` (Lines 13, 47–50, 124–131, 266–270), `frontend/src/components/library/ModernBookCoverPreview.jsx`
   - **Root Cause:** `LibraryPage` fetches `/api/library/` into `resources` state, but never renders `resources` in JSX—only `<ModernBookCoverPreview />` (which displays 6 hardcoded books like `"Cuicui"` and `"Modul"`). `toggleBookmark` is also never wired to any UI element.
   - **Recommended Solution:** Render the `resources` list/grid with subject code, semester, uploader, download count, preview button, download button, and bookmark toggle; move or remove the static Cuicui showcase.
   - **Estimated Effort:** 3–4 hours.

6. **Event Registration Button Cancels Existing Registration While Showing "Pass Confirmed!"**
   - **Affected Files:** `frontend/src/pages/EventsPage.jsx` (Lines 82–97, 191–206), `frontend/src/pages/HomePage.jsx` (Lines 151–160), `backend/events/views.py` (Lines 31–55)
   - **Root Cause:** `ToggleEventRegistrationView` toggles registration on `POST`. When `event.is_registered` is `true`, `EventsPage.jsx` shows `"Registered • View Pass"`, yet clicking it calls `POST /register/`, which **deletes** the registration and returns `registered: false` without `ticket_code`—and the UI still opens `ticketModal` saying `"Event Pass Confirmed!"` with fallback `GBU-PASS-2026`.
   - **Recommended Solution:** Add a dedicated `GET /api/events/<pk>/ticket/` (or include `ticket_code` in `EventSerializer` for the current user) to view existing passes, separate `POST /register/` and `DELETE /register/` (or check `res.data.registered` in UI), and handle errors explicitly instead of faking success in `catch`.
   - **Estimated Effort:** 2–3 hours.

7. **Jane Cooper Quick Demo Login Fails (`401 Unauthorized`) & Roll Number Login Fails (`400 Bad Request`)**
   - **Affected Files:** `frontend/src/pages/OnboardingPage.jsx` (Lines 599–611, 673–686), `backend/accounts/serializers.py` (Lines 122–124), `backend/accounts/views.py` (Lines 360–370)
   - **Root Cause:**
     1. `OnboardingPage.jsx` quick-login button passes `admin123` for `jane.cooper@student.gbu.ac.in`, whereas `backend/seed_data.py` sets `'password123'`.
     2. `LoginSerializer` defines `email = serializers.EmailField()`, rejecting roll numbers like `235UCD010` or `23/BCSE/084` with `400 Bad Request` before `LoginView` can execute its roll-number lookup.
   - **Recommended Solution:** Change `LoginSerializer.email` to `CharField` (or `identifier = CharField`), update Jane's quick-demo credential or remove hardcoded credentials from client code.
   - **Estimated Effort:** 1 hour.

8. **Seeded Users Have `is_onboarded=False` and `pritesh.mishra` Uses Invalid Role `'staff'`**
   - **Affected Files:** `backend/seed_data.py` (Lines 49–277, 256), `backend/accounts/models.py` (Lines 36–42), `backend/accounts/views.py` (Lines 39–43, 372–373)
   - **Root Cause:** `seed_data.py` creates `Profile` rows without `is_onboarded=True` (default is `False`). Consequently `LoginView` returns `requires_profile_setup: True` for all seeded users, AND `Step1EmailSerializer` allows anyone to start Step 1–3 onboarding against seeded accounts (including `admin`) to overwrite their password. Additionally, `pritesh.mishra` is seeded with `role='staff'`, which is not in `User.ROLE_CHOICES`.
   - **Recommended Solution:** Set `is_onboarded=True` on seeded profiles, block Step 1–3 for any existing `User` (not just `is_onboarded=True`), and add `'staff'` to `User.ROLE_CHOICES` or map `pritesh.mishra` to `'admin'`/`'moderator'`.
   - **Estimated Effort:** 1 hour.

9. **Unauthenticated `AllowAny` Fallbacks Allow Anonymous Writes/Deletes Across 7 Apps**
   - **Affected Files:** `backend/profiles/views.py`, `backend/posts/views.py`, `backend/communities/views.py`, `backend/events/views.py`, `backend/library/views.py`, `backend/marketplace/views.py`, `backend/notifications/views.py`, `backend/moderation/views.py`
   - **Root Cause:** Write/action views use `permission_classes = [permissions.AllowAny]` and fall back to `User.objects.first()` (`admin`) or `jane.cooper@student.gbu.ac.in` when `request.user` is anonymous. Verified via API tests: unauthenticated `PATCH /api/profiles/me/` updated `followers_count` to `999999`, unauthenticated `DELETE /api/posts/5/` succeeded (`204`), and unauthenticated `PATCH /api/marketplace/5/` changed price to `1.00` (`200`).
   - **Recommended Solution:** Set DRF `DEFAULT_PERMISSION_CLASSES` to `IsAuthenticated`, explicitly mark public read-only/auth endpoints, remove all `User.objects.first()` fallbacks, and enforce object-level ownership checks (`IsOwnerOrReadOnly`).
   - **Estimated Effort:** 4–6 hours.

10. **Broken `/api/auth/register/` Endpoint Called by `AuthContext.jsx` & `AuthModal.jsx`**
    - **Affected Files:** `frontend/src/context/AuthContext.jsx` (Lines 94–112), `frontend/src/components/auth/AuthModal.jsx` (Lines 41–50), `backend/accounts/urls.py`
    - **Root Cause:** `AuthContext.register()` posts to `/auth/register/`, which returns `404 Not Found` because registration was refactored into `step1-email` through `step4-profile-setup`.
    - **Recommended Solution:** Remove dead `AuthModal.jsx` / `register()` or redirect modal actions to `/register` (`OnboardingPage`).
    - **Estimated Effort:** 1 hour.

11. **Messaging Module Is Entirely Non-Functional Mock UI**
    - **Affected Files:** `frontend/src/pages/MessagesPage.jsx` (Lines 15–96, 121–125, 197–207, 235–240), `frontend/src/pages/ProfilePage.jsx` (Line 454)
    - **Root Cause:** No backend `messages` app exists. Switching contacts in `MessagesPage` never changes the `messages` state (all contacts show Riya's conversation), contact search input is uncontrolled, `/messages?user=...` query param from `ProfilePage` is ignored, and sending a message runs a local `setTimeout` bot reply.
    - **Recommended Solution:** Build a Django `messaging` app (`Conversation`, `Message` models + REST/WebSocket endpoints) and wire `MessagesPage.jsx` to real per-conversation threads.
    - **Estimated Effort:** 12–16 hours.

### P2 — Medium Priority Bugs
12. **LeftSidebar Hardcodes `298.4K` Followers and `2.07M` Following & Notices Badge `'4'`**
    - **Affected File:** `frontend/src/components/layout/LeftSidebar.jsx` (Lines 27, 78–85)
    - **Root Cause:** Static strings `298.4K`, `2.07M`, and `badge: '4'` are rendered instead of `profile?.followers_count`, `profile?.following_count`, and live unread notice/notification counts.
    - **Recommended Solution:** Format and bind `profile?.followers_count ?? 0` and `profile?.following_count ?? 0`, and fetch dynamic badge count.
    - **Estimated Effort:** 1 hour.

13. **Profile Counters Out of Sync & Falsy `0` Fallbacks**
    - **Affected Files:** `backend/profiles/views.py` (Lines 87–97), `backend/posts/views.py` (Lines 85–90), `frontend/src/pages/ProfilePage.jsx` (Lines 167, 523)
    - **Root Cause:** `ToggleFollowView` updates `target_profile.followers_count` but never updates `current_user.profile.following_count`. `PostDetailView.delete` never decrements `author.profile.posts_count`. `ProfilePage.jsx` uses `|| 298400` and `|| '120'`, overriding `0` with fake numbers.
    - **Recommended Solution:** Update both profiles atomically inside `transaction.atomic()` (or compute via `COUNT`), use `?? 0` in React, and decrement `posts_count` on delete.
    - **Estimated Effort:** 2 hours.

14. **Silent `catch` Fallbacks Mask Backend Errors and Fabricate Fake Data**
    - **Affected Files:** `CreatePostBox.jsx`, `CreatePostModal.jsx`, `PostCard.jsx`, `HomePage.jsx`, `CommunitiesPage.jsx`, `ClubsPage.jsx`, `EventsPage.jsx`, `LibraryPage.jsx`, `MarketplacePage.jsx`, `ProfilePage.jsx`
    - **Root Cause:** Almost every mutation (`api.post`, `api.delete`) catches errors and fakes success locally (e.g., `HomePage.handleDeletePost` removes posts even on `403`, `ProfilePage` renders a fake verified profile on `404`).
    - **Recommended Solution:** Surface real error banners/toasts on API failure, roll back optimistic UI updates on error, and show a proper 404 state for unknown profiles.
    - **Estimated Effort:** 4–6 hours.

15. **Post Validation, Repost, Report, Hashtag Click, and First-Liker Bugs**
    - **Affected Files:** `backend/posts/views.py` (Lines 53–68), `frontend/src/components/feed/PostCard.jsx` (Lines 39, 94–99, 209–214, 233, 261, 325–333)
    - **Root Cause:** `POST /api/posts/` accepts empty `content: ""` (`201 Created` verified); `PostCard` defaults `0` shares to `3`, keeps reposts local-only, hardcodes `'Ashwani kushwaha'` and `'• 2nd'`, never calls `/api/moderation/report/` on Report, hides Delete from `'moderator'` role, and has non-clickable `#tags`/`@mentions`.
    - **Recommended Solution:** Validate non-empty post payload via DRF serializer, implement backend repost endpoint or remove fake count, wire Report button to `/api/moderation/report/`, and make hashtags filter the feed.
    - **Estimated Effort:** 4 hours.

16. **Mobile Search Drawer Shows No Results & Global Search Drops Post/Item Navigation**
    - **Affected File:** `frontend/src/components/layout/Header.jsx` (Lines 115–124, 168–299, 463–491)
    - **Root Cause:** The search results dropdown is nested inside `div.hidden.md:block` (invisible on `< 768px` mobile screens), `searchResults.posts` is never rendered in the dropdown, and selecting a search result navigates to `/events` or `/notices` without opening that item.
    - **Recommended Solution:** Extract a shared `<SearchResultsDropdown />` rendered for both desktop and mobile search drawers, render `posts` results, and pass `?id=`/`?q=` query params to target pages.
    - **Estimated Effort:** 2–3 hours.

17. **`NoticesPage` PDF Download & `ClubsPage` Application Are Stubbed**
    - **Affected Files:** `frontend/src/pages/NoticesPage.jsx` (Line 246), `frontend/src/pages/ClubsPage.jsx` (Lines 100–107)
    - **Root Cause:** `NoticesPage` calls `alert('Official university PDF circular downloaded.')`; `ClubsPage` `handleApply` never hits a backend API.
    - **Recommended Solution:** Wire `pdf_attachment_url` downloads on `NoticesPage` and add a `ClubApplication` model + `POST /api/clubs/<code_or_pk>/apply/` endpoint.
    - **Estimated Effort:** 3–4 hours.

18. **Campus Map Uses Simulated Canvas & Unreferenced Assets**
    - **Affected Files:** `frontend/src/pages/CampusMapPage.jsx`, `frontend/package.json` (`leaflet`, `react-leaflet`), `frontend/public/images/campus/`
    - **Root Cause:** `leaflet` and `react-leaflet` were installed and 41 campus images were added, but `CampusMapPage.jsx` still renders an artificial gradient box and calls `alert()` on `Get Route`.
    - **Recommended Solution:** Integrate `react-leaflet` (or remove unused dependencies/assets) and implement real route/distance calculation between selected campus buildings.
    - **Estimated Effort:** 6–8 hours.

19. **Communities `joinedCount` Bug & Unsanitized Slug Collision**
    - **Affected File:** `frontend/src/pages/CommunitiesPage.jsx` (Lines 72–75, 91–93)
    - **Root Cause:** `joinedCount` is derived from the currently filtered `communities` array, and `slug` generation (`replace(/\s+/g, '-')`) doesn't strip punctuation or handle duplicate slug 400s.
    - **Recommended Solution:** Auto-generate unique slugs on the backend (`django.utils.text.slugify` + collision suffix) and track `joinedCount` independently of category filter.
    - **Estimated Effort:** 1–2 hours.

---

## 4. Security Audit Findings

### P0 — Critical Vulnerabilities
1. **OTP Codes Exposed Directly in HTTP Responses (`step1-email` & `step2-resend-otp`)**
   - **Affected Files:** `backend/accounts/views.py` (Lines 111, 160), `frontend/src/pages/OnboardingPage.jsx` (Lines 293–295, 344–346, 816–827)
   - **Root Cause:** Both endpoints return `'otp_code': verification.otp_code` in the JSON response `"Kept for testing convenience"`, allowing any attacker to verify any `@gbu.ac.in` email without mailbox access.
   - **Recommended Solution:** Remove `otp_code` from API responses unconditionally (or only print to console in `DEBUG` when using `console.EmailBackend`).
   - **Estimated Effort:** 30 minutes.

2. **Missing Domain Check on `Step2ResendOTPView` & Brute-Forceable OTPs**
   - **Affected Files:** `backend/accounts/views.py` (Lines 139–161), `backend/accounts/models.py` (Lines 80–95)
   - **Root Cause:** Verified via API test: `POST /api/auth/step2-resend-otp/` with `attacker@evil.com` returned `200 OK` and generated/sent an OTP without running `validate_gbu_university_email` or checking existing onboarded users. Also uses `random.randint` instead of `secrets`, lacks attempt/rate limiting, and email copy states "10 minutes" while model sets 15 minutes.
   - **Recommended Solution:** Reuse `Step1EmailSerializer` validation in `Step2ResendOTPView`, use `secrets.randbelow`, add max-attempt tracking (e.g., 5 attempts) + DRF throttling, and align expiry copy to 10/15 minutes.
   - **Estimated Effort:** 2 hours.

3. **Unauthenticated Account Takeover & Admin Impersonation (`Step4ProfileSetupView`, `SwitchPersonaView`)**
   - **Affected Files:** `backend/accounts/views.py` (Lines 246–273, 399–413)
   - **Root Cause:** Both allow unauthenticated callers to obtain valid JWTs for arbitrary users (`role=admin` verified in test).
   - **Recommended Solution:** Enforce `IsAuthenticated` on `Step4ProfileSetupView`; disable `SwitchPersonaView` outside local development.
   - **Estimated Effort:** 1–2 hours.

4. **Mass Assignment / Privilege Escalation on `ProfileDetailSerializer`**
   - **Affected Files:** `backend/profiles/serializers.py` (Lines 19–34), `backend/profiles/views.py` (Lines 35–47)
   - **Root Cause:** `ProfileDetailSerializer` has no `read_only_fields` for `is_verified`, `is_onboarded`, `badges`, `posts_count`, `followers_count`, `following_count`, `roll_number`, or `wallet_or_uid`. Verified via API test: `PATCH /api/profiles/me/` set `followers_count` to `999999` and `is_verified` to `True`.
   - **Recommended Solution:** Create a dedicated `ProfileUpdateSerializer` restricting editable fields to `display_name`, `bio`, `avatar`, `cover_image`, `skills`, `interests` (and admin-controlled fields read-only).
   - **Estimated Effort:** 1 hour.

5. **Insecure Object-Level Authorization (IDOR) Across `posts`, `marketplace`, `notifications`, `communities`**
   - **Affected Files:** `backend/marketplace/views.py` (Lines 51–57), `backend/posts/views.py` (Lines 85–91), `backend/notifications/views.py` (Lines 35–42), `backend/communities/views.py`
   - **Root Cause:** `MarketplaceItemDetailView.patch` has no auth or `item.seller == request.user` check (verified `200 OK` modifying price anonymously). `MarkSingleNotificationReadView.post` does not check `notification.recipient == request.user`. `PostDetailView.delete` falls back to `User.objects.first()` (`admin`) when unauthenticated, allowing anyone to delete any post (`204 No Content` verified).
   - **Recommended Solution:** Enforce `IsAuthenticated` and ownership checks (`obj.owner == request.user`) on all mutating endpoints.
   - **Estimated Effort:** 3 hours.

### P1 — High Priority Security Issues
6. **Hardcoded Fallback Secrets, Short JWT HMAC Key, and `DEBUG=True` Defaults**
   - **Affected File:** `backend/gbu_social/settings.py` (Lines 21, 24, 26, 160)
   - **Root Cause:**
     - `SECRET_KEY` defaults to `'django-insecure-gbu-social-super-secret-key-2026-production'` (`manage.py check --deploy` flagged `security.W009`).
     - `JWT_SECRET_KEY` defaults to `'gbu-social-jwt-secret-key-2026'` (30 bytes), triggering `PyJWT` `InsecureKeyLengthWarning` (`< 32 bytes` for HS256 per RFC 7518 Section 3.2).
     - `DEBUG` defaults to `True` (`security.W018`) and `ALLOWED_HOSTS` defaults to `'*'`.
   - **Recommended Solution:** Require `SECRET_KEY` and `>= 32`-byte `JWT_SECRET_KEY` from environment when `DEBUG=False`, default `DEBUG=False` safely in production configs, and set `SECURE_HSTS_SECONDS`, `SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE` when `not DEBUG`.
   - **Estimated Effort:** 1–2 hours.

7. **Permissive CORS Wildcard + Credentials (`Access-Control-Allow-Credentials: true` for Any Origin)**
   - **Affected File:** `backend/gbu_social/settings.py` (Lines 125–126)
   - **Root Cause:** `CORS_ALLOW_ALL_ORIGINS = True` and `CORS_ALLOW_CREDENTIALS = True` are hardcoded (ignoring `CORS_ALLOWED_ORIGINS` from `.env.example`). Verified live against `http://127.0.0.1:8000/api/posts/` with `Origin: http://evil.example.com`: server reflected `Access-Control-Allow-Origin: http://evil.example.com` and `Access-Control-Allow-Credentials: true`.
   - **Recommended Solution:** Read `CORS_ALLOWED_ORIGINS` from env (`http://localhost:5173,http://127.0.0.1:5173`), disable `CORS_ALLOW_ALL_ORIGINS` in production, and remove `CORS_ALLOW_CREDENTIALS = True` if using Bearer headers only.
   - **Estimated Effort:** 30 minutes.

8. **PII / Email Exposure & Browsable API Enabled Without Auth**
   - **Affected Files:** `backend/accounts/views.py` (`DemoUsersListView`), `backend/marketplace/serializers.py` (`seller_email`), `backend/gbu_social/settings.py` (Lines 118–121)
   - **Root Cause:** `DemoUsersListView` exposes user emails, roll numbers, and profiles publicly; `MarketplaceItemSerializer` exposes `seller_email` to unauthenticated users; `BrowsableAPIRenderer` is enabled unconditionally.
   - **Recommended Solution:** Gate `BrowsableAPIRenderer` behind `DEBUG`, require authentication to view user contact details, and disable `demo-users` in production.
   - **Estimated Effort:** 1 hour.

### P2 — Medium Priority Security Issues
9. **XSS / DoS Risk via Unvalidated Base64 / URL Fields (`avatar`, `cover_image`, `images`, `file_url`)**
   - **Affected Files:** `backend/accounts/serializers.py`, `backend/posts/views.py`, `backend/library/serializers.py`, `frontend/src/components/feed/CreatePostBox.jsx`
   - **Root Cause:** `file_url` and `images`/`avatar` accept arbitrary strings (`javascript:` schemes if ever rendered in `<a>` or `window.open`, or multi-MB base64 payloads stored in SQLite without size/MIME validation).
   - **Recommended Solution:** Validate URLs (`http://` / `https://` only) and enforce server-side image size/format limits or upload to `ImageField`/object storage.
   - **Estimated Effort:** 3 hours.

10. **No Rate Limiting (`DEFAULT_THROTTLE_CLASSES`), No Token Revocation / Refresh Flow, and JWT Stored in `localStorage`**
    - **Affected Files:** `backend/gbu_social/settings.py`, `backend/accounts/authentication.py`, `frontend/src/services/api.js`
    - **Root Cause:** Long-lived 7-day JWTs cannot be invalidated on logout or password change, and `step1-email`/`step2-verify-otp`/`login` lack DRF rate throttling.
    - **Recommended Solution:** Add DRF `AnonRateThrottle` / `UserRateThrottle` (especially on auth/OTP endpoints), add token `jti`/blocklist or `token_version` check on `User`, and shorten access token lifetime.
    - **Estimated Effort:** 4 hours.

11. **Missing `ALLOWED_UNIVERSITY_DOMAINS` Consistency (`mygbu.in`) & Weak Minimum Password Policy**
    - **Affected Files:** `backend/gbu_social/settings.py` (Lines 104–109, 154–159), `backend/accounts/models.py` (Line 20), `backend/accounts/serializers.py` (Line 30)
    - **Root Cause:** `settings.py` lists `mygbu.in` in `ALLOWED_UNIVERSITY_DOMAINS`, but `validate_gbu_university_email` and `Step1EmailSerializer` hardcode `@gbu.ac.in`. Also `AUTH_PASSWORD_VALIDATORS` only enforces `min_length=6` without `CommonPasswordValidator` or `NumericPasswordValidator`, and `Step3CreatePasswordView` never runs Django's `validate_password()`.
    - **Recommended Solution:** Validate emails dynamically against `settings.ALLOWED_UNIVERSITY_DOMAINS` and run `django.contrib.auth.password_validation.validate_password()` in Step 3.
    - **Estimated Effort:** 1 hour.

*Note on SQL Injection & CSRF:* All observed ORM queries use Django ORM parameterized lookups (`Q(...)`, `.filter(...)`) with no raw SQL (`cursor.execute` / `.raw()` / `.extra()`) found—no SQL injection vectors were identified. JWT uses `Authorization: Bearer` headers (not session cookies) so API CSRF exposure is low, though `SessionMiddleware` + `CsrfViewMiddleware` are active for `/admin/`.

---

## 5. Code Quality, Technical Debt & Performance Findings

### P1 — High Priority Technical Debt & Performance
1. **Zero Automated Tests Across Entire Repository**
   - **Affected Files:** All 12 `backend/<app>/tests.py` files, `frontend/` (no test runner configured)
   - **Root Cause:** `python manage.py test` outputs `Ran 0 tests in 0.000s`.
   - **Recommended Solution:** Add DRF `APITestCase` suites covering auth, permissions, CRUD, and edge cases; add Vitest + React Testing Library for critical flows.
   - **Estimated Effort:** 8–12 hours.

2. **Severe N+1 Query Problems & Missing API Pagination**
   - **Affected Files:** `backend/posts/views.py`, `backend/posts/serializers.py`, `backend/marketplace/views.py`, `backend/gbu_social/api_views.py`
   - **Root Cause:** Measured via `CaptureQueriesContext`: `GET /api/posts/` executed **29 SQL queries** for just 4 posts (`PostSerializer` runs per-post `Follow`, `PostLike`, `SavedPost`, and `comments` queries without `select_related`/`prefetch_related`); `GET /api/search/?q=CSE` executed **24 SQL queries**; `GET /api/marketplace/` executed **9 SQL queries** for 4 items. Additionally, because views inherit `APIView` instead of `ListAPIView`/`GenericAPIView`, DRF `PAGE_SIZE = 20` pagination is completely bypassed—every list endpoint dumps the entire table.
   - **Recommended Solution:** Add `select_related('author__profile', 'community')` + `prefetch_related(...)` / `Exists` subqueries, and use DRF pagination on list endpoints.
   - **Estimated Effort:** 4–6 hours.

### P2 — Medium Priority Code Quality & Performance
3. **149 `oxlint` Warnings Including React Rules Violations**
   - **Affected Files:** `frontend/src/components/layout/MobileNav.jsx` (`react(refs)` accessing `itemRefs.current` during render), `frontend/src/pages/HomePage.jsx` (`react(immutability)` reading `getFallbackPosts` before declaration), `OnboardingPage.jsx` / `Header.jsx` / `EventsPage.jsx` / `CampusMapPage.jsx` (`react(set-state-in-effect)`, `exhaustive-deps`, unused imports/variables).
   - **Recommended Solution:** Fix React hook/ref anti-patterns and remove unused imports/variables to reach `0` warnings.
   - **Estimated Effort:** 3–4 hours.

4. **Frontend Bundle Size Warning (`598.91 kB`) & No Route Code-Splitting**
   - **Affected File:** `frontend/src/App.jsx`
   - **Root Cause:** All 11 pages are eagerly imported, producing a single `598.91 kB` JS chunk (`vite build` emits chunk-size warning `> 500 kB`).
   - **Recommended Solution:** Use `React.lazy()` + `Suspense` for route-level code splitting.
   - **Estimated Effort:** 1 hour.

5. **Unused Dependencies, Dead Files, and Uncommitted Workspace Drift**
   - **Affected Files:**
     - Unused npm packages: `leaflet`, `react-leaflet` (`frontend/package.json`).
     - Unused components/CSS/assets: `frontend/src/components/feed/CreatePostModal.jsx`, `frontend/src/components/auth/AuthModal.jsx` (dead modal), `frontend/src/App.css`, `frontend/src/assets/{hero.png,react.svg,vite.svg}`, `frontend/public/{icons.svg,favicon.svg}`, `frontend/public/images/{badge.png,Coral Campus Doodle Pattern.png,gbu-campus-map.jpg}`, `frontend/public/images/campus/*` (40 images), `frontend/README.md`.
     - Note `git status` shows uncommitted edits/untracked files (`backend/seed_data.py`, `frontend/package.json`, `frontend/src/pages/OnboardingPage.jsx`, `AGENTS.md`, `backend/requirements.txt`, `frontend/public/images/campus/`).
   - **Recommended Solution:** Remove genuinely unused boilerplate or integrate `leaflet`/campus images if intended for the map upgrade, and clean up git state.
   - **Estimated Effort:** 1–2 hours.

6. **Duplicate & Divergent Academic Metadata**
   - **Affected Files:** `backend/accounts/academic_metadata.py` vs `frontend/src/pages/OnboardingPage.jsx` (Lines 73–203)
   - **Root Cause:** `OnboardingPage.jsx` hardcodes its own `SCHOOL_OPTIONS`, `DEGREES_BY_SCHOOL`, `BRANCHES_BY_SCHOOL`, `SPECIALIZATIONS_BY_BRANCH`, and `BATCH_OPTIONS` instead of fetching `/api/auth/academic-metadata/`.
   - **Recommended Solution:** Align schema and load academic hierarchy dynamically from `/api/auth/academic-metadata/`.
   - **Estimated Effort:** 2 hours.

### P3 — Low Priority / UI-UX Improvements
7. **Replaced Browser `alert()` / `window.confirm()` Dialogs Needed** — `CreatePostBox.jsx` (`window.confirm`), `ProfilePage.jsx` (`alert`), `NoticesPage.jsx` (`alert`), `CampusMapPage.jsx` (`alert`) should use accessible in-app modals/toasts. *(Effort: 2 hours)*
8. **Static Weather Widget & Placeholder Notification Timestamps** — `Header.jsx` weather pill cycles static presets (`26°C Sunny` → `22°C Rainy`) and renders literal `"Campus Alert"` instead of formatting `item.created_at`. *(Effort: 1–2 hours)*
9. **Inline `CampusLocation` / `Event` / `Notice` Filtering & Deep-Linking** — Global search results should deep-link to specific items (e.g., `/events?id=1`), and `MobileNav` `onOpenCreate` prop mismatch in `HomePage.jsx` should be removed or wired properly. *(Effort: 2 hours)*
10. **Deployment & Cross-Platform Readiness Missing** — No `Dockerfile`, `gunicorn`/`uvicorn` in `backend/requirements.txt`, `whitenoise` static file handling for `DEBUG=False`, or CI workflow; `README.md` also states `Django 6.1` and `Python 3.14` while `backend/requirements.txt` pins `Django==5.2.17`. *(Effort: 3 hours)*

---

## 6. Actual Test Results & Supporting Evidence

### A. Backend Static & System Checks
| Check Command | Outcome | Evidence |
| :--- | :---: | :--- |
| `python manage.py check` | **PASS** | `System check identified no issues (0 silenced).` |
| `python manage.py makemigrations --check --dry-run` | **PASS** | `No changes detected` |
| `python manage.py test -v 2` | **0 TESTS** | `Ran 0 tests in 0.000s (NO TESTS RAN)` |
| `python manage.py check --deploy` | **6 WARNINGS** | Flagged `security.W004`, `W008`, `W009` (insecure `SECRET_KEY`), `W012`, `W016`, `W018` (`DEBUG=True`). |

### B. Backend API Test Execution (66 Automated Checks on Isolated In-Memory Test DB)
Executed via `rest_framework.test.APIClient` against an isolated SQLite test database seeded by `seed_data.seed_database()`:
- **Passed (Functional/Expected Behavior): 54 / 66**
- **Failed (Bugs, 500 Crashes, Missing Routes, or Security Bypasses): 12 / 66**

Key failures observed with exact responses:
1. `POST /api/auth/register/` → `404 Not Found` (called by `AuthContext.register()`).
2. `POST /api/auth/step1-email/` with `999ucd999@gbu.ac.in` → `200 OK` returned `'otp_code'` in JSON (`otp_leaked=True`).
3. `POST /api/auth/step1-email/` with `235ucd010@gbu.ac.in` (seeded admin) → `200 OK` (`otp_leaked=True`) because `is_onboarded=False`.
4. `POST /api/auth/step2-resend-otp/` with `attacker@evil.com` → `200 OK` returned `'otp_code': '322844'` (no domain validation).
5. `POST /api/auth/step4-profile-setup/` unauthenticated with `email: "235ucd010@gbu.ac.in"` → `200 OK`, issued valid JWT with `role=admin`.
6. `POST /api/auth/switch-persona/` unauthenticated with `user_id: 1` → `200 OK`, issued valid JWT with `role=admin`.
7. `POST /api/auth/login/` with Jane's `OnboardingPage.jsx` quick-login password `'admin123'` → `401 Unauthorized`; with roll number `'23/BCSE/084'` → `400 Bad Request` (`Enter a valid email address.`).
8. `PATCH /api/profiles/me/` unauthenticated with `{"followers_count": 999999, "is_verified": true}` → `200 OK`, persisted `followers_count=999999`.
9. `GET /api/posts/?tag=GBU` → `500 Internal Server Error` (`NotSupportedError: contains lookup is not supported on this database backend.`).
10. `POST /api/posts/` with `{"content": ""}` → `201 Created` (empty post accepted).
11. `DELETE /api/posts/5/` unauthenticated → `204 No Content` (anonymous request fell back to `User.objects.first()` == `admin`).
12. `GET /api/marketplace/?max_price=abc` → `500 Internal Server Error` (`ValueError: could not convert string to float: 'abc'`), and unauthenticated `PATCH /api/marketplace/5/` with `{"price": 1}` → `200 OK`.

### C. Live Server, CORS & Query Count Checks
- `http://localhost:5173/` → `HTTP 200` (Vite dev server running).
- `http://127.0.0.1:8000/api/posts/` → `HTTP 200` (Django dev server running).
- Live CORS check (`Origin: http://evil.example.com`) → `Access-Control-Allow-Origin: http://evil.example.com`, `Access-Control-Allow-Credentials: true`.
- SQL Query Profiling (`CaptureQueriesContext`): `/api/posts/` = `29` queries (4 posts); `/api/search/?q=CSE` = `24` queries; `/api/marketplace/` = `9` queries (4 items); `/api/profiles/suggested/` = `7` queries; `/api/notifications/` = `7` queries.

### D. Frontend Lint, Audit & Production Build
- `npm run lint` (`oxlint`): Exit code `0`, **149 warnings, 0 errors** across 31 files.
- `npm run build` (`vite build`): Exit code `0`, built `dist/assets/index-rCAyD-Ic.js` (`598.91 kB`, gzip `172.87 kB`) + CSS (`86.26 kB`) in `576ms` with Vite chunk-size warning (`> 500 kB`).
- `npm audit --json`: **0 known vulnerabilities** across 146 frontend packages.

### E. Tests That Could Not Be Performed (and Why)
1. **Live Browser Automation / Visual & Responsive Viewport Testing (Desktop, Tablet `768x1024`, Mobile `390x844`):**
   - **Reason:** The `chrome_devtools` MCP server could not connect to Google Chrome (`Could not find DevToolsActivePort at C:\Users\kamekazi\AppData\Local\Google\Chrome\User Data\DevToolsActivePort (ENOENT)`), and neither `playwright`, `chromium`, nor `msedge` CLI binaries were available in `PATH`.
   - **Impact:** Live DOM rendering, console error capture in Chrome, computed CSS overflow, touch interactions, and visual layout across breakpoints were **not executed** in a real browser; frontend findings are backed by static source inspection, `oxlint`, `vite build`, and live HTTP checks.
2. **PostgreSQL Production DB Testing:** Only SQLite was tested (`DATABASE_URL` not configured; no PostgreSQL instance verified). Note that `?tag=` behaves differently on PostgreSQL vs SQLite, so PostgreSQL compatibility remains untested at runtime.
3. **Real Brevo SMTP Email Delivery Verification:** No `EMAIL_HOST_USER` / `EMAIL_HOST_PASSWORD` `.env` credentials exist locally, so SMTP OTP email delivery in production could not be verified.
4. **Python Dependency CVE Scan (`pip-audit` / `safety`):** `pip-audit` is not installed in `backend/.venv`.

---

## 7. Production Readiness Assessment

**Status: NOT PRODUCTION-READY (Go-Live Blocked)**

Deployment to staging/production is blocked by:
1. **Critical P0 Security Vulnerabilities:** Unauthenticated admin JWT issuance (`step4-profile-setup`, `switch-persona`), OTP disclosure in API responses, unauthenticated writes/deletes across 7 domain apps, mass assignment on `ProfileDetailSerializer`, hardcoded `SECRET_KEY` / short `JWT_SECRET_KEY`, `DEBUG=True`, and wildcard CORS with credentials.
2. **Runtime 500 Errors:** `GET /api/posts/?tag=...` crashes on SQLite; `GET /api/marketplace/?max_price=...` crashes on non-numeric input.
3. **Incomplete Core Features:** `MessagesPage` has no backend, `LibraryPage` does not display uploaded/API resources, `ClubsPage` applications are local-only, and `EventsPage` pass viewing cancels registrations.
4. **Zero Automated Test Coverage:** `0` backend and `0` frontend tests.

---

## 8. Prioritized Remediation Checklist

### P0 — Critical (Must Fix Immediately Before Any Deployment)
- [ ] **Remove `otp_code` from JSON responses** in `Step1InitiateEmailView` & `Step2ResendOTPView` (`backend/accounts/views.py`) — *Est: 0.5h*
- [ ] **Enforce `IsAuthenticated` and `request.user` binding** in `Step4ProfileSetupView`, and remove `User.objects.last()` / payload user lookup (`backend/accounts/views.py`) — *Est: 1–2h*
- [ ] **Gate or remove `SwitchPersonaView` & `DemoUsersListView`** outside `DEBUG`/local dev (`backend/accounts/views.py`) — *Est: 1h*
- [ ] **Add `@gbu.ac.in` domain validation, `secrets` CSPRNG, max-attempt limit, and throttling** to OTP endpoints (`backend/accounts/views.py`, `models.py`) — *Est: 2h*
- [ ] **Set DRF `DEFAULT_PERMISSION_CLASSES` to `IsAuthenticated`**, remove all `User.objects.first()` fallbacks, and enforce object-level ownership (`posts`, `profiles`, `marketplace`, `communities`, `events`, `library`, `notifications`, `moderation`) — *Est: 4–6h*
- [ ] **Lock down `ProfileDetailSerializer` read-only fields** via dedicated `ProfileUpdateSerializer` (`backend/profiles/serializers.py`) — *Est: 1h*
- [ ] **Fix 500 crash on `GET /api/posts/?tag=`** (replace `tags__contains=[tag]` with relational `Tag` model or safe fallback) (`backend/posts/views.py`, `models.py`) — *Est: 2–3h*
- [ ] **Fix 500 crash on `GET /api/marketplace/?max_price=abc`** with `Decimal`/`ValueError` validation (`backend/marketplace/views.py`) — *Est: 0.5h*

### P1 — High Priority (Core Functionality & Security Hardening)
- [ ] **Harden `settings.py` for production:** fail closed on missing `SECRET_KEY` / `>=32`-byte `JWT_SECRET_KEY`, `DEBUG=False`, strict `ALLOWED_HOSTS`, restricted `CORS_ALLOWED_ORIGINS`, disable `BrowsableAPIRenderer` in prod, add `whitenoise` + `gunicorn` (`backend/gbu_social/settings.py`, `requirements.txt`) — *Est: 2–3h*
- [ ] **Wire `LibraryPage.jsx` to render fetched `resources`**, search/filter results, and `toggleBookmark()` (`frontend/src/pages/LibraryPage.jsx`) — *Est: 3–4h*
- [ ] **Fix `EventsPage.jsx` & `HomePage.jsx` event pass vs cancel flow** and add `GET /api/events/<pk>/ticket/` (`frontend/src/pages/EventsPage.jsx`, `backend/events/views.py`) — *Est: 2–3h*
- [ ] **Fix `LoginSerializer` to accept roll numbers** and fix Jane Cooper's demo password / `seed_data.py` `is_onboarded=True` + `role` (`backend/accounts/serializers.py`, `backend/seed_data.py`, `frontend/src/pages/OnboardingPage.jsx`) — *Est: 1.5h*
- [ ] **Fix or remove broken `/auth/register/` in `AuthContext.jsx` & `AuthModal.jsx`** (`frontend/src/context/AuthContext.jsx`, `frontend/src/components/auth/AuthModal.jsx`) — *Est: 1h*
- [ ] **Implement backend `messaging` app & wire `MessagesPage.jsx`** (replace static mocks and `setTimeout` bot) (`backend/`, `frontend/src/pages/MessagesPage.jsx`) — *Est: 12–16h*
- [ ] **Eliminate N+1 queries and enable DRF pagination** on `posts`, `search`, `marketplace`, `profiles` (`backend/posts/`, `gbu_social/api_views.py`, `marketplace/`) — *Est: 4–6h*
- [ ] **Write automated backend & frontend tests** across all 12 Django apps (`backend/*/tests.py`) — *Est: 8–12h*

### P2 — Medium Priority (Feature Completeness, Validation & Cleanup)
- [ ] **Replace hardcoded `LeftSidebar` stats (`298.4K`, `2.07M`, badge `'4'`)** and fix `ProfilePage` falsy `0` fallbacks + `following_count`/`posts_count` sync (`LeftSidebar.jsx`, `ProfilePage.jsx`, `profiles/views.py`, `posts/views.py`) — *Est: 2.5h*
- [ ] **Remove silent error-swallowing `catch` fallbacks** and display real API error feedback across all pages (`frontend/src/pages/*.jsx`, `components/feed/*.jsx`) — *Est: 4–6h*
- [ ] **Add backend validation on `Post` creation** (non-empty content/media/poll), implement repost & moderation report wiring in `PostCard.jsx`, and enforce `UserBlock` filtering (`backend/posts/`, `moderation/`, `PostCard.jsx`) — *Est: 4h*
- [ ] **Fix mobile search results dropdown & post search display** in `Header.jsx` (`frontend/src/components/layout/Header.jsx`) — *Est: 2–3h*
- [ ] **Implement real PDF download on `NoticesPage.jsx` and `ClubApplication` API on `ClubsPage.jsx`** (`backend/clubs/`, `NoticesPage.jsx`, `ClubsPage.jsx`) — *Est: 3–4h*
- [ ] **Upgrade `CampusMapPage.jsx` with `react-leaflet` + campus images** or remove unused `leaflet`/assets (`frontend/src/pages/CampusMapPage.jsx`, `package.json`) — *Est: 6–8h*
- [ ] **Fix `oxlint` 149 warnings (`MobileNav` refs, `set-state-in-effect`, unused imports)** and add route code-splitting in `App.jsx` (`frontend/src/`) — *Est: 4h*
- [ ] **Add DRF throttling, token revocation, URL/MIME validation, and `ALLOWED_UNIVERSITY_DOMAINS` consistency** (`backend/gbu_social/settings.py`, `accounts/models.py`) — *Est: 5h*
- [ ] **Unify academic metadata** (`OnboardingPage.jsx` fetching `/api/auth/academic-metadata/`) and fix `CommunitiesPage` `joinedCount`/slug handling — *Est: 3h*

### P3 — Low Priority (Polish & Housekeeping)
- [ ] **Replace `window.alert` / `window.confirm`** with accessible UI modals/toasts (`CreatePostBox.jsx`, `ProfilePage.jsx`, `NoticesPage.jsx`, `CampusMapPage.jsx`) — *Est: 2h*
- [ ] **Generate real `Notification` records** on likes, comments, follows, and notices + format timestamps in `Header.jsx` — *Est: 3h*
- [ ] **Add role-gated CRUD endpoints/UI** for Notices, Events, Clubs, and Campus Locations (`notices/`, `events/`, `clubs/`, `campus/`) — *Est: 6–8h*
- [ ] **Remove unused boilerplate files** (`App.css`, `CreatePostModal.jsx`, `src/assets/*`, `frontend/README.md`) and update root `README.md` version info (`Django 5.2.17`) — *Est: 1h*
- [ ] **Run live Chrome/Playwright E2E responsive audit** once browser debugging/Playwright is available in the environment — *Est: 2h*

