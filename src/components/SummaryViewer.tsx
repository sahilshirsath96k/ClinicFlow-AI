import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { PatientSummaryRecord } from '../shared/types';
import { formatIstDateTime, formatStatusLabel, statusColorClass } from '../client/formatters';

interface SummaryViewerProps {
  summary: PatientSummaryRecord;
}

export function SummaryViewer({ summary }: SummaryViewerProps) {
  const content = summary.summaryContent;
  const isEmergency = content.safetyFlags.escalationStatus === 'urgent_emergency';

  return (
    <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Pre-Consultation Patient Summary</h3>
          <p className="mt-1 text-sm text-slate-600">{content.disclaimer}</p>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium">
          {summary.reviewStatus === 'reviewed' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          ) : (
            <Clock className="h-4 w-4 text-amber-700" />
          )}
          <span className={statusColorClass(summary.reviewStatus)}>
            {formatStatusLabel(summary.reviewStatus)}
          </span>
        </div>
      </div>

      {isEmergency && (
        <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
          <div className="text-sm">
            <p className="font-semibold">Predefined Emergency Warning Signs Flagged</p>
            <p className="mt-1">{content.safetyFlags.warningSignsPresent.join(' · ')}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="space-y-2 border-b border-slate-100 pb-4">
          <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Patient Information
          </h4>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Patient name</dt>
              <dd className="font-medium text-slate-900">{content.patientInformation.patientName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Specialization</dt>
              <dd className="font-medium text-slate-900">{content.patientInformation.doctorSpecialization}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Appointment details</dt>
              <dd className="text-right font-mono text-xs text-slate-800">
                {content.patientInformation.appointmentDetails}
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-2 border-b border-slate-100 pb-4">
          <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Reported Symptoms
          </h4>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Main symptoms</dt>
              <dd className="text-right font-medium text-slate-900">{content.reportedSymptoms.mainSymptoms}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Duration</dt>
              <dd className="text-right text-slate-900">{content.reportedSymptoms.duration}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Severity</dt>
              <dd className={`text-right font-medium ${statusColorClass(content.reportedSymptoms.severity)}`}>
                {content.reportedSymptoms.severity}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Associated symptoms</dt>
              <dd className="text-right text-slate-800">{content.reportedSymptoms.associatedSymptoms}</dd>
            </div>
          </dl>
        </section>

        <section className="space-y-2 border-b border-slate-100 pb-4">
          <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Relevant Patient-Reported History
          </h4>
          <dl className="space-y-1.5 text-sm">
            <div>
              <dt className="text-slate-500">Medical history</dt>
              <dd className="mt-0.5 text-slate-900">{content.relevantHistory.medicalHistory}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Current medications</dt>
              <dd className="mt-0.5 text-slate-900">{content.relevantHistory.currentMedications}</dd>
            </div>
          </dl>
        </section>

        <section className="space-y-2 border-b border-slate-100 pb-4">
          <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Additional Information &amp; Safety Flags
          </h4>
          <dl className="space-y-1.5 text-sm">
            <div>
              <dt className="text-slate-500">Patient comments</dt>
              <dd className="mt-0.5 text-slate-900">{content.additionalInformation.patientComments}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Information still missing</dt>
              <dd className="mt-0.5 text-slate-700">{content.additionalInformation.missingInformation}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Escalation status</dt>
              <dd className={`mt-0.5 font-medium ${statusColorClass(content.safetyFlags.escalationStatus)}`}>
                {formatStatusLabel(content.safetyFlags.escalationStatus)}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="space-y-2 pt-1">
        <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          Doctor Review
        </h4>
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <span className="text-slate-500">Generated: </span>
            <span className="font-mono text-xs text-slate-800">
              {formatIstDateTime(content.doctorReview.generatedTimestamp)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Status: </span>
            <span className={`font-medium ${statusColorClass(summary.reviewStatus)}`}>
              {formatStatusLabel(summary.reviewStatus)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Doctor comments: </span>
            <span className="text-slate-900">{summary.doctorComments || 'Not provided'}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
