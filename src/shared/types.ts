export type UserRole = 'patient' | 'doctor' | 'admin';

export type SlotStatus = 'available' | 'booked' | 'blocked';

export type AppointmentStatus = 'confirmed' | 'cancelled' | 'completed' | 'rescheduled';

export type SymptomSeverity = 'Mild' | 'Moderate' | 'Severe';

export type SummaryReviewStatus = 'awaiting_review' | 'reviewed';

export type EscalationStatus = 'routine' | 'urgent_emergency';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  patientId?: string;
  doctorId?: string;
}

export interface UserRecord extends AuthUser {
  passwordHash: string;
}

export interface PatientRecord {
  id: string;
  userId: string;
  phone: string;
  dateOfBirth: string;
}

export interface PatientWithUser extends PatientRecord {
  fullName: string;
  email: string;
  isActive: boolean;
  createdAt: string;
}

export interface DoctorRecord {
  id: string;
  userId: string;
  specialization: string;
  qualification: string;
  experience: number;
  consultationDuration: number;
  isActive: boolean;
  bio: string;
  avatarUrl: string | null;
}

export interface DoctorWithUser extends DoctorRecord {
  fullName: string;
  email: string;
  availableSlotsCount?: number;
}

export interface DoctorSlotRecord {
  id: string;
  doctorId: string;
  startTime: string;
  endTime: string;
  status: SlotStatus;
}

export interface AppointmentRecord {
  id: string;
  patientId: string;
  doctorId: string;
  slotId: string;
  status: AppointmentStatus;
  createdAt: string;
}

export interface AppointmentDetail extends AppointmentRecord {
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  patientDob: string;
  doctorName: string;
  doctorSpecialization: string;
  doctorQualification: string;
  doctorAvatarUrl: string;
  startTime: string;
  endTime: string;
  hasSymptoms: boolean;
  hasSummary: boolean;
  summaryStatus?: SummaryReviewStatus | null;
  escalationStatus?: EscalationStatus | null;
  notesCount?: number;
}

export interface SymptomRecord {
  id: string;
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
  createdAt: string;
}

export interface DoctorSummaryContent {
  disclaimer: string;
  patientInformation: {
    patientName: string;
    appointmentDetails: string;
    doctorSpecialization: string;
  };
  reportedSymptoms: {
    mainSymptoms: string;
    duration: string;
    severity: string;
    associatedSymptoms: string;
  };
  relevantHistory: {
    medicalHistory: string;
    currentMedications: string;
  };
  additionalInformation: {
    patientComments: string;
    missingInformation: string;
  };
  safetyFlags: {
    warningSignsPresent: string[];
    escalationStatus: EscalationStatus;
  };
  doctorReview: {
    generatedTimestamp: string;
    reviewStatus: SummaryReviewStatus;
    doctorComments: string;
  };
}

export interface PatientSummaryRecord {
  id: string;
  appointmentId: string;
  summaryContent: DoctorSummaryContent;
  reviewStatus: SummaryReviewStatus;
  reviewedBy: string | null;
  reviewedByName?: string | null;
  reviewedAt: string | null;
  doctorComments: string;
  createdAt: string;
}

export interface ConsultationNoteRecord {
  id: string;
  appointmentId: string;
  doctorId: string;
  doctorName?: string;
  notes: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  userId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  createdAt: string;
}

export interface ToolExecutionEvent {
  name: string;
  label: string;
  status: 'completed' | 'error';
  summary?: string;
}

export interface AssistantChatResponse {
  sessionId: string;
  reply: string;
  toolsExecuted: ToolExecutionEvent[];
  emergencyAlert: {
    triggered: boolean;
    message: string;
    flags: string[];
  } | null;
  quotaFallback?: boolean;
  errorCode?: string;
  suggestedActions?: Array<{ label: string; path: string }>;
}

export interface ClinicHealthStatus {
  ok: boolean;
  mode: 'postgres' | 'demo' | 'misconfigured';
  databaseConnected: boolean;
  geminiConfigured: boolean;
  geminiModel: string;
  timezone: string;
  error?: string;
  warning?: string;
}
