# CampusFlow — AI-Powered College Timetable Management System

[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](LICENSE)
[![Frontend: React + Vite](https://img.shields.io/badge/Frontend-React%2018%20%7C%20Vite%20%7C%20Tailwind-3b82f6.svg)](frontend/package.json)
[![Backend: Node + Express](https://img.shields.io/badge/Backend-Node.js%20%7C%20Express%20%7C%20MongoDB-10b981.svg)](backend/package.json)
[![Engine: Python + FastAPI](https://img.shields.io/badge/Scheduling%20Engine-Python%20%7C%20FastAPI-7c3aed.svg)](scheduling-engine/requirements.txt)

---

## Project Overview

**CampusFlow** is a full-stack, constraint-driven academic timetable management platform designed for universities and colleges. It combines a modern React + Tailwind SaaS admin portal, a Node.js + Express REST API backed by MongoDB, and a Python + FastAPI Constraint Satisfaction & Optimization Engine to automatically generate conflict-free Monday–Friday timetables, audit schedules in real time, and propose administrator-approved conflict resolutions.

---

## Problem Statement

Manual academic timetabling in colleges is error-prone, time-consuming, and difficult to adapt when faculty availability, classroom capacities, or course allocations change mid-semester. Spreadsheet-based schedules frequently suffer from double-booked instructors, overlapping student cohorts, lab/lecture room mismatches, and unbalanced daily workloads.

---

## Objectives

1. Automate Monday–Friday timetable generation using real academic constraints (faculty availability, room capacity, room type, workload caps, and credit hours).
2. Enforce zero hard-constraint violations while optimizing soft constraints (fewer idle gaps, balanced daily load, distributed theory sessions, paired 2-hour labs, and faculty slot preferences).
3. Continuously detect scheduling conflicts against live database records and compute actionable, non-destructive conflict resolution proposals.
4. Provide administrators with a unified management console, live AI Agent telemetry, activity audit trails, and PDF/Excel/Print export capabilities.

---

## Key Features

- **4 Specialized Autonomous Agents:**
  - **Requirement Analysis Agent:** Validates entity completeness, capacity bounds, faculty workloads, and slot budgets before scheduling.
  - **Scheduling Agent:** Runs Minimum Remaining Values (MRV) CSP backtracking with forward checking + local search optimization (`0–100` quality score).
  - **Conflict Detection Agent:** Audits schedules for 8 conflict types (`FACULTY_DOUBLE_BOOKING`, `CLASSROOM_DOUBLE_BOOKING`, `GROUP_OVERLAP`, `FACULTY_AVAILABILITY_VIOLATION`, `ROOM_CAPACITY_VIOLATION`, `ROOM_TYPE_MISMATCH`, `FACULTY_WORKLOAD_EXCEEDED`, `MISSING_SUBJECT_ALLOCATION`).
  - **Conflict Resolution Agent:** Computes ranked alternatives (`CHANGE_CLASSROOM`, `RESCHEDULE_SLOT`, `REASSIGN_FACULTY`, `ADD_MISSING_SESSION`) with a non-destructive approval guard (never silently overwrites approved timetables).
- **Executive Dashboard:** Real-time KPIs, Recharts analytics (Faculty Weekly Workload & Classroom Capacity/Utilization), AI Agent Monitoring Panel with execution history, and live MongoDB Activity Feed.
- **Timetable Studio:** Interactive weekly grid with Student Group, Faculty-wise, Classroom-wise, and All-Session filters, inline session edit/delete, draft-to-approved versioning, Print view, PDF export, and multi-sheet Excel (`.xlsx`) export.
- **Academic CRUD Consoles:** Manage Faculty (with interactive weekly availability slot matrix), Subjects, Classrooms, and Student Groups persisted in MongoDB.
- **Protected Admin Access:** JWT authentication with bcrypt password hashing and Zod schema validation.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, Lucide React, Recharts, jsPDF + jspdf-autotable, SheetJS (`xlsx`) |
| **Backend** | Node.js (v22 LTS), Express.js, Mongoose ODM, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `zod`, `helmet`, `cors` |
| **Database** | MongoDB 7 (Docker / Colima) |
| **Scheduling Engine** | Python 3, FastAPI, Uvicorn, Pydantic, Pytest |

---

## System Architecture

```
+-------------------------------------------------------------------+
|                   Frontend (React + Vite :5173)                   |
|  Login | Dashboard | Timetable Studio | Conflict Center | CRUD    |
+---------------------------------+---------------------------------+
                                  | REST API (JWT Bearer, JSON)
                                  v
+-------------------------------------------------------------------+
|               Backend Gateway (Node.js + Express :5001)           |
|  Auth | Zod Validation | Mongoose ODM | Activity & Agent Telemetry|
+----------------+--------------------------------+-----------------+
                 |                                | HTTP / JSON
                 v                                v
+-------------------------------+  +--------------------------------+
|     MongoDB 7 (:27017)        |  |  Scheduling Engine (FastAPI    |
|  users, faculties, subjects,  |  |  :8001)                        |
|  classrooms, studentgroups,   |  |  Requirement Analyzer          |
|  timetables, activitylogs,    |  |  CSP + Local Search Scheduler  |
|  agentstatuses                |  |  Conflict Detector & Resolver  |
+-------------------------------+  +--------------------------------+
```

See [documentation/ARCHITECTURE_AND_ROADMAP.md](documentation/ARCHITECTURE_AND_ROADMAP.md) for the complete architecture breakdown.

---

## Project Folder Structure

```text
CampusFlow/
├── frontend/                   # React + Vite + Tailwind CSS application
│   ├── src/
│   │   ├── api/                # REST client with JWT support
│   │   ├── components/         # Layout, ConfirmDialog, AgentMonitoringPanel, ActivityFeed
│   │   ├── context/            # AuthContext, ToastContext
│   │   ├── pages/              # Dashboard, Timetable, Conflicts, Management, Login
│   │   └── utils/              # PDF and Excel timetable exporters
│   ├── package.json
│   └── package-lock.json
├── backend/                    # Node.js + Express + Mongoose API server
│   ├── src/
│   │   ├── config/             # Environment and MongoDB connection
│   │   ├── middleware/         # JWT guard and error handler
│   │   ├── models/             # 8 Mongoose schemas
│   │   ├── routes/             # Auth, Academic CRUD, Timetable & Agent routes
│   │   ├── services/           # FastAPI client, activity logger, seed service
│   │   └── scripts/            # CLI database seed script
│   ├── package.json
│   └── package-lock.json
├── scheduling-engine/          # Python + FastAPI constraint engine
│   ├── app/
│   │   ├── agents/             # Requirement Analyzer, Scheduler, Conflict Detector & Resolver
│   │   ├── main.py             # FastAPI endpoints
│   │   └── schemas.py          # Pydantic v2 models
│   ├── tests/                  # Pytest unit & API test suite
│   └── requirements.txt
├── database/                   # Docker Compose & MongoDB setup guide
├── documentation/              # Architecture, DB Schema, API Docs, Algorithm & Install guides
├── screenshots/                # Application UI screenshots
├── .env.example                # Environment variable template
├── .gitignore                  # Git exclusion rules
├── LICENSE                     # MIT License
└── README.md                   # Project documentation
```

---

## Installation Instructions (macOS)

### Prerequisites
- macOS with [Homebrew](https://brew.sh/)
- Node.js 22 LTS (`brew install node@22`)
- Python 3.10+ (`python3 --version`)
- Docker & Colima (`brew install colima docker`) or MongoDB 7

### 1. Clone the Repository
```bash
git clone https://github.com/<your-username>/CampusFlow.git
cd CampusFlow
```

### 2. Database Setup (MongoDB 7 via Colima/Docker on macOS)
```bash
colima start --profile campusflow --arch aarch64 --vm-type vz --cpu 2 --memory 2
docker context use colima-campusflow
docker run -d --name campusflow-mongo --restart unless-stopped \
  -p 27017:27017 -e MONGO_INITDB_DATABASE=campusflow \
  -v campusflow_mongo_data:/data/db mongo:7
```

### 3. Environment Configuration
Create `backend/.env` from the provided template:
```bash
cp .env.example backend/.env
```
Edit `backend/.env` and replace `JWT_SECRET` with a secure random string before deploying.

### 4. How to Run Python Scheduling Engine (Port `8001`)
```bash
cd scheduling-engine
python3 -m pip install -r requirements.txt
PYTHONPATH=. python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```
Run engine unit tests:
```bash
PYTHONPATH=. python3 -m pytest -v
```

### 5. How to Run Backend (Port `5001`)
Open a new terminal in the project root:
```bash
cd backend
npm install
npm run seed
npm start
```

### 6. How to Run Frontend (Port `5173`)
Open a third terminal in the project root:
```bash
cd frontend
npm install
npm run dev
```
Access the web application at **http://localhost:5173**.

---

## Sample Admin Login Instructions

After running `npm run seed` (or starting the backend, which seeds automatically when empty), sign in on `http://localhost:5173`:

- **Email:** `admin@campusflow.edu`
- **Password:** `Admin@123`

The seeded dataset includes **4 faculty members**, **6 subject allocations** (`MCA101`–`MCA106`), **2 classrooms** (`LH-301`, `CS-LAB-1`), and **2 student groups** (`MCA-A`, `MCA-B`) across Monday–Friday (`09:00-16:00`).

---

## API Documentation

Full endpoint specifications are available in [documentation/API_DOCS.md](documentation/API_DOCS.md).

| Area | Key Endpoints |
| :--- | :--- |
| **Auth** | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/register` |
| **Dashboard & Telemetry** | `GET /api/dashboard/overview`, `GET /api/agents/status`, `GET /api/activity` |
| **Academic CRUD** | `/api/faculty`, `/api/subjects`, `/api/classrooms`, `/api/groups` |
| **Scheduling Pipeline** | `POST /api/timetables/analyze`, `POST /api/timetables/generate`, `POST /api/timetables/:id/approve` |
| **Conflict Management** | `POST /api/timetables/:id/detect-conflicts`, `POST /api/timetables/:id/resolve-conflicts`, `POST /api/timetables/:id/apply-resolution` |

---

## Screenshots

### Administrator Login
![CampusFlow Login](screenshots/login.png)

### Executive Command Dashboard & Analytics
![CampusFlow Dashboard](screenshots/dashboard.png)

### Timetable Studio (Monday–Friday Grid)
![CampusFlow Timetable Studio](screenshots/timetable-studio.png)

### Conflict Detection & Resolution Center
![CampusFlow Conflict Center](screenshots/conflict-center.png)

### Faculty & Availability Management
![CampusFlow Faculty Management](screenshots/faculty-management.png)

---

## Additional Documentation

- [System Architecture & Roadmap](documentation/ARCHITECTURE_AND_ROADMAP.md)
- [Database Schema Documentation](documentation/DATABASE_SCHEMA.md)
- [API Endpoint Documentation](documentation/API_DOCS.md)
- [Scheduling, Conflict Detection & Resolution Algorithms](documentation/SCHEDULING_ALGORITHM.md)
- [Installation & Execution Guide](documentation/INSTALLATION_GUIDE.md)
- [Academic Project Report PDF](CampusFlow-Project-Documentation.pdf)

---

## Future Enhancements

- Multi-campus / multi-department federated scheduling with shared auditoriums.
- Student and faculty read-only self-service portals with `.ics` calendar feeds.
- Automated substitute-faculty recommendation for sudden leaves.
- Optional LLM natural-language constraint assistant layered atop the deterministic CSP core.

---

## Academic Project Information

- **Project Title:** CampusFlow — AI-Powered College Timetable Management System
- **Category:** B.Tech Computer Science & Engineering (CSE) Minor Project
- **Core Competencies Demonstrated:** Full-Stack Web Engineering (MERN + Vite), Microservice Integration (Node.js + Python FastAPI), Database Modeling (MongoDB), Constraint Satisfaction & Local Search Optimization, and Automated Conflict Resolution.
- **License:** [MIT License](LICENSE)
