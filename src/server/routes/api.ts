import { Router, type NextFunction, type Request, type Response } from 'express';
import { getInitError, getInitWarning, getRepositorySync } from '../repositories/index.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AgentService } from '../services/agentService.js';
import { AuthService, revokeSessionToken } from '../services/authService.js';
import {
  AdminService,
  AppointmentService,
  DoctorService,
  PatientService,
  SymptomService,
} from '../services/clinicServices.js';
import {
  getConfiguredGeminiModel,
  isGeminiConfigured,
} from '../services/geminiClient.js';
import { SummaryService } from '../services/summaryService.js';
import { AppError } from '../utils/errors.js';
import { CLINIC_TIMEZONE } from '../utils/timezone.js';
import { assertString } from '../utils/validation.js';
import type { AppointmentStatus, ClinicHealthStatus } from '../../shared/types.js';

export const apiRouter = Router();

// Health check endpoint (works even when DB is misconfigured)
apiRouter.get('/health', async (_req: Request, res: Response) => {
  const initErr = getInitError();
  if (initErr) {
    const payload: ClinicHealthStatus = {
      ok: false,
      mode: 'misconfigured',
      databaseConnected: false,
      geminiConfigured: isGeminiConfigured(),
      geminiModel: getConfiguredGeminiModel(),
      timezone: CLINIC_TIMEZONE,
      error: initErr,
    };
    res.status(503).json(payload);
    return;
  }

  try {
    const repo = getRepositorySync();
    const ok = await repo.ping();
    const warning = getInitWarning();
    const payload: ClinicHealthStatus = {
      ok,
      mode: repo.mode,
      databaseConnected: ok,
      geminiConfigured: isGeminiConfigured(),
      geminiModel: getConfiguredGeminiModel(),
      timezone: CLINIC_TIMEZONE,
      ...(warning ? { warning } : {}),
    };
    res.json(payload);
  } catch (err) {
    res.status(503).json({
      ok: false,
      mode: 'misconfigured',
      databaseConnected: false,
      geminiConfigured: isGeminiConfigured(),
      geminiModel: getConfiguredGeminiModel(),
      timezone: CLINIC_TIMEZONE,
      error: err instanceof Error ? err.message : 'Database ping failed',
    });
  }
});

// Block remaining API routes cleanly if database failed initialization
apiRouter.use((_req: Request, res: Response, next: NextFunction) => {
  const initErr = getInitError();
  if (initErr) {
    res.status(503).json({ error: initErr, code: 'DATABASE_CONFIGURATION_ERROR' });
    return;
  }
  next();
});

const asyncHandler =
  (fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>) =>
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

// ---------------- AUTH ----------------
const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production' &&
          process.env.COOKIE_SECURE !== 'false',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 24 * 60 * 60 * 1000,
};

const clearSessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production' &&
          process.env.COOKIE_SECURE !== 'false',
  sameSite: 'lax' as const,
  path: '/',
};

apiRouter.post(
  '/auth/register',
  asyncHandler(async (req, res) => {
    const repo = getRepositorySync();
    const authService = new AuthService(repo);
    const result = await authService.registerPatient(req.body ?? {});

    res.cookie('clinicflow_session', result.token, sessionCookieOptions);
    res.status(201).json({
      user: result.user,
      ...(process.env.NODE_ENV === 'test' ? { token: result.token } : {}),
    });
  })
);

apiRouter.post(
  '/auth/login',
  asyncHandler(async (req, res) => {
    const repo = getRepositorySync();
    const authService = new AuthService(repo);
    const result = await authService.login(req.body ?? {});

    res.cookie('clinicflow_session', result.token, sessionCookieOptions);
    res.json({
      user: result.user,
      ...(process.env.NODE_ENV === 'test' ? { token: result.token } : {}),
    });
  })
);

apiRouter.post(
  '/auth/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.authToken) {
      revokeSessionToken(req.authToken);
    }

    const repo = getRepositorySync();
    if (req.authUser) {
      await repo.recordAuditLog(req.authUser.id, 'USER_LOGOUT', 'user', req.authUser.id);
    }

    res.clearCookie('clinicflow_session', clearSessionCookieOptions);
    res.json({ ok: true });
  })
);

apiRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.authUser });
});

// ---------------- PATIENTS ----------------
apiRouter.get(
  '/patients/me',
  requireAuth,
  requireRole(['patient']),
  asyncHandler(async (req, res) => {
    const svc = new PatientService(getRepositorySync());
    const profile = await svc.getMyProfile(req.authUser!.id);
    res.json({ patient: profile });
  })
);

apiRouter.patch(
  '/patients/me',
  requireAuth,
  requireRole(['patient']),
  asyncHandler(async (req, res) => {
    const svc = new PatientService(getRepositorySync());
    const profile = await svc.updateMyProfile(req.authUser!.id, req.body ?? {});
    res.json({ patient: profile });
  })
);

// ---------------- PUBLIC DOCTORS DIRECTORY ----------------
apiRouter.get(
  '/doctors',
  asyncHandler(async (req, res) => {
    const svc = new DoctorService(getRepositorySync());
    const doctors = await svc.searchDoctors({
      specialization: typeof req.query.specialization === 'string' ? req.query.specialization : undefined,
      query: typeof req.query.query === 'string' ? req.query.query : undefined,
    });
    res.json({ doctors });
  })
);

apiRouter.get(
  '/doctors/:id',
  asyncHandler(async (req, res) => {
    const svc = new DoctorService(getRepositorySync());
    const doctor = await svc.getDoctorDetails(String(req.params.id));
    res.json({ doctor });
  })
);

apiRouter.get(
  '/doctors/:id/slots',
  asyncHandler(async (req, res) => {
    const svc = new DoctorService(getRepositorySync());
    const onlyAvailable = req.query.available !== 'false';
    const date = typeof req.query.date === 'string' ? req.query.date : undefined;
    const slots = await svc.getDoctorSlots(String(req.params.id), { onlyAvailable, date });
    res.json({ slots });
  })
);

// ---------------- PATIENT APPOINTMENTS ----------------
apiRouter.post(
  '/appointments',
  requireAuth,
  requireRole(['patient']),
  asyncHandler(async (req, res) => {
    const svc = new AppointmentService(getRepositorySync());
    const appointment = await svc.book(
      req.authUser!.patientId!,
      req.authUser!.id,
      req.body?.doctorId,
      req.body?.slotId
    );
    res.status(201).json({ appointment });
  })
);

apiRouter.get(
  '/appointments',
  requireAuth,
  requireRole(['patient']),
  asyncHandler(async (req, res) => {
    const svc = new AppointmentService(getRepositorySync());
    const appointments = await svc.listForPatient(req.authUser!.patientId!);
    res.json({ appointments });
  })
);

apiRouter.patch(
  '/appointments/:id/reschedule',
  requireAuth,
  requireRole(['patient']),
  asyncHandler(async (req, res) => {
    const svc = new AppointmentService(getRepositorySync());
    const appointment = await svc.reschedule(
      String(req.params.id),
      req.authUser!.patientId!,
      req.authUser!.id,
      req.body?.newSlotId
    );
    res.json({ appointment });
  })
);

apiRouter.patch(
  '/appointments/:id/cancel',
  requireAuth,
  requireRole(['patient']),
  asyncHandler(async (req, res) => {
    const svc = new AppointmentService(getRepositorySync());
    const appointment = await svc.cancel(
      String(req.params.id),
      req.authUser!.patientId!,
      req.authUser!.id
    );
    res.json({ appointment });
  })
);

// ---------------- SYMPTOMS ----------------
apiRouter.post(
  '/symptoms',
  requireAuth,
  requireRole(['patient']),
  asyncHandler(async (req, res) => {
    const svc = new SymptomService(getRepositorySync());
    const result = await svc.submitSymptoms(req.authUser!.patientId!, req.authUser!.id, req.body ?? {});
    res.status(201).json(result);
  })
);

apiRouter.get(
  '/symptoms',
  requireAuth,
  requireRole(['patient']),
  asyncHandler(async (req, res) => {
    const repo = getRepositorySync();
    const submissions = await repo.listPatientSymptoms(req.authUser!.patientId!);
    res.json({ submissions });
  })
);

apiRouter.get(
  '/symptoms/:appointmentId',
  requireAuth,
  requireRole(['patient', 'doctor', 'admin']),
  asyncHandler(async (req, res) => {
    const svc = new SymptomService(getRepositorySync());
    const symptoms = await svc.getByAppointmentForActor(String(req.params.appointmentId), req.authUser!);
    res.json({ symptoms });
  })
);

// ---------------- SUMMARIES ----------------
apiRouter.get(
  '/summaries/:appointmentId',
  requireAuth,
  requireRole(['patient', 'doctor', 'admin']),
  asyncHandler(async (req, res) => {
    const svc = new SummaryService(getRepositorySync());
    const summary = await svc.getSummaryForActor(String(req.params.appointmentId), req.authUser!);
    res.json({ summary });
  })
);

apiRouter.post(
  '/summaries/:appointmentId/generate',
  requireAuth,
  requireRole(['patient', 'doctor', 'admin']),
  asyncHandler(async (req, res) => {
    const repo = getRepositorySync();
    const appt = await repo.getAppointmentById(String(req.params.appointmentId));
    if (!appt) throw new AppError('Appointment not found', 404, 'NOT_FOUND');
    if (req.authUser!.role === 'patient' && appt.patientId !== req.authUser!.patientId) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    if (req.authUser!.role === 'doctor' && appt.doctorId !== req.authUser!.doctorId) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    const svc = new SummaryService(repo);
    const summary = await svc.generateForAppointment(String(req.params.appointmentId), req.authUser!.id);
    res.status(201).json({ summary });
  })
);

apiRouter.patch(
  '/summaries/:id/review',
  requireAuth,
  requireRole(['doctor']),
  asyncHandler(async (req, res) => {
    const svc = new SummaryService(getRepositorySync());
    const comments = typeof req.body?.doctorComments === 'string' ? req.body.doctorComments : '';
    const summary = await svc.reviewSummary(
      String(req.params.id),
      req.authUser!.doctorId!,
      req.authUser!.id,
      comments
    );
    res.json({ summary });
  })
);

// ---------------- DOCTOR PORTAL ----------------
apiRouter.get(
  '/doctor/appointments',
  requireAuth,
  requireRole(['doctor']),
  asyncHandler(async (req, res) => {
    const svc = new DoctorService(getRepositorySync());
    const appointments = await svc.getDoctorAppointments(req.authUser!.doctorId!);
    res.json({ appointments });
  })
);

apiRouter.get(
  '/doctor/slots',
  requireAuth,
  requireRole(['doctor']),
  asyncHandler(async (req, res) => {
    const svc = new DoctorService(getRepositorySync());
    const slots = await svc.getDoctorSlots(req.authUser!.doctorId!, { onlyAvailable: false });
    res.json({ slots });
  })
);

apiRouter.get(
  '/doctor/patients/:patientId',
  requireAuth,
  requireRole(['doctor']),
  asyncHandler(async (req, res) => {
    const svc = new DoctorService(getRepositorySync());
    const result = await svc.getAssignedPatient(
      req.authUser!.doctorId!,
      String(req.params.patientId)
    );
    res.json(result);
  })
);

apiRouter.patch(
  '/doctor/availability',
  requireAuth,
  requireRole(['doctor']),
  asyncHandler(async (req, res) => {
    const svc = new DoctorService(getRepositorySync());
    const slot = await svc.manageAvailability(
      req.authUser!.doctorId!,
      req.authUser!.id,
      req.body ?? {}
    );
    res.json({ slot });
  })
);

apiRouter.get(
  '/doctor/consultation-notes/:appointmentId',
  requireAuth,
  requireRole(['doctor']),
  asyncHandler(async (req, res) => {
    const repo = getRepositorySync();
    const appt = await repo.getAppointmentById(String(req.params.appointmentId));
    if (!appt || appt.doctorId !== req.authUser!.doctorId) {
      throw new AppError('Access denied for this appointment', 403, 'FORBIDDEN');
    }
    const notes = await repo.listConsultationNotes(appt.id);
    res.json({ notes });
  })
);

apiRouter.post(
  '/doctor/consultation-notes',
  requireAuth,
  requireRole(['doctor']),
  asyncHandler(async (req, res) => {
    const svc = new DoctorService(getRepositorySync());
    const note = await svc.addConsultationNote(
      req.authUser!.doctorId!,
      req.authUser!.id,
      req.body?.appointmentId,
      req.body?.notes
    );
    res.status(201).json({ note });
  })
);

apiRouter.patch(
  '/doctor/appointments/:id/complete',
  requireAuth,
  requireRole(['doctor']),
  asyncHandler(async (req, res) => {
    const svc = new DoctorService(getRepositorySync());
    const appointment = await svc.completeAppointment(
      req.authUser!.doctorId!,
      req.authUser!.id,
      String(req.params.id)
    );
    res.json({ appointment });
  })
);

// ---------------- ADMIN PORTAL ----------------
apiRouter.get(
  '/admin/dashboard',
  requireAuth,
  requireRole(['admin']),
  asyncHandler(async (_req, res) => {
    const svc = new AdminService(getRepositorySync());
    const data = await svc.getDashboard();
    res.json(data);
  })
);

apiRouter.get(
  '/admin/doctors',
  requireAuth,
  requireRole(['admin']),
  asyncHandler(async (_req, res) => {
    const doctors = await getRepositorySync().listDoctors({ includeInactive: true });
    res.json({ doctors });
  })
);

apiRouter.post(
  '/admin/doctors',
  requireAuth,
  requireRole(['admin']),
  asyncHandler(async (req, res) => {
    const svc = new AdminService(getRepositorySync());
    const doctor = await svc.createDoctor(req.authUser!.id, req.body ?? {});
    res.status(201).json({ doctor });
  })
);

apiRouter.patch(
  '/admin/doctors/:id',
  requireAuth,
  requireRole(['admin']),
  asyncHandler(async (req, res) => {
    const svc = new AdminService(getRepositorySync());
    const doctor = await svc.updateDoctor(req.authUser!.id, String(req.params.id), req.body ?? {});
    res.json({ doctor });
  })
);

apiRouter.post(
  '/admin/slots',
  requireAuth,
  requireRole(['admin']),
  asyncHandler(async (req, res) => {
    const svc = new AdminService(getRepositorySync());
    const slot = await svc.createSlot(
      req.authUser!.id,
      req.body?.doctorId,
      req.body?.startTime,
      req.body?.endTime
    );
    res.status(201).json({ slot });
  })
);

apiRouter.get(
  '/admin/patients',
  requireAuth,
  requireRole(['admin']),
  asyncHandler(async (req, res) => {
    const svc = new AdminService(getRepositorySync());
    const query = typeof req.query.query === 'string' ? req.query.query : undefined;
    const patients = await svc.listPatients(query);
    res.json({ patients });
  })
);

apiRouter.patch(
  '/admin/patients/:id',
  requireAuth,
  requireRole(['admin']),
  asyncHandler(async (req, res) => {
    const svc = new AdminService(getRepositorySync());
    const patient = await svc.setPatientActive(
      req.authUser!.id,
      String(req.params.id),
      Boolean(req.body?.isActive)
    );
    res.json({ patient });
  })
);

apiRouter.get(
  '/admin/appointments',
  requireAuth,
  requireRole(['admin']),
  asyncHandler(async (req, res) => {
    const svc = new AdminService(getRepositorySync());
    const status =
      typeof req.query.status === 'string' && req.query.status !== 'all'
        ? (req.query.status as AppointmentStatus)
        : undefined;
    const appointments = await svc.listAppointments(status);
    res.json({ appointments });
  })
);

// ---------------- AI CLINIC ASSISTANT ----------------
apiRouter.post(
  '/assistant/chat',
  requireAuth,
  requireRole(['patient']),
  asyncHandler(async (req, res) => {
    const message = assertString(req.body?.message, 'Message', 1, 2000);
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : undefined;
    const agent = new AgentService(getRepositorySync());
    const response = await agent.handleChat(req.authUser!, message, sessionId);
    res.json(response);
  })
);

// Centralized API Error Handler
apiRouter.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }
  console.error('[API Error]', err);
  res.status(500).json({ error: 'An unexpected server error occurred.', code: 'INTERNAL_ERROR' });
});
