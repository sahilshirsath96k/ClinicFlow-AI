# ClinicFlow AI

**An AI-powered clinic management and patient-assistance platform**

ClinicFlow AI is a web-based clinic assistant designed to support a single clinic with patient access, doctor discovery, appointment booking, structured symptom intake, and AI-assisted clinical summaries. It combines a role-based web application with a PostgreSQL data layer and a Google Gemini-powered assistant.

> **Project status:** The current deployment uses one Amazon EC2 application server. An Application Load Balancer (ALB) is a planned scaling enhancement and is not part of the currently deployed request path.

<p align="center">
  <img src="https://img.shields.io/badge/Status-Active%20Development-brightgreen" alt="Project status">
  <img src="https://img.shields.io/badge/Backend-Node.js%20%2B%20TypeScript-blue" alt="Backend">
  <img src="https://img.shields.io/badge/Frontend-React%20%2B%20Vite-646CFF" alt="Frontend">
  <img src="https://img.shields.io/badge/Database-PostgreSQL-4169E1" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Cloud-AWS-orange" alt="AWS">
</p>

---

## Table of contents

- [Overview](#overview)
- [Key capabilities](#key-capabilities)
- [User roles](#user-roles)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [Application workflows](#application-workflows)
- [Database design](#database-design)
- [Deployment architecture](#deployment-architecture)
- [CI/CD pipeline](#cicd-pipeline)
- [Local development](#local-development)
- [Environment configuration](#environment-configuration)
- [Testing and quality checks](#testing-and-quality-checks)
- [Monitoring and cost awareness](#monitoring-and-cost-awareness)
- [Security considerations](#security-considerations)
- [Roadmap](#roadmap)
- [Project structure](#project-structure)
- [Disclaimer](#disclaimer)

## Overview

ClinicFlow AI aims to simplify common clinic interactions through one application:

- Patients can create an account, sign in, find doctors, and manage appointment-related interactions.
- Doctors can review relevant patient information and consultation context.
- Administrators can manage clinic operations and user access.
- Patients can describe symptoms through a guided intake experience.
- The AI assistant can help organize patient-provided information and produce a structured summary for clinician review.

The application is designed around a PostgreSQL-backed data model. The Express API provides application services, while the React frontend delivers the user interface. The Gemini integration supports AI-assisted interactions.

## Key capabilities

| Capability | Description |
|---|---|
| Authentication | Account registration and login with role-aware access |
| Role-based portals | Separate experiences for administrators, doctors, and patients |
| Doctor discovery | Browse available doctors and relevant profile information |
| Appointment management | Work with doctor availability and appointment records |
| Symptom intake | Collect symptom descriptions and related patient responses |
| AI assistant | Support patient conversations and structured information gathering |
| Doctor summaries | Prepare patient information in a concise format for clinician review |
| Audit trail | Store application audit events |
| Persistent storage | PostgreSQL database for application records |

Feature availability can evolve as the project is developed. The deployed application and current source code are the source of truth for implementation details.

## User roles

- **Patient:** accesses the patient portal, discovers doctors, interacts with the assistant, and provides symptom information.
- **Doctor:** accesses doctor-facing functionality and reviews patient and consultation information.
- **Administrator:** manages clinic-level application operations and user access.

Authorization must be enforced by the backend API, not only by hiding frontend navigation elements.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| Runtime / package manager | Bun |
| AI integration | Google Gemini through `@google/genai` |
| Database | Amazon RDS for PostgreSQL |
| Authentication support | Session-based authentication and password hashing with `bcryptjs` |
| Containerization | Docker |
| Container registry | Amazon Elastic Container Registry (ECR) |
| Compute | Amazon EC2 |
| Web server / reverse proxy | Nginx |
| TLS | Let's Encrypt / Certbot |
| DNS | DuckDNS |
| CI/CD | Jenkins |
| Monitoring and alerts | Amazon CloudWatch and Amazon SNS |
| Automated tests | Vitest |

## System architecture

The diagram below describes the current logical architecture. The browser reaches the public HTTPS endpoint, Nginx forwards requests to the application container, and the backend communicates with PostgreSQL and the Gemini API.

```mermaid
flowchart TB
    U[Patient / Doctor / Administrator]
    B[Web Browser]
    DNS[DuckDNS DNS]
    TLS[HTTPS - Let's Encrypt certificate]
    NG[Nginx Reverse Proxy]
    APP[ClinicFlow AI Container<br/>React frontend + Express API]
    AUTH[Authentication and RBAC]
    API[Application API]
    DB[(Amazon RDS<br/>PostgreSQL)]
    AI[Google Gemini API]

    U --> B
    B --> DNS
    DNS --> TLS
    TLS --> NG
    NG --> APP
    APP --> AUTH
    APP --> API
    API --> DB
    API --> AI
```

### Request path

1. A user opens the ClinicFlow AI website in a browser.
2. DNS resolves the domain to the EC2 public endpoint.
3. HTTPS traffic terminates at Nginx using the Let's Encrypt certificate.
4. Nginx reverse-proxies application traffic to the Docker-hosted application.
5. The Express API applies authentication, authorization, and application logic.
6. PostgreSQL stores and retrieves persistent application records.
7. AI-related requests are sent to the Google Gemini API when required.

## Application workflows

### Patient appointment and symptom-intake workflow

```mermaid
flowchart TD
    A[Patient opens ClinicFlow AI] --> B[Register or sign in]
    B --> C[Patient portal]
    C --> D{Choose an action}
    D --> E[Find doctors]
    E --> F[View doctor profile and availability]
    F --> G[Select an available slot]
    G --> H[Submit appointment request]
    H --> I[(Appointment stored in PostgreSQL)]
    D --> J[Open AI assistant]
    J --> K[Answer symptom-intake questions]
    K --> L[AI-assisted organization of responses]
    L --> M[Structured patient summary]
    M --> N[(Summary and related records stored)]
    N --> O[Doctor reviews information]
```

### AI-assisted information flow

```mermaid
sequenceDiagram
    actor Patient
    participant UI as React application
    participant API as Express API
    participant AI as Google Gemini API
    participant DB as PostgreSQL

    Patient->>UI: Submit symptom information
    UI->>API: Authenticated API request
    API->>DB: Retrieve relevant patient context
    DB-->>API: Authorized patient data
    API->>AI: Send permitted context and prompt
    AI-->>API: AI-generated response / structured summary
    API->>DB: Persist applicable records
    API-->>UI: Return response
    UI-->>Patient: Display assistant response
```

AI-generated content is intended to support information gathering and clinician review. It must not be treated as a confirmed diagnosis or a substitute for professional medical judgment.

## Database design

The application uses PostgreSQL for relational and transactional data. The principal tables include:

| Table | Purpose |
|---|---|
| `users` | Login identities, account details, and roles |
| `patients` | Patient profile information |
| `doctors` | Doctor profile and professional information |
| `doctor_slots` | Doctor availability slots |
| `appointments` | Appointment records |
| `symptoms` | Patient symptom-intake records |
| `patient_summaries` | Structured patient summaries |
| `consultation_notes` | Consultation-related notes |
| `audit_logs` | Auditable application events |

### Entity relationship overview

The diagram is a conceptual overview. Exact columns, cardinalities, and foreign-key constraints should be verified against the current database schema before using it as a migration specification.

```mermaid
erDiagram
    USERS ||--o| PATIENTS : has
    USERS ||--o| DOCTORS : has
    DOCTORS ||--o{ DOCTOR_SLOTS : publishes
    PATIENTS ||--o{ APPOINTMENTS : books
    DOCTORS ||--o{ APPOINTMENTS : receives
    PATIENTS ||--o{ SYMPTOMS : reports
    PATIENTS ||--o{ PATIENT_SUMMARIES : has
    PATIENTS ||--o{ CONSULTATION_NOTES : has
    DOCTORS ||--o{ CONSULTATION_NOTES : writes
    USERS ||--o{ AUDIT_LOGS : generates
```

## Deployment architecture

### Current AWS deployment

The current production topology is intentionally simple: one EC2 instance runs the application container behind Nginx, while the relational database is hosted by Amazon RDS.

```mermaid
flowchart TB
    Internet((Internet))
    DNS[DuckDNS domain]
    subgraph AWS["AWS - ap-south-1 (Mumbai)"]
        subgraph EC2["Amazon EC2 application server"]
            NGINX[Nginx<br/>HTTPS termination and reverse proxy]
            DOCKER[Docker]
            APP[ClinicFlow AI container<br/>Application listens on port 3000]
            NGINX --> DOCKER --> APP
        end
        RDS[(Amazon RDS for PostgreSQL)]
        CW[Amazon CloudWatch<br/>Metrics and alarms]
        SNS[Amazon SNS<br/>Email notifications]
        CW --> SNS
    end
    GEMINI[Google Gemini API]

    Internet --> DNS --> NGINX
    APP --> RDS
    APP --> GEMINI
```

**Current deployment notes**

- AWS Region: `ap-south-1` (Asia Pacific - Mumbai).
- The application is hosted on a single EC2 instance.
- Docker runs the ClinicFlow AI application container.
- Nginx handles public web traffic and reverse-proxies to the application.
- Amazon RDS for PostgreSQL stores persistent data.
- Let's Encrypt provides the HTTPS certificate.
- CloudWatch monitors selected EC2 and RDS metrics.
- SNS delivers configured alarm notifications by email.

### Planned load-balancer enhancement

An Application Load Balancer is a future enhancement. To gain meaningful application-level distribution and instance-level resilience, the target design should use at least two healthy application targets, preferably across multiple Availability Zones, subject to cost and database connection capacity.

```mermaid
flowchart TB
    CLIENT[Users]
    ALB[Application Load Balancer<br/>HTTPS listener]
    subgraph VPC["VPC"]
        subgraph AZA["Availability Zone A"]
            APP1[EC2 / ClinicFlow app target 1]
        end
        subgraph AZB["Availability Zone B"]
            APP2[EC2 / ClinicFlow app target 2]
        end
        DB[(Amazon RDS PostgreSQL)]
    end
    CLIENT --> ALB
    ALB --> APP1
    ALB --> APP2
    APP1 --> DB
    APP2 --> DB
```

> **Important:** The planned diagram is not the current deployment. A load balancer in front of only one EC2 target does not provide instance redundancy or additional application compute capacity. Before adding multiple application instances, verify session handling, shared state, health checks, database connection limits, and secret/configuration consistency.

## CI/CD pipeline

Jenkins is used to automate build, validation, image publishing, and deployment. The pipeline should only deploy an image after the configured quality checks succeed.

```mermaid
flowchart TD
    DEV[Developer changes code]
    GIT[Git commit and push to GitHub]
    JENKINS[Jenkins pipeline]
    CHECK[Install dependencies and run checks]
    TEST[Run automated tests]
    BUILD[Build frontend and backend]
    IMAGE[Build Docker image]
    ECR[Push versioned image to Amazon ECR]
    DEPLOY[Deploy image to EC2]
    NGINX[Nginx routes traffic to application]
    HEALTH[Verify /api/health]
    LIVE[Updated ClinicFlow AI]

    DEV --> GIT --> JENKINS --> CHECK --> TEST --> BUILD --> IMAGE --> ECR --> DEPLOY --> NGINX --> HEALTH --> LIVE
```

### Pipeline stages

1. **Source:** retrieve the latest project source from GitHub.
2. **Validation:** install dependencies and run TypeScript checks.
3. **Testing:** execute the Vitest test suite.
4. **Build:** compile the frontend and backend production artifacts.
5. **Containerize:** build a Docker image with a versioned tag.
6. **Publish:** authenticate to ECR and push the image.
7. **Deploy:** pull and run the selected image on EC2.
8. **Verify:** check the application health endpoint and confirm the deployment is healthy.

The exact deployment mechanism and rollback behavior are defined by the repository's current `Jenkinsfile`; this overview is the intended pipeline flow.

## Local development

### Prerequisites

- Git
- Bun (use the version specified by the project environment)
- PostgreSQL database accessible from the development machine
- Google Gemini API key for AI functionality
- Docker (optional for local container testing)

### Clone the repository

```bash
git clone https://github.com/<YOUR_GITHUB_USERNAME>/ClinicFlow-AI.git
cd ClinicFlow-AI
```

### Install dependencies

```bash
bun install
```

### Configure environment variables

Create a local `.env` file in the project root. Do not commit this file.

```dotenv
PORT=3000
DATABASE_URL=postgresql://<DB_USER>:<DB_PASSWORD>@<DB_HOST>:5432/<DB_NAME>
GEMINI_API_KEY=<YOUR_GEMINI_API_KEY>
SESSION_SECRET=<A_LONG_RANDOM_SECRET>
```

Add other environment settings only when required by the current application configuration. For an RDS database that requires certificate verification, configure the appropriate CA bundle and TLS settings according to the deployed environment.

### Run the application

```bash
bun run dev
```

Open the local URL printed by the development server.

### Available project scripts

| Command | Purpose |
|---|---|
| `bun run dev` | Start the development server |
| `bun run lint` | Run TypeScript type checking |
| `bun run test` | Run the Vitest test suite |
| `bun run build` | Build production frontend and backend output |
| `bun run start` | Start the production server from the build output |

Run the scripts available in the current `package.json`; this table reflects the project's documented scripts and may change as the repository evolves.

## Environment configuration

| Variable | Purpose | Required |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `GEMINI_API_KEY` | Google Gemini API authentication | Required for AI features |
| `SESSION_SECRET` | Session signing secret | Yes in production |
| `PORT` | HTTP port used by the application | Optional; application default applies |

Never commit real credentials, database URLs, private keys, certificates, session secrets, or `.env` files. Use protected Jenkins credentials and secure server-side configuration for deployment.

## Testing and quality checks

Before committing or deploying a change, run:

```bash
bun run lint
bun run test
bun run build
```

The project includes automated tests for core application behavior. Extend the test suite when adding API routes, authorization rules, database operations, or AI workflows.

## Monitoring and cost awareness

The production environment uses:

- **CloudWatch EC2 CPU alarm:** monitors high CPU utilization on the application instance.
- **CloudWatch RDS free-storage alarm:** warns when available database storage falls below the configured threshold.
- **SNS:** sends configured alarm notifications by email.
- **AWS Budgets:** monthly cost budget and spending alerts to help track AWS costs.

CloudWatch alarms and AWS Budgets provide visibility and notifications; they do not automatically scale or stop resources unless a separate automation is configured.

## Security considerations

- Enforce authorization on the backend for every protected operation.
- Store passwords using a suitable password-hashing algorithm; never store plaintext passwords.
- Use HTTPS for public access.
- Keep database access restricted to trusted application resources.
- Do not expose database credentials or AI API keys in frontend code.
- Keep secrets out of Git history and container images.
- Use least-privilege IAM policies for deployment and runtime roles.
- Keep audit records for security-relevant application events.
- Avoid using real patient information in development, screenshots, demos, or public issue reports.
- Review session-cookie settings and proxy configuration when changing the HTTPS deployment.

## Roadmap

Potential future improvements include:

- Add an Application Load Balancer when the application is ready for multiple healthy targets.
- Add a second application instance across another Availability Zone for resilience.
- Add load and performance testing before increasing production traffic.
- Add memory and disk monitoring through the CloudWatch Agent where useful.
- Improve deployment health checks and documented rollback procedures.
- Add secure document storage if patient document upload becomes a supported feature.
- Expand automated tests for authorization, concurrent booking, and failure handling.

## Project structure

A simplified view of the repository:

```text
ClinicFlow-AI/
├── src/
│   ├── components/       # Shared UI components
│   ├── pages/            # Application pages
│   ├── db/               # Database schema and migrations
│   └── server/           # API routes and server-side services
├── docs/
│   ├── ARCHITECTURE.md
│   └── diagrams/
├── public/               # Static public assets
├── Dockerfile
├── Jenkinsfile
├── package.json
├── vite.config.ts
└── README.md
```

This is a documentation-level overview; consult the repository tree for the exact current file layout.

## Disclaimer

ClinicFlow AI is a software project intended to support clinic workflows and organize patient-provided information. AI-generated outputs can be incomplete or incorrect. They are not a medical diagnosis, treatment recommendation, or replacement for a qualified healthcare professional. Clinical decisions must remain with appropriately qualified clinicians.
