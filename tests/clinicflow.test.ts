import { beforeEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import express from 'express';
import { DemoRepository } from '../src/server/repositories/demoRepository';
import { setRepositoryForTesting } from '../src/server/repositories/index';
import { apiRouter } from '../src/server/routes/api';
import { executeAgentTool } from '../src/server/services/agentTools';
import { evaluateEmergencySigns } from '../src/server/services/safetyService';
import { MANDATORY_SUMMARY_DISCLAIMER } from '../src/server/services/summaryService';
import { DEMO_PASSWORD_PLAINTEXT } from '../src/db/seedData';

async function startTestServer(): Promise<{ server: Server; baseUrl: string }> {
  const app = express();
  app.use(express.json());
  app.use('/api', apiRouter);
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function jsonReq(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('ClinicFlow AI Full-Stack Verification Suite', () => {
  let repo: DemoRepository;
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    repo = new DemoRepository();
    setRepositoryForTesting(repo);
    const started = await startTestServer();
    server = started.server;
    baseUrl = started.baseUrl;
    return () => {
      server.close();
    };
  });

  it('health endpoint reports healthy status and Asia/Kolkata timezone', async () => {
    const { status, data } = await jsonReq(baseUrl, '/api/health');
    expect(status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.timezone).toBe('Asia/Kolkata');
  });

  it('registers a patient, rejects duplicate email, and authenticates credentials', async () => {
    const reg = await jsonReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Tara Deshpande',
        email: 'tara@example.com',
        password: 'Password123!',
        phone: '+91 98200 55555',
        dateOfBirth: '1993-05-12',
      },
    });
    expect(reg.status).toBe(201);
    expect(reg.data.user.role).toBe('patient');
    expect(reg.data.token).toBeTruthy();

    const dup = await jsonReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Tara Clone',
        email: 'tara@example.com',
        password: 'Password123!',
        phone: '+91 98200 55555',
        dateOfBirth: '1993-05-12',
      },
    });
    expect(dup.status).toBe(409);

    const badLogin = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'tara@example.com', password: 'WrongPassword' },
    });
    expect(badLogin.status).toBe(401);

    const okLogin = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'tara@example.com', password: 'Password123!' },
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.data.user.email).toBe('tara@example.com');
  });

  it('enforces authorization and role isolation', async () => {
    const unauth = await jsonReq(baseUrl, '/api/appointments');
    expect(unauth.status).toBe(401);

    const patientLogin = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'aarav.mehta@patient.demo', password: DEMO_PASSWORD_PLAINTEXT },
    });
    const adminAttempt = await jsonReq(baseUrl, '/api/admin/dashboard', {
      token: patientLogin.data.token,
    });
    expect(adminAttempt.status).toBe(403);
  });

  it('searches doctors, checks slots, books atomically, prevents double booking, reschedules, and releases cancelled slot', async () => {
    const docsRes = await jsonReq(baseUrl, '/api/doctors?specialization=General');
    expect(docsRes.status).toBe(200);
    const drAmit = docsRes.data.doctors[0];
    expect(drAmit.fullName).toBe('Dr. Amit Sharma');

    const slotsRes = await jsonReq(baseUrl, `/api/doctors/${drAmit.id}/slots?available=true`);
    expect(slotsRes.status).toBe(200);
    expect(slotsRes.data.slots.length).toBeGreaterThanOrEqual(2);
    const slotA = slotsRes.data.slots[0];
    const slotB = slotsRes.data.slots[1];

    const p1 = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'sneha.kulkarni@patient.demo', password: DEMO_PASSWORD_PLAINTEXT },
    });
    const p2 = await jsonReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'vikram.joshi@patient.demo', password: DEMO_PASSWORD_PLAINTEXT },
    });

    // Patient 1 books slotA
    const book1 = await jsonReq(baseUrl, '/api/appointments', {
      method: 'POST',
      token: p1.data.token,
      body: { doctorId: drAmit.id, slotId: slotA.id },
    });
    expect(book1.status).toBe(201);
    const apptId = book1.data.appointment.id;

    // Patient 2 tries double-booking slotA -> 409 Conflict
    const doubleBook = await jsonReq(baseUrl, '/api/appointments', {
      method: 'POST',
      token: p2.data.token,
      body: { doctorId: drAmit.id, slotId: slotA.id },
    });
    expect(doubleBook.status).toBe(409);

    // Patient 2 cannot cancel Patient 1's appointment -> 403 Forbidden
    const stealCancel = await jsonReq(baseUrl, `/api/appointments/${apptId}/cancel`, {
      method: 'PATCH',
      token: p2.data.token,
    });
    expect(stealCancel.status).toBe(403);

    // Patient 1 reschedules to slotB -> slotA becomes available again
    const resched = await jsonReq(baseUrl, `/api/appointments/${apptId}/reschedule`, {
      method: 'PATCH',
      token: p1.data.token,
      body: { newSlotId: slotB.id },
    });
    expect(resched.status).toBe(200);
    expect(resched.data.appointment.status).toBe('rescheduled');

    // Patient 1 cancels -> slotB released
    const cancel = await jsonReq(baseUrl, `/api/appointments/${apptId}/cancel`, {
      method: 'PATCH',
      token: p1.data.token,
    });
    expect(cancel.status).toBe(200);
    expect(cancel.data.appointment.status).toBe('cancelled');

    // Patient 2 can now book slotB
    const bookReleased = await jsonReq(baseUrl, '/api/appointments', {
      method: 'POST',
      token: p2.data.token,
      body: { doctorId: drAmit.id, slotId: slotB.id },
    });
    expect(bookReleased.status).toBe(201);
  });

  it(
    'collects symptoms, generates structured summary, enforces doctor assignment permissions, and allows review',
    async () => {
      const pLogin = await jsonReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'rohan.verma@patient.demo', password: DEMO_PASSWORD_PLAINTEXT },
      });
      const appts = await jsonReq(baseUrl, '/api/appointments', { token: pLogin.data.token });
      const rohanAppt = appts.data.appointments[0];

      const symRes = await jsonReq(baseUrl, '/api/symptoms', {
        method: 'POST',
        token: pLogin.data.token,
        body: {
          appointmentId: rohanAppt.id,
          mainSymptoms: 'Persistent dry cough',
          description: 'Dry cough mostly at night without fever.',
          duration: '4 days',
          severity: 'Moderate',
        },
      });
      expect(symRes.status).toBe(201);
      expect(symRes.data.emergencyAlert).toBeNull();

      // Unassigned doctor (Dr. Priya Patil) cannot view Rohan's summary (assigned to Dr. Amit Sharma)
      const priyaLogin = await jsonReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'priya.patil@clinicflow.demo', password: DEMO_PASSWORD_PLAINTEXT },
      });
      const forbiddenSum = await jsonReq(baseUrl, `/api/summaries/${rohanAppt.id}`, {
        token: priyaLogin.data.token,
      });
      expect(forbiddenSum.status).toBe(403);

      // Assigned doctor (Dr. Amit Sharma) can view and review summary
      const amitLogin = await jsonReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email: 'amit.sharma@clinicflow.demo', password: DEMO_PASSWORD_PLAINTEXT },
      });
      const sumRes = await jsonReq(baseUrl, `/api/summaries/${rohanAppt.id}`, {
        token: amitLogin.data.token,
      });
      expect(sumRes.status).toBe(200);
      expect(sumRes.data.summary.summaryContent.disclaimer).toBe(MANDATORY_SUMMARY_DISCLAIMER);
      expect(sumRes.data.summary.summaryContent.relevantHistory.currentMedications).toBe(
        'Not provided'
      );

      const reviewRes = await jsonReq(
        baseUrl,
        `/api/summaries/${sumRes.data.summary.id}/review`,
        {
          method: 'PATCH',
          token: amitLogin.data.token,
          body: { doctorComments: 'Reviewed prior to visit.' },
        }
      );
      expect(reviewRes.status).toBe(200);
      expect(reviewRes.data.summary.reviewStatus).toBe('reviewed');
    },
    15000
  );

  it('executes AI agent tools directly with server verification and triggers emergency screening rules', async () => {
    const user = await repo.findUserByEmail('aarav.mehta@patient.demo');
    expect(user).toBeTruthy();

    const searchTool = await executeAgentTool('search_doctors', { specialization: 'Dentist' }, user!, repo);
    expect(searchTool.event.status).toBe('completed');
    const doctors = (searchTool.output as { doctors: Array<{ doctorId: string; fullName: string }> }).doctors;
    expect(doctors[0].fullName).toBe('Dr. Rahul Deshmukh');

    const emergency = evaluateEmergencySigns('I have severe chest pain and difficulty breathing');
    expect(emergency.isEmergency).toBe(true);
    expect(emergency.escalationStatus).toBe('urgent_emergency');
    expect(emergency.emergencyMessage).toContain('URGENT EMERGENCY GUIDANCE');
  });
});
