# ClinicFlow AI — Architecture

This document supplements the root README with the system's logical architecture, user workflows, database overview, deployment topology, and delivery pipeline.

## Current-state architecture

```mermaid
flowchart TB
    User[Patient / Doctor / Administrator]
    Browser[Browser - React UI]
    DNS[DuckDNS]
    HTTPS[HTTPS - Let's Encrypt]
    Proxy[Nginx reverse proxy]
    Container[Docker application container]
    Express[Express API]
    PostgreSQL[(Amazon RDS PostgreSQL)]
    Gemini[Google Gemini API]

    User --> Browser --> DNS --> HTTPS --> Proxy --> Container
    Container --> Express
    Express --> PostgreSQL
    Express --> Gemini
```

## Patient journey

```mermaid
flowchart TD
    Start([Start]) --> Auth[Register / Sign in]
    Auth --> Portal[Patient portal]
    Portal --> Choice{Select feature}
    Choice --> Doctors[Find doctors]
    Doctors --> Slots[Review doctor availability]
    Slots --> Book[Request appointment]
    Book --> Store[(PostgreSQL)]
    Choice --> Intake[AI assistant / symptom intake]
    Intake --> Questions[Collect patient responses]
    Questions --> Assist[AI-assisted response and summary]
    Assist --> Summary[(Persist applicable summary)]
    Summary --> Review[Clinician review]
```

## Deployment and operations

```mermaid
flowchart TB
    Internet((Internet))
    Domain[ClinicFlow domain]
    subgraph AWS["AWS ap-south-1"]
        subgraph Host["EC2 host"]
            Nginx[Nginx TLS and reverse proxy]
            Docker[Docker runtime]
            App[ClinicFlow container]
            Nginx --> Docker --> App
        end
        RDS[(RDS PostgreSQL)]
        CloudWatch[CloudWatch alarms]
        SNS[SNS email notifications]
        CloudWatch --> SNS
    end
    Gemini[Google Gemini API]
    Internet --> Domain --> Nginx
    App --> RDS
    App --> Gemini
```

## CI/CD

```mermaid
flowchart LR
    GitHub[GitHub] --> Jenkins[Jenkins]
    Jenkins --> Quality[Type check / tests / build]
    Quality --> Docker[Build Docker image]
    Docker --> ECR[Amazon ECR]
    ECR --> EC2[Deploy to EC2]
    EC2 --> Verify[Health check]
    Verify --> Running[Running application]
```

## Future high-availability direction

The ALB is not part of the current production request path. A future multi-instance design can route traffic to at least two healthy application targets. That design should account for shared session state, persistent data, health checks, secrets, and database connection capacity.

```mermaid
flowchart TB
    Client[Clients] --> ALB[Application Load Balancer]
    subgraph VPC["VPC"]
        TargetA[Application target A]
        TargetB[Application target B]
        DB[(RDS PostgreSQL)]
    end
    ALB --> TargetA
    ALB --> TargetB
    TargetA --> DB
    TargetB --> DB
```

## Data entities

The current principal PostgreSQL tables are `users`, `patients`, `doctors`, `doctor_slots`, `appointments`, `symptoms`, `patient_summaries`, `consultation_notes`, and `audit_logs`. The following is a conceptual relationship map, not a replacement for the authoritative SQL schema.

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
