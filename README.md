# ClinicFlow AI – Intelligent Clinic Assistant

> *"Smarter Appointments. Better Patient Preparation. Connected Healthcare."*

ClinicFlow AI is a full-stack single-clinic healthcare management application featuring role-based Patient, Doctor, and Administrator portals, deterministic pre-visit emergency screening, structured doctor-ready symptom summaries, and a tool-using **ClinicFlow Assistant** powered by Gemini (`gemini-3.5-flash-lite`).

---

## Architecture Overview

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide React icons.
- **Backend**: Node.js + Express + TypeScript (`server.ts`, modular repositories, services, and RBAC middleware).
- **AI Agent**: `@google/genai` Interactions API (`ai.interactions.create`) with 10 server-executed tools (`search_doctors`, `get_doctor_details`, `check_availability`, `book_appointment`, `get_patient_appointments`, `reschedule_appointment`, `cancel_appointment`, `collect_symptoms`, `generate_doctor_summary`, `check_emergency_signs`).
- **Database**: PostgreSQL (`pg` + `src/db/schema.sql`) with UUID primary keys, partial unique index double-booking prevention, and a cleanly separated synthetic preview adapter (`DemoRepository`).
- **Timezone**: All clinic schedules and time slots operate in `Asia/Kolkata` (IST).

---

## Synthetic Demo Accounts (Preview / Seeded Mode)

Password for all synthetic accounts: **`ClinicFlow@2026`**

| Role | Name | Email |
| :--- | :--- | :--- |
| Patient | Aarav Mehta | `aarav.mehta@patient.demo` |
| Patient | Sneha Kulkarni | `sneha.kulkarni@patient.demo` |
| Doctor (General Physician) | Dr. Amit Sharma | `amit.sharma@clinicflow.demo` |
| Doctor (Dermatologist) | Dr. Priya Patil | `priya.patil@clinicflow.demo` |
| Doctor (Dentist) | Dr. Rahul Deshmukh | `rahul.deshmukh@clinicflow.demo` |
| Administrator | Clinic Operations Admin | `admin@clinicflow.demo` |

---

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`):
   - `GEMINI_API_KEY`: Your Gemini API key (server-side only).
   - `GEMINI_MODEL`: Defaults to `gemini-3.5-flash-lite`.
   - `DATABASE_URL`: PostgreSQL connection string (optional when `USE_DEMO_DATA="true"` for preview).
   - `SESSION_SECRET`: Required in production; use a cryptographically random value of at least 32 characters.
   - `DB_SSL`: Set to `true` for AWS RDS connections. Certificate verification remains enabled.
   - `DB_SSL_CA`: Optional path to the AWS RDS CA bundle when an explicit CA is required.
   - `USE_DEMO_DATA`: `"true"` for synthetic preview mode when `DATABASE_URL` is omitted.
3. Run development server:
   ```bash
   npm run dev
   ```
4. Run automated tests and type checks:
   ```bash
   npm run lint
   npm test
   ```

---

## Production Build & AWS EC2 / RDS PostgreSQL Deployment

ClinicFlow AI can be deployed on **AWS EC2** + **Amazon RDS (PostgreSQL)**. Complete the production security and deployment checklist before exposing it publicly:

1. Provision an **Amazon RDS PostgreSQL** instance and copy its connection string:
   ```bash
   DATABASE_URL="postgresql://<user>:<password>@<rds-endpoint>:5432/clinicflow"
   DB_SSL="true"
   DB_SSL_CA="/etc/ssl/certs/global-bundle.pem" # only if using an explicitly downloaded RDS CA bundle
   DB_POOL_MAX="5"
   USE_DEMO_DATA="false"
   NODE_ENV="production"
   GEMINI_API_KEY="<your-gemini-key>"
   GEMINI_MODEL="gemini-3.5-flash-lite"
   SESSION_SECRET="<strong-random-32-byte-secret>"
   ```
2. Build frontend & backend bundle:
   ```bash
   npm run build
   ```
3. Start the production server on port `3000`:
   ```bash
   npm start
   ```
4. Verify deployment health:
   ```bash
   curl http://localhost:3000/api/health
   ```
   Schema migrations (`src/db/schema.sql`) run idempotently on startup when `DATABASE_URL` is configured. If `NODE_ENV=production` and `DATABASE_URL` is missing without `USE_DEMO_DATA=true`, the server explicitly reports `DATABASE_CONFIGURATION_ERROR` rather than silently falling back to mock data.


### Production readiness notes

- Never commit `.env`, API keys, database passwords, or session secrets.
- Production requires `SESSION_SECRET` (at least 32 characters); the development fallback is disabled in production.
- PostgreSQL TLS certificate verification is enabled when `DB_SSL=true`; configure `DB_SSL_CA` if your runtime needs an explicit RDS CA bundle.
- The current logout token-revocation list is process-local. Before running multiple application instances or requiring logout revocation to survive restarts, move session revocation to a shared persistent store.
- Use synthetic data for demonstrations. Do not load real patient/medical records until privacy, security, retention, and applicable regulatory requirements have been reviewed.
