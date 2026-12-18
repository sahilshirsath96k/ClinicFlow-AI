import type {
  AppointmentDetail,
  AppointmentStatus,
  AuthUser,
  ConsultationNoteRecord,
  DoctorSlotRecord,
  DoctorWithUser,
  PatientWithUser,
  SlotStatus,
  SymptomRecord,
} from '../../shared/types.js';
import type { ClinicRepository } from '../repositories/types.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import {
  assertDateString,
  assertEmail,
  assertIsoTimestamp,
  assertPositiveInt,
  assertSeverity,
  assertString,
  optionalString,
} from '../utils/validation.js';
import { hashPassword } from './authService.js';
import { evaluateEmergencySigns } from './safetyService.js';
import { SummaryService } from './summaryService.js';

export class PatientService {
  constructor(private repo: ClinicRepository) {}

  async getMyProfile(userId: string): Promise<PatientWithUser> {
    const profile = await this.repo.getPatientByUserId(userId);
    if (!profile) throw new NotFoundError('Patient profile not found');
    return profile;
  }

  async updateMyProfile(
    userId: string,
    body: { fullName?: unknown; phone?: unknown; dateOfBirth?: unknown }
  ): Promise<PatientWithUser> {
    const updates: { fullName?: string; phone?: string; dateOfBirth?: string } = {};
    if (body.fullName !== undefined) updates.fullName = assertString(body.fullName, 'Full name', 2, 120);
    if (body.phone !== undefined) updates.phone = assertString(body.phone, 'Phone number', 7, 25);
    if (body.dateOfBirth !== undefined) {
      updates.dateOfBirth = assertDateString(body.dateOfBirth, 'Date of birth');
    }
    const updated = await this.repo.updatePatientProfile(userId, updates);
    if (!updated) throw new NotFoundError('Patient profile not found');
    await this.repo.recordAuditLog(userId, 'PATIENT_PROFILE_UPDATED', 'patient', updated.id);
    return updated;
  }
}

export class DoctorService {
  constructor(private repo: ClinicRepository) {}

  async searchDoctors(options?: { specialization?: string; query?: string }): Promise<DoctorWithUser[]> {
    return this.repo.listDoctors(options);
  }

  async getDoctorDetails(doctorId: string): Promise<DoctorWithUser> {
    const doc = await this.repo.getDoctorById(doctorId);
    if (!doc) throw new NotFoundError('Doctor not found');
    return doc;
  }

  async getDoctorSlots(
    doctorId: string,
    options?: { onlyAvailable?: boolean; date?: string }
  ): Promise<DoctorSlotRecord[]> {
    const doc = await this.repo.getDoctorById(doctorId);
    if (!doc) throw new NotFoundError('Doctor not found');
    return this.repo.listDoctorSlots(doctorId, options);
  }

  async getDoctorAppointments(doctorId: string): Promise<AppointmentDetail[]> {
    return this.repo.listDoctorAppointments(doctorId);
  }

  async getAssignedPatient(doctorId: string, patientId: string): Promise<{
    patient: PatientWithUser;
    appointments: AppointmentDetail[];
  }> {
    const assigned = await this.repo.doctorHasPatient(doctorId, patientId);
    if (!assigned) {
      throw new ForbiddenError('Doctors can only access patients assigned to their appointments');
    }
    const patient = await this.repo.getPatientById(patientId);
    if (!patient) throw new NotFoundError('Patient not found');
    const allAppts = await this.repo.listDoctorAppointments(doctorId);
    return {
      patient,
      appointments: allAppts.filter((a) => a.patientId === patientId),
    };
  }

  async manageAvailability(
    doctorId: string,
    actorUserId: string,
    payload:
      | { action: 'create'; startTime: unknown; endTime: unknown }
      | { action: 'status'; slotId: unknown; status: unknown }
  ): Promise<DoctorSlotRecord> {
    if (payload.action === 'create') {
      const start = assertIsoTimestamp(payload.startTime, 'Start time');
      const end = assertIsoTimestamp(payload.endTime, 'End time');
      const slot = await this.repo.createDoctorSlot(doctorId, start, end);
      await this.repo.recordAuditLog(actorUserId, 'SLOT_CREATED', 'doctor_slot', slot.id);
      return slot;
    }

    const slotId = assertString(payload.slotId, 'Slot ID');
    const status = payload.status;
    if (status !== 'available' && status !== 'blocked') {
      throw new ForbiddenError('Doctor can only toggle slots between available and blocked');
    }
    const updated = await this.repo.updateSlotStatus(slotId, doctorId, status as SlotStatus);
    if (!updated) throw new NotFoundError('Time slot not found for this doctor');
    await this.repo.recordAuditLog(actorUserId, `SLOT_${status.toUpperCase()}`, 'doctor_slot', slotId);
    return updated;
  }

  async addConsultationNote(
    doctorId: string,
    actorUserId: string,
    appointmentId: unknown,
    notes: unknown
  ): Promise<ConsultationNoteRecord> {
    const apptId = assertString(appointmentId, 'Appointment ID');
    const text = assertString(notes, 'Consultation notes', 3, 4000);
    const created = await this.repo.addConsultationNote(apptId, doctorId, text);
    await this.repo.recordAuditLog(actorUserId, 'CONSULTATION_NOTE_ADDED', 'consultation_note', created.id);
    return created;
  }

  async completeAppointment(doctorId: string, actorUserId: string, appointmentId: string) {
    const updated = await this.repo.completeAppointment(appointmentId, doctorId);
    await this.repo.recordAuditLog(actorUserId, 'APPOINTMENT_COMPLETED', 'appointment', appointmentId);
    return updated;
  }
}

export class AppointmentService {
  constructor(private repo: ClinicRepository) {}

  async book(patientId: string, actorUserId: string, doctorId: unknown, slotId: unknown) {
    const docId = assertString(doctorId, 'Doctor ID');
    const sId = assertString(slotId, 'Slot ID');
    const appt = await this.repo.bookAppointment(patientId, docId, sId);
    await this.repo.recordAuditLog(actorUserId, 'APPOINTMENT_BOOKED', 'appointment', appt.id);
    return appt;
  }

  async listForPatient(patientId: string) {
    return this.repo.listPatientAppointments(patientId);
  }

  async reschedule(appointmentId: string, patientId: string, actorUserId: string, newSlotId: unknown) {
    const nextSlot = assertString(newSlotId, 'New slot ID');
    const appt = await this.repo.rescheduleAppointment(appointmentId, patientId, nextSlot);
    await this.repo.recordAuditLog(actorUserId, 'APPOINTMENT_RESCHEDULED', 'appointment', appt.id);
    return appt;
  }

  async cancel(appointmentId: string, patientId: string, actorUserId: string) {
    const appt = await this.repo.cancelAppointment(appointmentId, patientId);
    await this.repo.recordAuditLog(actorUserId, 'APPOINTMENT_CANCELLED', 'appointment', appt.id);
    return appt;
  }
}

export class SymptomService {
  private summaryService: SummaryService;

  constructor(private repo: ClinicRepository) {
    this.summaryService = new SummaryService(repo);
  }

  async submitSymptoms(
    patientId: string,
    actorUserId: string,
    body: Record<string, unknown>
  ): Promise<{
    symptom: SymptomRecord;
    emergencyAlert: { triggered: boolean; message: string; flags: string[] } | null;
  }> {
    const appointmentId = assertString(body.appointmentId, 'Appointment ID');
    const mainSymptoms = assertString(body.mainSymptoms, 'Main reported symptoms', 2, 300);
    const description = assertString(body.description, 'Symptom description', 3, 2000);
    const duration = assertString(body.duration, 'Duration', 1, 120);
    const severity = assertSeverity(body.severity);
    const associatedSymptoms = optionalString(body.associatedSymptoms, 1000);
    const medicalHistory = optionalString(body.medicalHistory, 1500);
    const medications = optionalString(body.medications, 1000);
    const additionalComments = optionalString(body.additionalComments, 1500);

    const safety = evaluateEmergencySigns(
      mainSymptoms,
      description,
      associatedSymptoms,
      additionalComments
    );

    const symptom = await this.repo.createOrUpdateSymptom({
      patientId,
      appointmentId,
      mainSymptoms,
      description,
      duration,
      severity,
      associatedSymptoms,
      medicalHistory,
      medications,
      additionalComments,
      redFlags: safety.flags,
      escalationStatus: safety.escalationStatus,
    });

    await this.repo.recordAuditLog(actorUserId, 'SYMPTOMS_SUBMITTED', 'symptom', symptom.id);

    // Automatically prepare doctor summary upon completed symptom submission
    await this.summaryService.generateForAppointment(appointmentId, actorUserId);

    return {
      symptom,
      emergencyAlert: safety.isEmergency
        ? {
            triggered: true,
            message: safety.emergencyMessage!,
            flags: safety.flags,
          }
        : null,
    };
  }

  async getByAppointmentForActor(appointmentId: string, actor: AuthUser): Promise<SymptomRecord[]> {
    const appt = await this.repo.getAppointmentById(appointmentId);
    if (!appt) throw new NotFoundError('Appointment not found');

    if (actor.role === 'patient' && appt.patientId !== actor.patientId) {
      throw new ForbiddenError('You can only view your own symptom submissions');
    }
    if (actor.role === 'doctor' && appt.doctorId !== actor.doctorId) {
      throw new ForbiddenError('Doctors can only review symptoms for assigned appointments');
    }
    return this.repo.getSymptomsByAppointment(appointmentId);
  }
}

export class AdminService {
  constructor(private repo: ClinicRepository) {}

  async getDashboard() {
    const [stats, recentLogs] = await Promise.all([
      this.repo.getClinicStats(),
      this.repo.listAuditLogs(20),
    ]);
    return { stats, recentLogs };
  }

  async createDoctor(actorUserId: string, body: Record<string, unknown>) {
    const fullName = assertString(body.fullName, 'Full name', 2, 120);
    const email = assertEmail(body.email);
    const nameParts = fullName.trim().split(/\s+/);
    const firstNameCandidate =
      /^(dr\.?|mr\.?|mrs\.?|ms\.?|prof\.?)$/i.test(nameParts[0] ?? '')
        ? nameParts[1]
        : nameParts[0];

    const firstName = assertString(
      firstNameCandidate,
      'Doctor first name',
      2,
      60
    );

    const password = `${firstName}@12345`;
    
    const specialization = assertString(body.specialization, 'Specialization', 2, 100);
    const qualification = assertString(body.qualification, 'Qualification', 2, 160);
    const experience = assertPositiveInt(body.experience, 'Experience', 0, 70);
    const consultationDuration = assertPositiveInt(
      body.consultationDuration ?? 30,
      'Consultation duration',
      10,
      120
    );
    const bio = optionalString(body.bio, 1000);
    const avatarUrl = optionalString(body.avatarUrl, 500);

    const passwordHash = await hashPassword(password);
    const created = await this.repo.createDoctor({
      fullName,
      email,
      passwordHash,
      specialization,
      qualification,
      experience,
      consultationDuration,
      bio,
      avatarUrl,
    });
    await this.repo.recordAuditLog(actorUserId, 'DOCTOR_CREATED', 'doctor', created.id);
    return created;
  }

  async updateDoctor(actorUserId: string, doctorId: string, body: Record<string, unknown>) {
    const updates: Record<string, unknown> = {};
    if (body.fullName !== undefined) updates.fullName = assertString(body.fullName, 'Full name', 2, 120);
    if (body.specialization !== undefined) {
      updates.specialization = assertString(body.specialization, 'Specialization', 2, 100);
    }
    if (body.qualification !== undefined) {
      updates.qualification = assertString(body.qualification, 'Qualification', 2, 160);
    }
    if (body.experience !== undefined) {
      updates.experience = assertPositiveInt(body.experience, 'Experience', 0, 70);
    }
    if (body.consultationDuration !== undefined) {
      updates.consultationDuration = assertPositiveInt(
        body.consultationDuration,
        'Consultation duration',
        10,
        120
      );
    }
    if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);
    if (body.bio !== undefined) updates.bio = optionalString(body.bio, 1000);

    const updated = await this.repo.updateDoctor(doctorId, updates);
    if (!updated) throw new NotFoundError('Doctor not found');
    await this.repo.recordAuditLog(actorUserId, 'DOCTOR_UPDATED', 'doctor', doctorId);
    return updated;
  }

  async createSlot(actorUserId: string, doctorId: unknown, startTime: unknown, endTime: unknown) {
    const docId = assertString(doctorId, 'Doctor ID');
    const start = assertIsoTimestamp(startTime, 'Start time');
    const end = assertIsoTimestamp(endTime, 'End time');
    const slot = await this.repo.createDoctorSlot(docId, start, end);
    await this.repo.recordAuditLog(actorUserId, 'ADMIN_SLOT_CREATED', 'doctor_slot', slot.id);
    return slot;
  }

  async listPatients(query?: string) {
    return this.repo.listAllPatients(query);
  }

  async setPatientActive(actorUserId: string, patientId: string, isActive: boolean) {
    const updated = await this.repo.setPatientActive(patientId, isActive);
    if (!updated) throw new NotFoundError('Patient not found');
    await this.repo.recordAuditLog(
      actorUserId,
      isActive ? 'PATIENT_ACTIVATED' : 'PATIENT_DEACTIVATED',
      'patient',
      patientId
    );
    return updated;
  }

  async listAppointments(status?: AppointmentStatus) {
    return this.repo.listAllAppointments(status);
  }
}
