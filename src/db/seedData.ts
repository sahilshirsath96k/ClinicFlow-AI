import bcrypt from 'bcryptjs';
import type {
  AppointmentRecord,
  AuditLogRecord,
  ConsultationNoteRecord,
  DoctorRecord,
  DoctorSlotRecord,
  PatientRecord,
  PatientSummaryRecord,
  SymptomRecord,
  UserRecord,
} from '../shared/types.js';

export const DEMO_PASSWORD_PLAINTEXT = 'ClinicFlow@2026';

export interface SeedDataset {
  users: UserRecord[];
  patients: PatientRecord[];
  doctors: DoctorRecord[];
  slots: DoctorSlotRecord[];
  appointments: AppointmentRecord[];
  symptoms: SymptomRecord[];
  summaries: PatientSummaryRecord[];
  notes: ConsultationNoteRecord[];
  auditLogs: AuditLogRecord[];
}

function kolkataIso(dayOffset: number, hour: number, minute = 0): string {
  // Compute date relative to current Asia/Kolkata wall clock
  const now = new Date();
  const istNowStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const [y, m, d] = istNowStr.split('-').map(Number);
  const baseUtc = Date.UTC(y, m - 1, d + dayOffset, hour, minute, 0) - (5 * 60 + 30) * 60 * 1000;
  return new Date(baseUtc).toISOString();
}

export function createSyntheticSeedDataset(): SeedDataset {
  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD_PLAINTEXT, 10);
  const createdAt = kolkataIso(-10, 9, 0);

  // Fixed deterministic UUIDs for synthetic preview records
  const adminUserId = '10000000-0000-4000-8000-000000000001';

  const docUserIds = [
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000003',
  ];
  const docIds = [
    '21000000-0000-4000-8000-000000000001',
    '21000000-0000-4000-8000-000000000002',
    '21000000-0000-4000-8000-000000000003',
  ];

  const patientData = [
    { name: 'Aarav Mehta', email: 'aarav.mehta@patient.demo', phone: '+91 98201 11001', dob: '1992-04-18' },
    { name: 'Sneha Kulkarni', email: 'sneha.kulkarni@patient.demo', phone: '+91 98201 11002', dob: '1988-09-24' },
    { name: 'Vikram Joshi', email: 'vikram.joshi@patient.demo', phone: '+91 98201 11003', dob: '1979-12-03' },
    { name: 'Ananya Nair', email: 'ananya.nair@patient.demo', phone: '+91 98201 11004', dob: '1995-07-11' },
    { name: 'Rohan Verma', email: 'rohan.verma@patient.demo', phone: '+91 98201 11005', dob: '1990-02-27' },
    { name: 'Kavita Iyer', email: 'kavita.iyer@patient.demo', phone: '+91 98201 11006', dob: '1985-06-15' },
    { name: 'Siddharth Rao', email: 'siddharth.rao@patient.demo', phone: '+91 98201 11007', dob: '1998-11-08' },
    { name: 'Meera Gupta', email: 'meera.gupta@patient.demo', phone: '+91 98201 11008', dob: '1974-03-19' },
    { name: 'Kabir Malhotra', email: 'kabir.malhotra@patient.demo', phone: '+91 98201 11009', dob: '1991-08-30' },
    { name: 'Neha Kapoor', email: 'neha.kapoor@patient.demo', phone: '+91 98201 11010', dob: '1994-01-12' },
  ];

  const users: UserRecord[] = [
    {
      id: adminUserId,
      fullName: 'Clinic Operations Admin',
      email: 'admin@clinicflow.demo',
      passwordHash,
      role: 'admin',
      isActive: true,
      createdAt,
    },
    {
      id: docUserIds[0],
      fullName: 'Dr. Amit Sharma',
      email: 'amit.sharma@clinicflow.demo',
      passwordHash,
      role: 'doctor',
      isActive: true,
      createdAt,
      doctorId: docIds[0],
    },
    {
      id: docUserIds[1],
      fullName: 'Dr. Priya Patil',
      email: 'priya.patil@clinicflow.demo',
      passwordHash,
      role: 'doctor',
      isActive: true,
      createdAt,
      doctorId: docIds[1],
    },
    {
      id: docUserIds[2],
      fullName: 'Dr. Rahul Deshmukh',
      email: 'rahul.deshmukh@clinicflow.demo',
      passwordHash,
      role: 'doctor',
      isActive: true,
      createdAt,
      doctorId: docIds[2],
    },
  ];

  const patients: PatientRecord[] = [];
  patientData.forEach((p, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const userId = `30000000-0000-4000-8000-0000000000${num}`;
    const patientId = `31000000-0000-4000-8000-0000000000${num}`;
    users.push({
      id: userId,
      fullName: p.name,
      email: p.email,
      passwordHash,
      role: 'patient',
      isActive: true,
      createdAt,
      patientId,
    });
    patients.push({
      id: patientId,
      userId,
      phone: p.phone,
      dateOfBirth: p.dob,
    });
  });

  const doctors: DoctorRecord[] = [
    {
      id: docIds[0],
      userId: docUserIds[0],
      specialization: 'General Physician',
      qualification: 'MBBS, MD (General Medicine)',
      experience: 12,
      consultationDuration: 30,
      isActive: true,
      bio: 'Primary care specialist focusing on preventive health, acute fevers, headache evaluation, and chronic metabolic care.',
      avatarUrl: null,
    },
    {
      id: docIds[1],
      userId: docUserIds[1],
      specialization: 'Dermatologist',
      qualification: 'MBBS, MD (Dermatology)',
      experience: 9,
      consultationDuration: 30,
      isActive: true,
      bio: 'Clinical dermatologist treating eczema, allergic rashes, acne, scalp disorders, and preventive skin screenings.',
      avatarUrl: null,
    },
    {
      id: docIds[2],
      userId: docUserIds[2],
      specialization: 'Dentist',
      qualification: 'BDS, MDS (Prosthodontics)',
      experience: 10,
      consultationDuration: 30,
      isActive: true,
      bio: 'Restorative and preventive dental specialist managing tooth sensitivity, periodontal care, crowns, and routine checkups.',
      avatarUrl: null,
    },
  ];

  // 18 appointment slots (past completed + today + upcoming days) in Asia/Kolkata
  const slotDefs: Array<{ id: string; doctorIdx: number; dayOffset: number; hour: number; minute: number; status: 'available' | 'booked' }> = [
    // Past completed slots (day -2, -1)
    { id: '40000000-0000-4000-8000-000000000001', doctorIdx: 0, dayOffset: -2, hour: 10, minute: 0, status: 'booked' },
    { id: '40000000-0000-4000-8000-000000000002', doctorIdx: 1, dayOffset: -1, hour: 11, minute: 30, status: 'booked' },
    // Today (day 0)
    { id: '40000000-0000-4000-8000-000000000003', doctorIdx: 0, dayOffset: 0, hour: 10, minute: 0, status: 'booked' },
    { id: '40000000-0000-4000-8000-000000000004', doctorIdx: 0, dayOffset: 0, hour: 11, minute: 0, status: 'available' },
    { id: '40000000-0000-4000-8000-000000000005', doctorIdx: 0, dayOffset: 0, hour: 16, minute: 0, status: 'available' },
    { id: '40000000-0000-4000-8000-000000000006', doctorIdx: 1, dayOffset: 0, hour: 14, minute: 30, status: 'booked' },
    { id: '40000000-0000-4000-8000-000000000007', doctorIdx: 1, dayOffset: 0, hour: 15, minute: 30, status: 'available' },
    { id: '40000000-0000-4000-8000-000000000008', doctorIdx: 2, dayOffset: 0, hour: 17, minute: 0, status: 'booked' },
    { id: '40000000-0000-4000-8000-000000000009', doctorIdx: 2, dayOffset: 0, hour: 18, minute: 0, status: 'available' },
    // Tomorrow (day +1)
    { id: '40000000-0000-4000-8000-000000000010', doctorIdx: 0, dayOffset: 1, hour: 9, minute: 30, status: 'booked' },
    { id: '40000000-0000-4000-8000-000000000011', doctorIdx: 0, dayOffset: 1, hour: 10, minute: 30, status: 'available' },
    { id: '40000000-0000-4000-8000-000000000012', doctorIdx: 0, dayOffset: 1, hour: 15, minute: 0, status: 'available' },
    { id: '40000000-0000-4000-8000-000000000013', doctorIdx: 1, dayOffset: 1, hour: 10, minute: 0, status: 'available' },
    { id: '40000000-0000-4000-8000-000000000014', doctorIdx: 1, dayOffset: 1, hour: 11, minute: 30, status: 'available' },
    { id: '40000000-0000-4000-8000-000000000015', doctorIdx: 2, dayOffset: 1, hour: 11, minute: 0, status: 'available' },
    { id: '40000000-0000-4000-8000-000000000016', doctorIdx: 2, dayOffset: 1, hour: 16, minute: 30, status: 'available' },
    // Day +2
    { id: '40000000-0000-4000-8000-000000000017', doctorIdx: 0, dayOffset: 2, hour: 10, minute: 0, status: 'available' },
    { id: '40000000-0000-4000-8000-000000000018', doctorIdx: 1, dayOffset: 2, hour: 14, minute: 0, status: 'available' },
  ];

  const slots: DoctorSlotRecord[] = slotDefs.map((s) => ({
    id: s.id,
    doctorId: docIds[s.doctorIdx],
    startTime: kolkataIso(s.dayOffset, s.hour, s.minute),
    endTime: kolkataIso(s.dayOffset, s.hour, s.minute + 30),
    status: s.status,
  }));

  const appointments: AppointmentRecord[] = [
    {
      id: '50000000-0000-4000-8000-000000000001',
      patientId: patients[0].id, // Aarav Mehta
      doctorId: docIds[0],
      slotId: slots[0].id, // Completed past
      status: 'completed',
      createdAt: kolkataIso(-4, 14, 20),
    },
    {
      id: '50000000-0000-4000-8000-000000000002',
      patientId: patients[1].id, // Sneha Kulkarni
      doctorId: docIds[1],
      slotId: slots[1].id, // Completed past
      status: 'completed',
      createdAt: kolkataIso(-3, 11, 10),
    },
    {
      id: '50000000-0000-4000-8000-000000000003',
      patientId: patients[0].id, // Aarav Mehta (upcoming today)
      doctorId: docIds[0],
      slotId: slots[2].id,
      status: 'confirmed',
      createdAt: kolkataIso(-1, 18, 0),
    },
    {
      id: '50000000-0000-4000-8000-000000000004',
      patientId: patients[2].id, // Vikram Joshi (today)
      doctorId: docIds[1],
      slotId: slots[5].id,
      status: 'confirmed',
      createdAt: kolkataIso(-1, 19, 15),
    },
    {
      id: '50000000-0000-4000-8000-000000000005',
      patientId: patients[3].id, // Ananya Nair (today)
      doctorId: docIds[2],
      slotId: slots[7].id,
      status: 'confirmed',
      createdAt: kolkataIso(-1, 20, 5),
    },
    {
      id: '50000000-0000-4000-8000-000000000006',
      patientId: patients[4].id, // Rohan Verma (tomorrow)
      doctorId: docIds[0],
      slotId: slots[9].id,
      status: 'confirmed',
      createdAt: kolkataIso(0, 8, 30),
    },
  ];

  const symptoms: SymptomRecord[] = [
    {
      id: '60000000-0000-4000-8000-000000000001',
      patientId: patients[0].id,
      appointmentId: appointments[0].id,
      mainSymptoms: 'Low-grade fever and throat irritation',
      description: 'Mild evening temperature rise with scratchy throat when swallowing.',
      duration: '3 days',
      severity: 'Mild',
      associatedSymptoms: 'Mild fatigue, dry cough',
      medicalHistory: 'Seasonal allergic rhinitis',
      medications: 'Cetirizine 10mg occasionally',
      additionalComments: 'Hydrating well, no shortness of breath.',
      redFlags: [],
      escalationStatus: 'routine',
      createdAt: kolkataIso(-3, 9, 15),
    },
    {
      id: '60000000-0000-4000-8000-000000000002',
      patientId: patients[0].id,
      appointmentId: appointments[2].id,
      mainSymptoms: 'Recurring frontal headache',
      description: 'Throbbing pressure across the forehead worse in the afternoon after screen work.',
      duration: '2 days',
      severity: 'Moderate',
      associatedSymptoms: 'Mild sensitivity to bright office lighting',
      medicalHistory: 'No prior migraines reported',
      medications: 'Not provided',
      additionalComments: 'Looking to discuss preventive eye-strain and tension strategies.',
      redFlags: [],
      escalationStatus: 'routine',
      createdAt: kolkataIso(-1, 18, 30),
    },
    {
      id: '60000000-0000-4000-8000-000000000003',
      patientId: patients[2].id,
      appointmentId: appointments[3].id,
      mainSymptoms: 'Itchy dry patches on forearms',
      description: 'Reddish flaky patches on both forearms that worsen after hot showers.',
      duration: '10 days',
      severity: 'Moderate',
      associatedSymptoms: 'Mild dryness around elbows',
      medicalHistory: 'Mild childhood eczema',
      medications: 'Over-the-counter moisturizer',
      additionalComments: 'Switched laundry detergent two weeks ago.',
      redFlags: [],
      escalationStatus: 'routine',
      createdAt: kolkataIso(-1, 19, 45),
    },
  ];

  const summaries: PatientSummaryRecord[] = [
    {
      id: '70000000-0000-4000-8000-000000000001',
      appointmentId: appointments[0].id,
      reviewStatus: 'reviewed',
      reviewedBy: docIds[0],
      reviewedAt: kolkataIso(-2, 10, 28),
      doctorComments: 'Reviewed intake prior to visit. Advised supportive hydration and rest.',
      createdAt: kolkataIso(-3, 9, 16),
      summaryContent: {
        disclaimer: 'AI-generated patient-reported information. Not a medical diagnosis. Requires doctor review.',
        patientInformation: {
          patientName: 'Aarav Mehta',
          appointmentDetails: `General Physician · ${slots[0].startTime}`,
          doctorSpecialization: 'General Physician',
        },
        reportedSymptoms: {
          mainSymptoms: 'Low-grade fever and throat irritation',
          duration: '3 days',
          severity: 'Mild',
          associatedSymptoms: 'Mild fatigue, dry cough',
        },
        relevantHistory: {
          medicalHistory: 'Seasonal allergic rhinitis',
          currentMedications: 'Cetirizine 10mg occasionally',
        },
        additionalInformation: {
          patientComments: 'Hydrating well, no shortness of breath.',
          missingInformation: 'None',
        },
        safetyFlags: {
          warningSignsPresent: [],
          escalationStatus: 'routine',
        },
        doctorReview: {
          generatedTimestamp: kolkataIso(-3, 9, 16),
          reviewStatus: 'reviewed',
          doctorComments: 'Reviewed intake prior to visit. Advised supportive hydration and rest.',
        },
      },
    },
    {
      id: '70000000-0000-4000-8000-000000000002',
      appointmentId: appointments[2].id,
      reviewStatus: 'awaiting_review',
      reviewedBy: null,
      reviewedAt: null,
      doctorComments: '',
      createdAt: kolkataIso(-1, 18, 32),
      summaryContent: {
        disclaimer: 'AI-generated patient-reported information. Not a medical diagnosis. Requires doctor review.',
        patientInformation: {
          patientName: 'Aarav Mehta',
          appointmentDetails: `General Physician · ${slots[2].startTime}`,
          doctorSpecialization: 'General Physician',
        },
        reportedSymptoms: {
          mainSymptoms: 'Recurring frontal headache',
          duration: '2 days',
          severity: 'Moderate',
          associatedSymptoms: 'Mild sensitivity to bright office lighting',
        },
        relevantHistory: {
          medicalHistory: 'No prior migraines reported',
          currentMedications: 'Not provided',
        },
        additionalInformation: {
          patientComments: 'Looking to discuss preventive eye-strain and tension strategies.',
          missingInformation: 'Current medications',
        },
        safetyFlags: {
          warningSignsPresent: [],
          escalationStatus: 'routine',
        },
        doctorReview: {
          generatedTimestamp: kolkataIso(-1, 18, 32),
          reviewStatus: 'awaiting_review',
          doctorComments: 'Not provided',
        },
      },
    },
    {
      id: '70000000-0000-4000-8000-000000000003',
      appointmentId: appointments[3].id,
      reviewStatus: 'awaiting_review',
      reviewedBy: null,
      reviewedAt: null,
      doctorComments: '',
      createdAt: kolkataIso(-1, 19, 46),
      summaryContent: {
        disclaimer: 'AI-generated patient-reported information. Not a medical diagnosis. Requires doctor review.',
        patientInformation: {
          patientName: 'Vikram Joshi',
          appointmentDetails: `Dermatologist · ${slots[5].startTime}`,
          doctorSpecialization: 'Dermatologist',
        },
        reportedSymptoms: {
          mainSymptoms: 'Itchy dry patches on forearms',
          duration: '10 days',
          severity: 'Moderate',
          associatedSymptoms: 'Mild dryness around elbows',
        },
        relevantHistory: {
          medicalHistory: 'Mild childhood eczema',
          currentMedications: 'Over-the-counter moisturizer',
        },
        additionalInformation: {
          patientComments: 'Switched laundry detergent two weeks ago.',
          missingInformation: 'None',
        },
        safetyFlags: {
          warningSignsPresent: [],
          escalationStatus: 'routine',
        },
        doctorReview: {
          generatedTimestamp: kolkataIso(-1, 19, 46),
          reviewStatus: 'awaiting_review',
          doctorComments: 'Not provided',
        },
      },
    },
  ];

  const notes: ConsultationNoteRecord[] = [
    {
      id: '80000000-0000-4000-8000-000000000001',
      appointmentId: appointments[0].id,
      doctorId: docIds[0],
      notes: 'Patient vitals stable during consultation. Discussed hydration, warm saline gargles, and follow-up if fever persists beyond 5 days.',
      createdAt: kolkataIso(-2, 10, 30),
    },
  ];

  const auditLogs: AuditLogRecord[] = [
    {
      id: '90000000-0000-4000-8000-000000000001',
      userId: adminUserId,
      action: 'DEMO_DATASET_INITIALIZED',
      resourceType: 'system',
      resourceId: null,
      createdAt,
    },
  ];

  return {
    users,
    patients,
    doctors,
    slots,
    appointments,
    symptoms,
    summaries,
    notes,
    auditLogs,
  };
}
