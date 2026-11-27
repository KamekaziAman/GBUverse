# GBUverse • Gautam Buddha University Social & Digital Campus

A full-stack university-exclusive social media and digital campus ecosystem built for verified students, faculty, official clubs, and administration at **Gautam Buddha University**.

Inspired by modern, minimalistic campus platforms with a three-column layout, real-time academic hierarchy personalization, and rich student interaction.

---

## 🚀 Tech Stack

### Frontend
- **Framework:** React 19 + Vite 8
- **Styling:** Tailwind CSS + Plus Jakarta Sans & Inter typography
- **Routing:** React Router v7
- **Icons:** Lucide React
- **API Client:** Axios (configured with auto Bearer token injection)

### Backend
- **Framework:** Python 3.14 + Django 5.2.17
- **API Architecture:** Django REST Framework (DRF)
- **Authentication:** Custom University User model + JWT Bearer token authentication + Keyed-HMAC OTP verification
- **Email Delivery:** Brevo SMTP (STARTTLS port 587) via centralized Nodemailer service (`backend/email_service/`)
- **Database:** PostgreSQL supported via `dj-database-url` (defaults to zero-config SQLite for instant local dev)
- **CORS:** `django-cors-headers`

---

## 🏛️ System Architecture & Domain Modules

The platform is structured into 12 modular domain apps:

| Module | Features & Capabilities |
| :--- | :--- |
| **`accounts`** | University email validation (`@student.gbu.ac.in`), JWT auth, role-based permissions (Student, Faculty, Club Admin), persona switching |
| **`profiles`** | Academic personalization: Department (SOICT, SOM), Year, Roll No / UID, skills, interests, verified badges, follow system |
| **`posts`** | Feed posts, image carousels (`1/5` indicator), polls with live percentage votes, comments, likes, saves, hashtags |
| **`communities`**| Student interest circles (Tech, Academic, Career, Gaming, Sports, Lost & Found, Hostel) |
| **`clubs`** | Official university chapters (IEEE GBU, GBU Coding Club, Tarang, Drishti) with faculty coordinators and recruitment |
| **`events`** | Campus discovery (GBU Hackathon 2026, ML Workshop, Euphoria 2026), horizontal event scroller, e-ticket passes |
| **`notices`** | Official circulars from Registrar, Examination Cell (MSE 2026), Library timings, and Hostel allotment results |
| **`library`** | Academic resource hierarchy: Department → Course → Year/Semester → Subject → Resource Type (Notes, PYQs, Lab Manuals) |
| **`marketplace`**| Campus exchange for cycles, scientific calculators, engineering textbooks, and hostel furniture with student badges |
| **`campus`** | Interactive campus map of the 511-acre campus (SOICT, Central Library, Dhyan Kendra, Hostels, Stadium) |
| **`notifications`**| Real-time alerts for notices, likes, comments, and event reminders with mark-all-read |
| **`moderation`** | Content reporting, user blocking, and campus safety moderation |
| **`search` & `recommendations`** | Global omni-search & AI recommendation signals (department affinity, academic year, and interests) |

---

## 💻 Running Locallyyyy

### 1. Backend (Django) & Email Service (Nodemailer)
```bash
cd backend/email_service
npm install
cd ..
cp .env.example .env   # Fill in SMTP_USER, SMTP_PASS, EMAIL_FROM, and OTP_SECRET
python3 manage.py migrate
python3 seed_data.py   # Populates demo data matching screenshot
python3 manage.py runserver 127.0.0.1:8000
```

### 2. Frontend (Vite + React)
```bash
cd frontend
npm install
npm run dev
```

Visit **`http://localhost:5173`** in your browser.

---

## 👤 Demo Personas & Quick Switcher

You can test different roles directly via the top-right profile switcher:
- **Jane Cooper:** B.Tech CSE 3rd Year (`jane.cooper@student.gbu.ac.in`)
- **Dr. R.K. Sharma:** Professor & Dean, School of ICT (`rk.sharma@faculty.gbu.ac.in`)
- **Amit Singh:** B.Tech ECE 2nd Year (`amit.singh@student.gbu.ac.in`)
- **Kritika Verma:** B.Tech CSE 3rd Year & GCC Lead (`kritika.verma@student.gbu.ac.in`)
