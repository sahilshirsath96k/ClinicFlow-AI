import type {
  AppointmentDetail,
  DoctorSummaryContent,
  PatientSummaryRecord,
  SymptomRecord,
} from '../../shared/types.js';
import type { ClinicRepository } from '../repositories/types.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { formatClinicDateTime } from '../utils/timezone.js';
import { getConfiguredGeminiModel, getGeminiClient, isGeminiConfigured, validateConfiguredModel } from './geminiClient.js';

export const MANDATORY_SUMMARY_DISCLAIMER =
  'AI-generated patient-reported information. Not a medical diagnosis. Requires doctor review.';

export class SummaryService {
  constructor(private repo: ClinicRepository) {}

  private buildDeterministicSummary(
    appointment: AppointmentDetail,
    latestSymptom: SymptomRecord
  ): DoctorSummaryContent {
    const missing: string[] = [];
    if (!latestSymptom.associatedSymptoms.trim()) missing.push('Associated symptoms');
    if (!latestSymptom.medicalHistory.trim()) missing.push('Relevant medical history');
    if (!latestSymptom.medications.trim()) missing.push('Current medications');
    if (!latestSymptom.additionalComments.trim()) missing.push('Additional patient comments');

    return {
      disclaimer: MANDATORY_SUMMARY_DISCLAIMER,
      patientInformation: {
        patientName: appointment.patientName,
        appointmentDetails: `${appointment.doctorName} · ${formatClinicDateTime(appointment.startTime)} (IST)`,
        doctorSpecialization: appointment.doctorSpecialization,
      },
      reportedSymptoms: {
        mainSymptoms: latestSymptom.mainSymptoms || 'Not provided',
        duration: latestSymptom.duration || 'Not provided',
        severity: latestSymptom.severity || 'Not provided',
        associatedSymptoms: latestSymptom.associatedSymptoms.trim() || 'Not provided',
      },
      relevantHistory: {
        medicalHistory: latestSymptom.medicalHistory.trim() || 'Not provided',
        currentMedications: latestSymptom.medications.trim() || 'Not provided',
      },
      additionalInformation: {
        patientComments: latestSymptom.additionalComments.trim() || 'Not provided',
        missingInformation: missing.length > 0 ? missing.join(', ') : 'None',
      },
      safetyFlags: {
        warningSignsPresent: latestSymptom.redFlags,
        escalationStatus: latestSymptom.escalationStatus,
      },
      doctorReview: {
        generatedTimestamp: new Date().toISOString(),
        reviewStatus: 'awaiting_review',
        doctorComments: 'Not provided',
      },
    };
  }

  async generateForAppointment(appointmentId: string, actorUserId: string): Promise<PatientSummaryRecord> {
    const appointment = await this.repo.getAppointmentById(appointmentId);
    if (!appointment) throw new NotFoundError('Appointment not found');

    const symptoms = await this.repo.getSymptomsByAppointment(appointmentId);
    if (symptoms.length === 0) {
      throw new NotFoundError('No patient-reported symptoms found for this appointment');
    }

    const latest = symptoms[0];
    let summaryContent = this.buildDeterministicSummary(appointment, latest);

    // Token-efficient optional Gemini refinement strictly grounded in submitted facts (never inventing missing info)
    const modelCheck = validateConfiguredModel();
    if (isGeminiConfigured() && modelCheck.ok) {
      try {
        const ai = getGeminiClient();
        const interaction = await ai.interactions.create({
          model: getConfiguredGeminiModel(),
          store: false,
          system_instruction:
            'Format the patient-reported intake fields into concise clinical pre-visit summary text without adding, diagnosing, or inventing any facts. Leave missing fields literally as "Not provided".',
          input: JSON.stringify({
            mainSymptoms: latest.mainSymptoms,
            description: latest.description,
            duration: latest.duration,
            severity: latest.severity,
            associatedSymptoms: latest.associatedSymptoms || 'Not provided',
            medicalHistory: latest.medicalHistory || 'Not provided',
            medications: latest.medications || 'Not provided',
            additionalComments: latest.additionalComments || 'Not provided',
          }),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                conciseMainSymptoms: { type: 'string' },
                conciseAssociated: { type: 'string' },
                conciseHistory: { type: 'string' },
                conciseComments: { type: 'string' },
              },
              required: ['conciseMainSymptoms', 'conciseAssociated', 'conciseHistory', 'conciseComments'],
            },
          },
        });

        const parsedText = interaction.output_text?.trim();
        if (parsedText) {
          const refined = JSON.parse(parsedText) as {
            conciseMainSymptoms?: string;
            conciseAssociated?: string;
            conciseHistory?: string;
            conciseComments?: string;
          };
          summaryContent = {
            ...summaryContent,
            reportedSymptoms: {
              ...summaryContent.reportedSymptoms,
              mainSymptoms: refined.conciseMainSymptoms?.trim() || summaryContent.reportedSymptoms.mainSymptoms,
              associatedSymptoms:
                latest.associatedSymptoms.trim()
                  ? refined.conciseAssociated?.trim() || summaryContent.reportedSymptoms.associatedSymptoms
                  : 'Not provided',
            },
            relevantHistory: {
              ...summaryContent.relevantHistory,
              medicalHistory:
                latest.medicalHistory.trim()
                  ? refined.conciseHistory?.trim() || summaryContent.relevantHistory.medicalHistory
                  : 'Not provided',
            },
            additionalInformation: {
              ...summaryContent.additionalInformation,
              patientComments:
                latest.additionalComments.trim()
                  ? refined.conciseComments?.trim() || summaryContent.additionalInformation.patientComments
                  : 'Not provided',
            },
          };
        }
      } catch {
        // Fallback silently to deterministic non-hallucinated summary when Gemini quota/network is unavailable
      }
    }

    const saved = await this.repo.upsertSummary(appointmentId, summaryContent);
    await this.repo.recordAuditLog(actorUserId, 'SUMMARY_GENERATED', 'patient_summary', saved.id);
    return saved;
  }

  async getSummaryForActor(
    appointmentId: string,
    actor: { role: string; patientId?: string; doctorId?: string }
  ): Promise<PatientSummaryRecord> {
    const appt = await this.repo.getAppointmentById(appointmentId);
    if (!appt) throw new NotFoundError('Appointment not found');

    if (actor.role === 'patient' && appt.patientId !== actor.patientId) {
      throw new ForbiddenError('You can only view summaries for your own appointments');
    }
    if (actor.role === 'doctor' && appt.doctorId !== actor.doctorId) {
      throw new ForbiddenError('Doctors can only view summaries for assigned appointments');
    }

    const summary = await this.repo.getSummaryByAppointment(appointmentId);
    if (!summary) throw new NotFoundError('Summary has not been generated for this appointment yet');
    return summary;
  }

  async reviewSummary(
    summaryId: string,
    doctorId: string,
    actorUserId: string,
    doctorComments: string
  ): Promise<PatientSummaryRecord> {
    const updated = await this.repo.reviewSummary(summaryId, doctorId, doctorComments);
    if (!updated) throw new NotFoundError('Summary not found');
    await this.repo.recordAuditLog(actorUserId, 'SUMMARY_REVIEWED', 'patient_summary', summaryId);
    return updated;
  }
}
