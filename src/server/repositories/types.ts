import type {
  AppointmentDetail,
  AppointmentRecord,
  AppointmentStatus,
  AuditLogRecord,
  AuthUser,
  ConsultationNoteRecord,
  DoctorRecord,
  DoctorSlotRecord,
  DoctorSummaryContent,
  DoctorWithUser,
  EscalationStatus,
  PatientSummaryRecord,
  PatientWithUser,
  SlotStatus,
  SummaryReviewStatus,
  SymptomRecord,
  SymptomSeverity,
  UserRecord,
} from '../../shared/types.js';

export interface CreatePatientInput {
  fullName: string;
  email: string;
  passwordHash: string;
  phone: string;
  dateOfBirth: string;
}

export interface CreateDoctorInput {
  fullName: string;
  email: string;
  passwordHash: string;
  specialization: string;
  qualification: string;
  experience: number;
  consultationDuration: number;
  bio: string;
  avatarUrl?: string;
}

export interface CreateSymptomInput {
  patientId: string;
  appointmentId: string;
  mainSymptoms: string;
  description: string;
  duration: string;
  severity: SymptomSeverity;
  associatedSymptoms: string;
  medicalHistory: string;
  medications: string;
  additionalComments: string;
  redFlags: string[];
  escalationStatus: EscalationStatus;
}

export interface ClinicRepository {
  readonly mode: 'postgres' | 'demo';

  // Users & Auth
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<AuthUser | null>;
  createPatientUser(input: CreatePatientInput): Promise<AuthUser>;
  updatePatientProfile(
    userId: string,
    updates: { fullName?: string; phone?: string; dateOfBirth?: string }
  ): Promise<PatientWithUser | null>;
  getPatientByUserId(userId: string): Promise<PatientWithUser | null>;
  getPatientById(patientId: string): Promise<PatientWithUser | null>;

  // Doctors & Slots
  listDoctors(options?: {
    specialization?: string;
    query?: string;
    includeInactive?: boolean;
  }): Promise<DoctorWithUser[]>;
  getDoctorById(doctorId: string): Promise<DoctorWithUser | null>;
  getDoctorByUserId(userId: string): Promise<DoctorWithUser | null>;
  createDoctor(input: CreateDoctorInput): Promise<DoctorWithUser>;
  updateDoctor(
    doctorId: string,
    updates: Partial<
      Pick<
        DoctorRecord,
        'specialization' | 'qualification' | 'experience' | 'consultationDuration' | 'isActive' | 'bio'
      >
    > & { fullName?: string }
  ): Promise<DoctorWithUser | null>;
  listDoctorSlots(doctorId: string, options?: { onlyAvailable?: boolean; date?: string }): Promise<DoctorSlotRecord[]>;
  createDoctorSlot(doctorId: string, startTime: string, endTime: string): Promise<DoctorSlotRecord>;
  updateSlotStatus(slotId: string, doctorId: string, status: SlotStatus): Promise<DoctorSlotRecord | null>;

  // Appointments (atomic operations)
  bookAppointment(patientId: string, doctorId: string, slotId: string): Promise<AppointmentDetail>;
  rescheduleAppointment(
    appointmentId: string,
    patientId: string,
    newSlotId: string
  ): Promise<AppointmentDetail>;
  cancelAppointment(appointmentId: string, patientId: string): Promise<AppointmentDetail>;
  completeAppointment(appointmentId: string, doctorId: string): Promise<AppointmentDetail>;
  listPatientAppointments(patientId: string): Promise<AppointmentDetail[]>;
  listDoctorAppointments(doctorId: string): Promise<AppointmentDetail[]>;
  getAppointmentById(appointmentId: string): Promise<AppointmentDetail | null>;
  doctorHasPatient(doctorId: string, patientId: string): Promise<boolean>;

  // Symptoms
  createOrUpdateSymptom(input: CreateSymptomInput): Promise<SymptomRecord>;
  getSymptomsByAppointment(appointmentId: string): Promise<SymptomRecord[]>;
  listPatientSymptoms(patientId: string): Promise<Array<SymptomRecord & { doctorName: string; specialization: string; startTime: string }>>;

  // Summaries
  upsertSummary(
    appointmentId: string,
    summaryContent: DoctorSummaryContent
  ): Promise<PatientSummaryRecord>;
  getSummaryByAppointment(appointmentId: string): Promise<PatientSummaryRecord | null>;
  getSummaryById(summaryId: string): Promise<PatientSummaryRecord | null>;
  reviewSummary(
    summaryId: string,
    doctorId: string,
    doctorComments: string
  ): Promise<PatientSummaryRecord | null>;

  // Consultation Notes
  addConsultationNote(
    appointmentId: string,
    doctorId: string,
    notes: string
  ): Promise<ConsultationNoteRecord>;
  listConsultationNotes(appointmentId: string): Promise<ConsultationNoteRecord[]>;

  // Admin & Analytics
  listAllPatients(query?: string): Promise<Array<PatientWithUser & { appointmentCount: number }>>;
  setPatientActive(patientId: string, isActive: boolean): Promise<PatientWithUser | null>;
  listAllAppointments(status?: AppointmentStatus): Promise<AppointmentDetail[]>;
  getClinicStats(): Promise<{
    totalDoctors: number;
    activeDoctors: number;
    totalPatients: number;
    todayAppointments: number;
    upcomingAppointments: number;
    completedAppointments: number;
    cancelledAppointments: number;
    pendingSummaries: number;
    specializationBreakdown: Array<{ specialization: string; count: number }>;
    severityBreakdown: Array<{ severity: string; count: number }>;
  }>;

  // Audit logs
  recordAuditLog(
    userId: string | null,
    action: string,
    resourceType: string,
    resourceId?: string | null
  ): Promise<void>;
  listAuditLogs(limit?: number): Promise<AuditLogRecord[]>;

  // Health
  ping(): Promise<boolean>;
}
