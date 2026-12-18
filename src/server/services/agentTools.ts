import type { AuthUser, ToolExecutionEvent } from '../../shared/types.js';
import type { ClinicRepository } from '../repositories/types.js';
import { ForbiddenError } from '../utils/errors.js';
import { formatClinicDateTime, formatClinicTime } from '../utils/timezone.js';
import { evaluateEmergencySigns } from './safetyService.js';
import { SummaryService } from './summaryService.js';

export const CLINICFLOW_TOOL_DECLARATIONS = [
  {
    type: 'function' as const,
    name: 'search_doctors',
    description: 'Search active clinic doctors by medical specialization or name.',
    parameters: {
      type: 'object',
      properties: {
        specialization: {
          type: 'string',
          description: 'Medical specialization such as General Physician, Dermatologist, or Dentist.',
        },
        query: {
          type: 'string',
          description: 'Optional doctor name or keyword.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'get_doctor_details',
    description: 'Retrieve full profile details for a specific doctor by doctorId.',
    parameters: {
      type: 'object',
      properties: {
        doctorId: { type: 'string', description: 'UUID of the doctor.' },
      },
      required: ['doctorId'],
    },
  },
  {
    type: 'function' as const,
    name: 'check_availability',
    description: 'Retrieve available appointment slots from the database for a given doctor.',
    parameters: {
      type: 'object',
      properties: {
        doctorId: { type: 'string', description: 'UUID of the doctor.' },
        date: { type: 'string', description: 'Optional Asia/Kolkata date filter (YYYY-MM-DD).' },
      },
      required: ['doctorId'],
    },
  },
  {
    type: 'function' as const,
    name: 'book_appointment',
    description:
      'Reserve a specific slot and book an appointment for the authenticated patient. Only call after the patient explicitly confirms doctor, date/time, and slot.',
    parameters: {
      type: 'object',
      properties: {
        doctorId: { type: 'string', description: 'UUID of the selected doctor.' },
        slotId: { type: 'string', description: 'UUID of the selected available slot.' },
        confirmed: {
          type: 'boolean',
          description: 'Must be true only after explicit patient confirmation.',
        },
      },
      required: ['doctorId', 'slotId', 'confirmed'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_patient_appointments',
    description: 'Retrieve appointments belonging to the authenticated patient.',
    parameters: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          description: 'Optional status filter: confirmed, rescheduled, completed, cancelled.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'reschedule_appointment',
    description: 'Atomically reschedule an existing patient appointment to a new available slot.',
    parameters: {
      type: 'object',
      properties: {
        appointmentId: { type: 'string', description: 'UUID of the appointment to reschedule.' },
        newSlotId: { type: 'string', description: 'UUID of the new available slot.' },
        confirmed: { type: 'boolean', description: 'Must be true after explicit confirmation.' },
      },
      required: ['appointmentId', 'newSlotId', 'confirmed'],
    },
  },
  {
    type: 'function' as const,
    name: 'cancel_appointment',
    description: 'Cancel an existing patient appointment and release the slot.',
    parameters: {
      type: 'object',
      properties: {
        appointmentId: { type: 'string', description: 'UUID of the appointment to cancel.' },
        confirmed: { type: 'boolean', description: 'Must be true after explicit confirmation.' },
      },
      required: ['appointmentId', 'confirmed'],
    },
  },
  {
    type: 'function' as const,
    name: 'collect_symptoms',
    description:
      'Save patient-reported symptoms associated with an upcoming appointment. Never diagnose.',
    parameters: {
      type: 'object',
      properties: {
        appointmentId: {
          type: 'string',
          description: 'UUID of the upcoming appointment. If omitted, uses the next active appointment.',
        },
        mainSymptoms: { type: 'string', description: 'Primary symptom(s) reported by the patient.' },
        description: { type: 'string', description: 'Detailed description in the patient words.' },
        duration: { type: 'string', description: 'How long symptoms have lasted.' },
        severity: {
          type: 'string',
          description: 'Must be one of Mild, Moderate, Severe.',
        },
        associatedSymptoms: { type: 'string', description: 'Additional associated symptoms.' },
        medicalHistory: { type: 'string', description: 'Relevant patient-reported medical history.' },
        medications: { type: 'string', description: 'Current medications if voluntarily provided.' },
        additionalComments: { type: 'string', description: 'Any additional comments.' },
      },
      required: ['mainSymptoms', 'description', 'duration', 'severity'],
    },
  },
  {
    type: 'function' as const,
    name: 'generate_doctor_summary',
    description: 'Generate and store a structured doctor-ready summary awaiting doctor review.',
    parameters: {
      type: 'object',
      properties: {
        appointmentId: { type: 'string', description: 'UUID of the appointment with submitted symptoms.' },
      },
      required: ['appointmentId'],
    },
  },
  {
    type: 'function' as const,
    name: 'check_emergency_signs',
    description:
      'Evaluate reported symptoms against predefined emergency red-flag rules (chest pain, breathing difficulty, stroke signs, severe bleeding).',
    parameters: {
      type: 'object',
      properties: {
        symptomText: { type: 'string', description: 'The symptom text to screen.' },
      },
      required: ['symptomText'],
    },
  },
];

export const TOOL_STATUS_LABELS: Record<string, string> = {
  search_doctors: 'Searching doctors...',
  get_doctor_details: 'Loading doctor profile...',
  check_availability: 'Checking available slots...',
  book_appointment: 'Reserving appointment...',
  get_patient_appointments: 'Loading your appointments...',
  reschedule_appointment: 'Rescheduling appointment...',
  cancel_appointment: 'Cancelling appointment...',
  collect_symptoms: 'Saving symptoms...',
  generate_doctor_summary: 'Preparing doctor summary...',
  check_emergency_signs: 'Screening safety warning signs...',
};

export async function executeAgentTool(
  toolName: string,
  rawArgs: Record<string, unknown>,
  actor: AuthUser,
  repo: ClinicRepository
): Promise<{
  output: unknown;
  event: ToolExecutionEvent;
  emergencyAlert?: { triggered: boolean; message: string; flags: string[] } | null;
}> {
  const label = TOOL_STATUS_LABELS[toolName] || `Running ${toolName}...`;

  if (!actor.patientId) {
    throw new ForbiddenError('ClinicFlow Assistant appointment actions require a patient account');
  }
  const patientId = actor.patientId;

  try {
    switch (toolName) {
      case 'search_doctors': {
        const docs = await repo.listDoctors({
          specialization: typeof rawArgs.specialization === 'string' ? rawArgs.specialization : undefined,
          query: typeof rawArgs.query === 'string' ? rawArgs.query : undefined,
        });
        const result = docs.map((d) => ({
          doctorId: d.id,
          fullName: d.fullName,
          specialization: d.specialization,
          qualification: d.qualification,
          experienceYears: d.experience,
          consultationMinutes: d.consultationDuration,
          availableSlotsCount: d.availableSlotsCount ?? 0,
        }));
        return {
          output: { doctors: result },
          event: { name: toolName, label, status: 'completed', summary: `Found ${result.length} doctor(s)` },
        };
      }

      case 'get_doctor_details': {
        const doctorId = String(rawArgs.doctorId || '');
        const doc = await repo.getDoctorById(doctorId);
        if (!doc) {
          return {
            output: { error: 'Doctor not found' },
            event: { name: toolName, label, status: 'error', summary: 'Doctor not found' },
          };
        }
        return {
          output: {
            doctorId: doc.id,
            fullName: doc.fullName,
            specialization: doc.specialization,
            qualification: doc.qualification,
            experienceYears: doc.experience,
            consultationMinutes: doc.consultationDuration,
            bio: doc.bio,
          },
          event: { name: toolName, label, status: 'completed', summary: doc.fullName },
        };
      }

      case 'check_availability': {
        const doctorId = String(rawArgs.doctorId || '');
        const date = typeof rawArgs.date === 'string' ? rawArgs.date : undefined;
        const slots = await repo.listDoctorSlots(doctorId, { onlyAvailable: true, date });
        const formatted = slots.map((s) => ({
          slotId: s.id,
          startTimeIso: s.startTime,
          displayIst: `${formatClinicDateTime(s.startTime)} - ${formatClinicTime(s.endTime)} IST`,
        }));
        return {
          output: { doctorId, availableSlots: formatted },
          event: {
            name: toolName,
            label,
            status: 'completed',
            summary: `${formatted.length} available slot(s)`,
          },
        };
      }

      case 'book_appointment': {
        if (rawArgs.confirmed !== true) {
          return {
            output: {
              error: 'Confirmation required. Summarize the doctor and time slot and ask the patient to confirm first.',
            },
            event: { name: toolName, label, status: 'error', summary: 'Awaiting confirmation' },
          };
        }
        const doctorId = String(rawArgs.doctorId || '');
        const slotId = String(rawArgs.slotId || '');
        const appt = await repo.bookAppointment(patientId, doctorId, slotId);
        await repo.recordAuditLog(actor.id, 'AI_APPOINTMENT_BOOKED', 'appointment', appt.id);
        return {
          output: {
            booked: true,
            appointmentId: appt.id,
            doctorName: appt.doctorName,
            specialization: appt.doctorSpecialization,
            dateTimeIst: `${formatClinicDateTime(appt.startTime)} IST`,
            status: appt.status,
          },
          event: { name: toolName, label, status: 'completed', summary: `Confirmed with ${appt.doctorName}` },
        };
      }

      case 'get_patient_appointments': {
        const statusFilter = typeof rawArgs.status === 'string' ? rawArgs.status.toLowerCase() : undefined;
        const appts = await repo.listPatientAppointments(patientId);
        const filtered = statusFilter ? appts.filter((a) => a.status === statusFilter) : appts;
        return {
          output: {
            appointments: filtered.map((a) => ({
              appointmentId: a.id,
              doctorId: a.doctorId,
              doctorName: a.doctorName,
              specialization: a.doctorSpecialization,
              dateTimeIst: `${formatClinicDateTime(a.startTime)} IST`,
              status: a.status,
              hasSymptoms: a.hasSymptoms,
            })),
          },
          event: {
            name: toolName,
            label,
            status: 'completed',
            summary: `${filtered.length} appointment(s)`,
          },
        };
      }

      case 'reschedule_appointment': {
        if (rawArgs.confirmed !== true) {
          return {
            output: { error: 'Ask the patient to confirm the new slot before rescheduling.' },
            event: { name: toolName, label, status: 'error', summary: 'Awaiting confirmation' },
          };
        }
        const appointmentId = String(rawArgs.appointmentId || '');
        const newSlotId = String(rawArgs.newSlotId || '');
        const updated = await repo.rescheduleAppointment(appointmentId, patientId, newSlotId);
        await repo.recordAuditLog(actor.id, 'AI_APPOINTMENT_RESCHEDULED', 'appointment', updated.id);
        return {
          output: {
            rescheduled: true,
            appointmentId: updated.id,
            doctorName: updated.doctorName,
            newDateTimeIst: `${formatClinicDateTime(updated.startTime)} IST`,
            status: updated.status,
          },
          event: { name: toolName, label, status: 'completed', summary: 'Rescheduled' },
        };
      }

      case 'cancel_appointment': {
        if (rawArgs.confirmed !== true) {
          return {
            output: { error: 'Ask the patient to confirm before cancelling the appointment.' },
            event: { name: toolName, label, status: 'error', summary: 'Awaiting confirmation' },
          };
        }
        const appointmentId = String(rawArgs.appointmentId || '');
        const cancelled = await repo.cancelAppointment(appointmentId, patientId);
        await repo.recordAuditLog(actor.id, 'AI_APPOINTMENT_CANCELLED', 'appointment', cancelled.id);
        return {
          output: {
            cancelled: true,
            appointmentId: cancelled.id,
            doctorName: cancelled.doctorName,
            status: cancelled.status,
          },
          event: { name: toolName, label, status: 'completed', summary: 'Cancelled & slot released' },
        };
      }

      case 'collect_symptoms': {
        let appointmentId = typeof rawArgs.appointmentId === 'string' ? rawArgs.appointmentId : '';
        if (!appointmentId) {
          const appts = await repo.listPatientAppointments(patientId);
          const active = appts.find((a) => a.status === 'confirmed' || a.status === 'rescheduled');
          if (!active) {
            return {
              output: {
                error:
                  'No active upcoming appointment found to attach symptoms to. Offer to book an appointment first.',
              },
              event: { name: toolName, label, status: 'error', summary: 'No upcoming appointment' },
            };
          }
          appointmentId = active.id;
        }

        const rawSeverity = String(rawArgs.severity || 'Moderate');
        const severity =
          rawSeverity === 'Mild' || rawSeverity === 'Moderate' || rawSeverity === 'Severe'
            ? rawSeverity
            : 'Moderate';

        const mainSymptoms = String(rawArgs.mainSymptoms || '').trim();
        const description = String(rawArgs.description || mainSymptoms).trim();
        const duration = String(rawArgs.duration || 'Not specified').trim();
        const associatedSymptoms = String(rawArgs.associatedSymptoms || '').trim();
        const medicalHistory = String(rawArgs.medicalHistory || '').trim();
        const medications = String(rawArgs.medications || '').trim();
        const additionalComments = String(rawArgs.additionalComments || '').trim();

        const safety = evaluateEmergencySigns(mainSymptoms, description, associatedSymptoms, additionalComments);
        const saved = await repo.createOrUpdateSymptom({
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
        await repo.recordAuditLog(actor.id, 'AI_SYMPTOMS_COLLECTED', 'symptom', saved.id);

        return {
          output: {
            saved: true,
            symptomId: saved.id,
            appointmentId,
            escalationStatus: saved.escalationStatus,
            emergencyGuidance: safety.emergencyMessage,
          },
          event: { name: toolName, label, status: 'completed', summary: 'Symptoms recorded' },
          emergencyAlert: safety.isEmergency
            ? { triggered: true, message: safety.emergencyMessage!, flags: safety.flags }
            : null,
        };
      }

      case 'generate_doctor_summary': {
        const appointmentId = String(rawArgs.appointmentId || '');
        const summaryService = new SummaryService(repo);
        const summary = await summaryService.generateForAppointment(appointmentId, actor.id);
        return {
          output: {
            generated: true,
            summaryId: summary.id,
            appointmentId,
            reviewStatus: summary.reviewStatus,
            disclaimer: summary.summaryContent.disclaimer,
          },
          event: { name: toolName, label, status: 'completed', summary: 'Summary awaiting doctor review' },
        };
      }

      case 'check_emergency_signs': {
        const text = String(rawArgs.symptomText || '');
        const safety = evaluateEmergencySigns(text);
        return {
          output: safety,
          event: {
            name: toolName,
            label,
            status: 'completed',
            summary: safety.isEmergency ? 'Emergency warning signs detected' : 'No predefined red flags matched',
          },
          emergencyAlert: safety.isEmergency
            ? { triggered: true, message: safety.emergencyMessage!, flags: safety.flags }
            : null,
        };
      }

      default:
        return {
          output: { error: `Unknown tool: ${toolName}` },
          event: { name: toolName, label, status: 'error', summary: 'Unknown tool' },
        };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tool execution error';
    return {
      output: { error: message },
      event: { name: toolName, label, status: 'error', summary: message },
    };
  }
}
