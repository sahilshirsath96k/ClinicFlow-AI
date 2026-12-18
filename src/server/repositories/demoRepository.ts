import { randomUUID } from 'node:crypto';
import { createSyntheticSeedDataset, type SeedDataset } from '../../db/seedData.js';
import type {
  AppointmentDetail,
  AppointmentRecord,
  AppointmentStatus,
  AuditLogRecord,
  AuthUser,
  ConsultationNoteRecord,
  DoctorSlotRecord,
  DoctorSummaryContent,
  DoctorWithUser,
  PatientSummaryRecord,
  PatientWithUser,
  SlotStatus,
  SymptomRecord,
  UserRecord,
} from '../../shared/types.js';
import { ConflictError, ForbiddenError, NotFoundError, AppError } from '../utils/errors.js';
import { todayClinicDateKey, toClinicDateKey } from '../utils/timezone.js';
import type { ClinicRepository, CreateDoctorInput, CreatePatientInput, CreateSymptomInput } from './types.js';

export class DemoRepository implements ClinicRepository {
  public readonly mode = 'demo' as const;
  private data: SeedDataset;

  constructor(initialData?: SeedDataset) {
    this.data = initialData ?? createSyntheticSeedDataset();
  }

  private toAuthUser(user: UserRecord): AuthUser {
    const patient = this.data.patients.find((p) => p.userId === user.id);
    const doctor = this.data.doctors.find((d) => d.userId === user.id);
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      patientId: patient?.id,
      doctorId: doctor?.id,
    };
  }

  private buildAppointmentDetail(appt: AppointmentRecord): AppointmentDetail {
    const patient = this.data.patients.find((p) => p.id === appt.patientId);
    const patientUser = patient ? this.data.users.find((u) => u.id === patient.userId) : undefined;
    const doctor = this.data.doctors.find((d) => d.id === appt.doctorId);
    const doctorUser = doctor ? this.data.users.find((u) => u.id === doctor.userId) : undefined;
    const slot = this.data.slots.find((s) => s.id === appt.slotId);
    const symptomList = this.data.symptoms.filter((s) => s.appointmentId === appt.id);
    const latestSymptom = symptomList[symptomList.length - 1];
    const summary = this.data.summaries.find((s) => s.appointmentId === appt.id);
    const notes = this.data.notes.filter((n) => n.appointmentId === appt.id);

    return {
      ...appt,
      patientName: patientUser?.fullName ?? 'Unknown Patient',
      patientEmail: patientUser?.email ?? '',
      patientPhone: patient?.phone ?? '',
      patientDob: patient?.dateOfBirth ?? '',
      doctorName: doctorUser?.fullName ?? 'Unknown Doctor',
      doctorSpecialization: doctor?.specialization ?? '',
      doctorQualification: doctor?.qualification ?? '',
      doctorAvatarUrl: doctor?.avatarUrl ?? '',
      startTime: slot?.startTime ?? appt.createdAt,
      endTime: slot?.endTime ?? appt.createdAt,
      hasSymptoms: symptomList.length > 0,
      hasSummary: Boolean(summary),
      summaryStatus: summary?.reviewStatus ?? null,
      escalationStatus: latestSymptom?.escalationStatus ?? null,
      notesCount: notes.length,
    };
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async findUserById(id: string): Promise<AuthUser | null> {
    const user = this.data.users.find((u) => u.id === id);
    return user ? this.toAuthUser(user) : null;
  }

  async createPatientUser(input: CreatePatientInput): Promise<AuthUser> {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (this.data.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new ConflictError('An account with this email already exists');
    }

    const userId = randomUUID();
    const patientId = randomUUID();
    const createdAt = new Date().toISOString();

    const user: UserRecord = {
      id: userId,
      fullName: input.fullName.trim(),
      email: normalizedEmail,
      passwordHash: input.passwordHash,
      role: 'patient',
      isActive: true,
      createdAt,
      patientId,
    };

    this.data.users.push(user);
    this.data.patients.push({
      id: patientId,
      userId,
      phone: input.phone.trim(),
      dateOfBirth: input.dateOfBirth,
    });

    return this.toAuthUser(user);
  }

  async updatePatientProfile(
    userId: string,
    updates: { fullName?: string; phone?: string; dateOfBirth?: string }
  ): Promise<PatientWithUser | null> {
    const user = this.data.users.find((u) => u.id === userId && u.role === 'patient');
    const patient = this.data.patients.find((p) => p.userId === userId);
    if (!user || !patient) return null;

    if (updates.fullName !== undefined) user.fullName = updates.fullName.trim();
    if (updates.phone !== undefined) patient.phone = updates.phone.trim();
    if (updates.dateOfBirth !== undefined) patient.dateOfBirth = updates.dateOfBirth;

    return {
      ...patient,
      fullName: user.fullName,
      email: user.email,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }

  async getPatientByUserId(userId: string): Promise<PatientWithUser | null> {
    const user = this.data.users.find((u) => u.id === userId);
    const patient = this.data.patients.find((p) => p.userId === userId);
    if (!user || !patient) return null;
    return {
      ...patient,
      fullName: user.fullName,
      email: user.email,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }

  async getPatientById(patientId: string): Promise<PatientWithUser | null> {
    const patient = this.data.patients.find((p) => p.id === patientId);
    if (!patient) return null;
    const user = this.data.users.find((u) => u.id === patient.userId);
    if (!user) return null;
    return {
      ...patient,
      fullName: user.fullName,
      email: user.email,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }

  async listDoctors(options?: {
    specialization?: string;
    query?: string;
    includeInactive?: boolean;
  }): Promise<DoctorWithUser[]> {
    const spec = options?.specialization?.trim().toLowerCase();
    const q = options?.query?.trim().toLowerCase();
    const includeInactive = options?.includeInactive ?? false;

    return this.data.doctors
      .filter((d) => includeInactive || d.isActive)
      .map((d) => {
        const user = this.data.users.find((u) => u.id === d.userId);
        const availableSlotsCount = this.data.slots.filter(
          (s) => s.doctorId === d.id && s.status === 'available'
        ).length;
        return {
          ...d,
          fullName: user?.fullName ?? 'Doctor',
          email: user?.email ?? '',
          availableSlotsCount,
        };
      })
      .filter((d) => {
        if (spec && spec !== 'all' && !d.specialization.toLowerCase().includes(spec)) return false;
        if (
          q &&
          !d.fullName.toLowerCase().includes(q) &&
          !d.specialization.toLowerCase().includes(q) &&
          !d.qualification.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }

  async getDoctorById(doctorId: string): Promise<DoctorWithUser | null> {
    const d = this.data.doctors.find((doc) => doc.id === doctorId);
    if (!d) return null;
    const user = this.data.users.find((u) => u.id === d.userId);
    const availableSlotsCount = this.data.slots.filter(
      (s) => s.doctorId === d.id && s.status === 'available'
    ).length;
    return {
      ...d,
      fullName: user?.fullName ?? 'Doctor',
      email: user?.email ?? '',
      availableSlotsCount,
    };
  }

  async getDoctorByUserId(userId: string): Promise<DoctorWithUser | null> {
    const d = this.data.doctors.find((doc) => doc.userId === userId);
    return d ? this.getDoctorById(d.id) : null;
  }

  async createDoctor(input: CreateDoctorInput): Promise<DoctorWithUser> {
    const email = input.email.trim().toLowerCase();
    if (this.data.users.some((u) => u.email.toLowerCase() === email)) {
      throw new ConflictError('A user with this email already exists');
    }
    const userId = randomUUID();
    const doctorId = randomUUID();
    const createdAt = new Date().toISOString();

    this.data.users.push({
      id: userId,
      fullName: input.fullName.trim(),
      email,
      passwordHash: input.passwordHash,
      role: 'doctor',
      isActive: true,
      createdAt,
      doctorId,
    });

    this.data.doctors.push({
      id: doctorId,
      userId,
      specialization: input.specialization.trim(),
      qualification: input.qualification.trim(),
      experience: input.experience,
      consultationDuration: input.consultationDuration,
      isActive: true,
      bio: input.bio.trim(),
      avatarUrl: input.avatarUrl || '',
    });

    const created = await this.getDoctorById(doctorId);
    if (!created) throw new AppError('Failed to create doctor', 500, 'INTERNAL_ERROR');
    return created;
  }

  async updateDoctor(
    doctorId: string,
    updates: Partial<{
      fullName: string;
      specialization: string;
      qualification: string;
      experience: number;
      consultationDuration: number;
      isActive: boolean;
      bio: string;
    }>
  ): Promise<DoctorWithUser | null> {
    const doc = this.data.doctors.find((d) => d.id === doctorId);
    if (!doc) return null;
    const user = this.data.users.find((u) => u.id === doc.userId);
    if (updates.fullName !== undefined && user) user.fullName = updates.fullName.trim();
    if (updates.specialization !== undefined) doc.specialization = updates.specialization.trim();
    if (updates.qualification !== undefined) doc.qualification = updates.qualification.trim();
    if (updates.experience !== undefined) doc.experience = updates.experience;
    if (updates.consultationDuration !== undefined) doc.consultationDuration = updates.consultationDuration;
    if (updates.isActive !== undefined) {
      doc.isActive = updates.isActive;
      if (user) user.isActive = updates.isActive;
    }
    if (updates.bio !== undefined) doc.bio = updates.bio.trim();
    return this.getDoctorById(doctorId);
  }

  async listDoctorSlots(
    doctorId: string,
    options?: { onlyAvailable?: boolean; date?: string }
  ): Promise<DoctorSlotRecord[]> {
    return this.data.slots
      .filter((s) => s.doctorId === doctorId)
      .filter((s) => (!options?.onlyAvailable ? true : s.status === 'available'))
      .filter((s) => (!options?.date ? true : toClinicDateKey(s.startTime) === options.date))
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }

  async createDoctorSlot(doctorId: string, startTime: string, endTime: string): Promise<DoctorSlotRecord> {
    const doc = this.data.doctors.find((d) => d.id === doctorId);
    if (!doc) throw new NotFoundError('Doctor not found');
    const startMs = new Date(startTime).getTime();
    const endMs = new Date(endTime).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      throw new AppError('Slot end time must be after start time', 400, 'INVALID_SLOT');
    }

    const overlaps = this.data.slots.some((s) => {
      if (s.doctorId !== doctorId) return false;
      const sStart = new Date(s.startTime).getTime();
      const sEnd = new Date(s.endTime).getTime();
      return startMs < sEnd && endMs > sStart;
    });
    if (overlaps) {
      throw new ConflictError('Slot overlaps with an existing time slot for this doctor');
    }

    const slot: DoctorSlotRecord = {
      id: randomUUID(),
      doctorId,
      startTime: new Date(startMs).toISOString(),
      endTime: new Date(endMs).toISOString(),
      status: 'available',
    };
    this.data.slots.push(slot);
    return slot;
  }

  async updateSlotStatus(
    slotId: string,
    doctorId: string,
    status: SlotStatus
  ): Promise<DoctorSlotRecord | null> {
    const slot = this.data.slots.find((s) => s.id === slotId && s.doctorId === doctorId);
    if (!slot) return null;
    if (slot.status === 'booked' && status !== 'booked') {
      const activeAppt = this.data.appointments.find(
        (a) => a.slotId === slotId && (a.status === 'confirmed' || a.status === 'rescheduled')
      );
      if (activeAppt) {
        throw new ConflictError('Cannot modify a slot with an active booked appointment');
      }
    }
    slot.status = status;
    return slot;
  }

  async bookAppointment(patientId: string, doctorId: string, slotId: string): Promise<AppointmentDetail> {
    const patient = this.data.patients.find((p) => p.id === patientId);
    if (!patient) throw new NotFoundError('Patient profile not found');

    const doctor = this.data.doctors.find((d) => d.id === doctorId && d.isActive);
    if (!doctor) throw new NotFoundError('Active doctor not found');

    const slot = this.data.slots.find((s) => s.id === slotId && s.doctorId === doctorId);
    if (!slot) throw new NotFoundError('Appointment slot not found for this doctor');

    if (slot.status !== 'available') {
      throw new ConflictError('This time slot is no longer available');
    }

    const duplicate = this.data.appointments.some(
      (a) => a.slotId === slotId && (a.status === 'confirmed' || a.status === 'rescheduled')
    );
    if (duplicate) {
      throw new ConflictError('This time slot has already been booked');
    }

    // Also prevent overlapping booked appointments for the doctor
    const targetStart = new Date(slot.startTime).getTime();
    const targetEnd = new Date(slot.endTime).getTime();
    const overlappingDoctorAppt = this.data.appointments.some((a) => {
      if (a.doctorId !== doctorId || (a.status !== 'confirmed' && a.status !== 'rescheduled')) return false;
      const existingSlot = this.data.slots.find((s) => s.id === a.slotId);
      if (!existingSlot) return false;
      const sStart = new Date(existingSlot.startTime).getTime();
      const sEnd = new Date(existingSlot.endTime).getTime();
      return targetStart < sEnd && targetEnd > sStart;
    });
    if (overlappingDoctorAppt) {
      throw new ConflictError('Doctor already has an overlapping appointment during this time');
    }

    slot.status = 'booked';
    const appt: AppointmentRecord = {
      id: randomUUID(),
      patientId,
      doctorId,
      slotId,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };
    this.data.appointments.push(appt);
    return this.buildAppointmentDetail(appt);
  }

  async rescheduleAppointment(
    appointmentId: string,
    patientId: string,
    newSlotId: string
  ): Promise<AppointmentDetail> {
    const appt = this.data.appointments.find((a) => a.id === appointmentId);
    if (!appt) throw new NotFoundError('Appointment not found');
    if (appt.patientId !== patientId) {
      throw new ForbiddenError('You can only reschedule your own appointments');
    }
    if (appt.status === 'cancelled' || appt.status === 'completed') {
      throw new ConflictError(`Cannot reschedule an appointment that is ${appt.status}`);
    }
    if (appt.slotId === newSlotId) {
      throw new ConflictError('Selected slot is already assigned to this appointment');
    }

    const newSlot = this.data.slots.find((s) => s.id === newSlotId && s.doctorId === appt.doctorId);
    if (!newSlot) throw new NotFoundError('New time slot not found for this doctor');
    if (newSlot.status !== 'available') {
      throw new ConflictError('Selected new time slot is not available');
    }

    const oldSlot = this.data.slots.find((s) => s.id === appt.slotId);
    if (oldSlot) oldSlot.status = 'available';
    newSlot.status = 'booked';
    appt.slotId = newSlotId;
    appt.status = 'rescheduled';

    return this.buildAppointmentDetail(appt);
  }

  async cancelAppointment(appointmentId: string, patientId: string): Promise<AppointmentDetail> {
    const appt = this.data.appointments.find((a) => a.id === appointmentId);
    if (!appt) throw new NotFoundError('Appointment not found');
    if (appt.patientId !== patientId) {
      throw new ForbiddenError('You can only cancel your own appointments');
    }
    if (appt.status === 'cancelled') {
      throw new ConflictError('Appointment is already cancelled');
    }
    if (appt.status === 'completed') {
      throw new ConflictError('Completed appointments cannot be cancelled');
    }

    const slot = this.data.slots.find((s) => s.id === appt.slotId);
    if (slot) slot.status = 'available';
    appt.status = 'cancelled';
    return this.buildAppointmentDetail(appt);
  }

  async completeAppointment(appointmentId: string, doctorId: string): Promise<AppointmentDetail> {
    const appt = this.data.appointments.find((a) => a.id === appointmentId);
    if (!appt) throw new NotFoundError('Appointment not found');
    if (appt.doctorId !== doctorId) {
      throw new ForbiddenError('You can only update your own assigned appointments');
    }
    if (appt.status === 'cancelled') {
      throw new ConflictError('Cancelled appointments cannot be marked completed');
    }
    appt.status = 'completed';
    return this.buildAppointmentDetail(appt);
  }

  async listPatientAppointments(patientId: string): Promise<AppointmentDetail[]> {
    return this.data.appointments
      .filter((a) => a.patientId === patientId)
      .map((a) => this.buildAppointmentDetail(a))
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }

  async listDoctorAppointments(doctorId: string): Promise<AppointmentDetail[]> {
    return this.data.appointments
      .filter((a) => a.doctorId === doctorId)
      .map((a) => this.buildAppointmentDetail(a))
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }

  async getAppointmentById(appointmentId: string): Promise<AppointmentDetail | null> {
    const appt = this.data.appointments.find((a) => a.id === appointmentId);
    return appt ? this.buildAppointmentDetail(appt) : null;
  }

  async doctorHasPatient(doctorId: string, patientId: string): Promise<boolean> {
    return this.data.appointments.some((a) => a.doctorId === doctorId && a.patientId === patientId);
  }

  async createOrUpdateSymptom(input: CreateSymptomInput): Promise<SymptomRecord> {
    const appt = this.data.appointments.find((a) => a.id === input.appointmentId);
    if (!appt) throw new NotFoundError('Appointment not found');
    if (appt.patientId !== input.patientId) {
      throw new ForbiddenError('Cannot submit symptoms for another patient appointment');
    }

    const record: SymptomRecord = {
      id: randomUUID(),
      ...input,
      createdAt: new Date().toISOString(),
    };
    this.data.symptoms.push(record);
    return record;
  }

  async getSymptomsByAppointment(appointmentId: string): Promise<SymptomRecord[]> {
    return this.data.symptoms
      .filter((s) => s.appointmentId === appointmentId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async listPatientSymptoms(
    patientId: string
  ): Promise<Array<SymptomRecord & { doctorName: string; specialization: string; startTime: string }>> {
    return this.data.symptoms
      .filter((s) => s.patientId === patientId)
      .map((s) => {
        const appt = this.data.appointments.find((a) => a.id === s.appointmentId);
        const detail = appt ? this.buildAppointmentDetail(appt) : null;
        return {
          ...s,
          doctorName: detail?.doctorName ?? 'Clinic Doctor',
          specialization: detail?.doctorSpecialization ?? 'General',
          startTime: detail?.startTime ?? s.createdAt,
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async upsertSummary(
    appointmentId: string,
    summaryContent: DoctorSummaryContent
  ): Promise<PatientSummaryRecord> {
    const existing = this.data.summaries.find((s) => s.appointmentId === appointmentId);
    if (existing) {
      existing.summaryContent = summaryContent;
      existing.reviewStatus = 'awaiting_review';
      existing.reviewedBy = null;
      existing.reviewedAt = null;
      existing.doctorComments = '';
      return existing;
    }

    const created: PatientSummaryRecord = {
      id: randomUUID(),
      appointmentId,
      summaryContent,
      reviewStatus: 'awaiting_review',
      reviewedBy: null,
      reviewedAt: null,
      doctorComments: '',
      createdAt: new Date().toISOString(),
    };
    this.data.summaries.push(created);
    return created;
  }

  async getSummaryByAppointment(appointmentId: string): Promise<PatientSummaryRecord | null> {
    const summary = this.data.summaries.find((s) => s.appointmentId === appointmentId);
    if (!summary) return null;
    const reviewer = summary.reviewedBy
      ? this.data.doctors.find((d) => d.id === summary.reviewedBy)
      : null;
    const reviewerUser = reviewer ? this.data.users.find((u) => u.id === reviewer.userId) : null;
    return {
      ...summary,
      reviewedByName: reviewerUser?.fullName ?? null,
    };
  }

  async getSummaryById(summaryId: string): Promise<PatientSummaryRecord | null> {
    const summary = this.data.summaries.find((s) => s.id === summaryId);
    if (!summary) return null;
    return this.getSummaryByAppointment(summary.appointmentId);
  }

  async reviewSummary(
    summaryId: string,
    doctorId: string,
    doctorComments: string
  ): Promise<PatientSummaryRecord | null> {
    const summary = this.data.summaries.find((s) => s.id === summaryId);
    if (!summary) return null;
    const appt = this.data.appointments.find((a) => a.id === summary.appointmentId);
    if (!appt || appt.doctorId !== doctorId) {
      throw new ForbiddenError('You can only review summaries for your assigned appointments');
    }

    const now = new Date().toISOString();
    summary.reviewStatus = 'reviewed';
    summary.reviewedBy = doctorId;
    summary.reviewedAt = now;
    summary.doctorComments = doctorComments.trim();
    summary.summaryContent = {
      ...summary.summaryContent,
      doctorReview: {
        ...summary.summaryContent.doctorReview,
        reviewStatus: 'reviewed',
        doctorComments: doctorComments.trim() || 'Reviewed by attending doctor',
      },
    };
    return this.getSummaryByAppointment(summary.appointmentId);
  }

  async addConsultationNote(
    appointmentId: string,
    doctorId: string,
    notes: string
  ): Promise<ConsultationNoteRecord> {
    const appt = this.data.appointments.find((a) => a.id === appointmentId);
    if (!appt) throw new NotFoundError('Appointment not found');
    if (appt.doctorId !== doctorId) {
      throw new ForbiddenError('You can only add consultation notes to your assigned appointments');
    }
    const doc = this.data.doctors.find((d) => d.id === doctorId);
    const docUser = doc ? this.data.users.find((u) => u.id === doc.userId) : null;
    const record: ConsultationNoteRecord = {
      id: randomUUID(),
      appointmentId,
      doctorId,
      doctorName: docUser?.fullName ?? 'Doctor',
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };
    this.data.notes.push(record);
    return record;
  }

  async listConsultationNotes(appointmentId: string): Promise<ConsultationNoteRecord[]> {
    return this.data.notes
      .filter((n) => n.appointmentId === appointmentId)
      .map((n) => {
        const doc = this.data.doctors.find((d) => d.id === n.doctorId);
        const docUser = doc ? this.data.users.find((u) => u.id === doc.userId) : null;
        return { ...n, doctorName: docUser?.fullName ?? 'Doctor' };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async listAllPatients(query?: string): Promise<Array<PatientWithUser & { appointmentCount: number }>> {
    const q = query?.trim().toLowerCase();
    return this.data.patients
      .map((p) => {
        const user = this.data.users.find((u) => u.id === p.userId)!;
        const appointmentCount = this.data.appointments.filter((a) => a.patientId === p.id).length;
        return {
          ...p,
          fullName: user.fullName,
          email: user.email,
          isActive: user.isActive,
          createdAt: user.createdAt,
          appointmentCount,
        };
      })
      .filter((p) =>
        !q
          ? true
          : p.fullName.toLowerCase().includes(q) ||
            p.email.toLowerCase().includes(q) ||
            p.phone.toLowerCase().includes(q)
      );
  }

  async setPatientActive(patientId: string, isActive: boolean): Promise<PatientWithUser | null> {
    const p = this.data.patients.find((pt) => pt.id === patientId);
    if (!p) return null;
    const user = this.data.users.find((u) => u.id === p.userId);
    if (!user) return null;
    user.isActive = isActive;
    return {
      ...p,
      fullName: user.fullName,
      email: user.email,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }

  async listAllAppointments(status?: AppointmentStatus): Promise<AppointmentDetail[]> {
    return this.data.appointments
      .filter((a) => (!status ? true : a.status === status))
      .map((a) => this.buildAppointmentDetail(a))
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  }

  async getClinicStats() {
    const todayKey = todayClinicDateKey();
    const details = this.data.appointments.map((a) => this.buildAppointmentDetail(a));
    const todayAppointments = details.filter(
      (a) => toClinicDateKey(a.startTime) === todayKey && a.status !== 'cancelled'
    ).length;
    const upcomingAppointments = details.filter(
      (a) => (a.status === 'confirmed' || a.status === 'rescheduled') && new Date(a.startTime).getTime() >= Date.now() - 3600000
    ).length;
    const completedAppointments = details.filter((a) => a.status === 'completed').length;
    const cancelledAppointments = details.filter((a) => a.status === 'cancelled').length;
    const pendingSummaries = this.data.summaries.filter((s) => s.reviewStatus === 'awaiting_review').length;

    const specMap = new Map<string, number>();
    for (const d of details) {
      specMap.set(d.doctorSpecialization, (specMap.get(d.doctorSpecialization) ?? 0) + 1);
    }

    const sevMap = new Map<string, number>([
      ['Mild', 0],
      ['Moderate', 0],
      ['Severe', 0],
    ]);
    for (const s of this.data.symptoms) {
      sevMap.set(s.severity, (sevMap.get(s.severity) ?? 0) + 1);
    }

    return {
      totalDoctors: this.data.doctors.length,
      activeDoctors: this.data.doctors.filter((d) => d.isActive).length,
      totalPatients: this.data.patients.length,
      todayAppointments,
      upcomingAppointments,
      completedAppointments,
      cancelledAppointments,
      pendingSummaries,
      specializationBreakdown: Array.from(specMap.entries()).map(([specialization, count]) => ({
        specialization,
        count,
      })),
      severityBreakdown: Array.from(sevMap.entries()).map(([severity, count]) => ({
        severity,
        count,
      })),
    };
  }

  async recordAuditLog(
    userId: string | null,
    action: string,
    resourceType: string,
    resourceId: string | null = null
  ): Promise<void> {
    this.data.auditLogs.unshift({
      id: randomUUID(),
      userId,
      action,
      resourceType,
      resourceId,
      createdAt: new Date().toISOString(),
    });
    if (this.data.auditLogs.length > 500) {
      this.data.auditLogs.length = 500;
    }
  }

  async listAuditLogs(limit = 50): Promise<AuditLogRecord[]> {
    return this.data.auditLogs.slice(0, limit);
  }

  async ping(): Promise<boolean> {
    return true;
  }
}
