import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Plus,
  User,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '../client/api';
import { useAuth } from '../client/AuthContext';
import {
  formatIstDateTime,
  formatIstTime,
  formatStatusLabel,
  statusColorClass,
  toIstDateInput,
} from '../client/formatters';
import { SummaryViewer } from '../components/SummaryViewer';
import type {
  AppointmentDetail,
  ConsultationNoteRecord,
  DoctorSlotRecord,
  PatientSummaryRecord,
  PatientWithUser,
  SymptomRecord,
} from '../shared/types';

interface PageProps {
  navigate: (path: string) => void;
}

export function DoctorDashboardPage({ navigate }: PageProps) {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<AppointmentDetail[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ appointments: AppointmentDetail[] }>('/api/doctor/appointments')
      .then((res) => setAppointments(res.appointments))
      .finally(() => setLoading(false));
  }, []);

  const todayKey = toIstDateInput(new Date().toISOString());
  const todaysAppts = appointments.filter(
    (a) => toIstDateInput(a.startTime) === todayKey && a.status !== 'cancelled'
  );
  const upcomingAppts = appointments.filter(
    (a) => a.status === 'confirmed' || a.status === 'rescheduled'
  );
  const pendingSummaries = appointments.filter((a) => a.summaryStatus === 'awaiting_review');
  const completedCount = appointments.filter((a) => a.status === 'completed').length;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-2xl font-bold text-slate-900">{user?.fullName}</h2>
        <p className="mt-1 text-sm text-slate-600">
          Review assigned patient intake summaries, manage consultations, and update your schedule.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Today&apos;s Appointments</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {todaysAppts.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Upcoming Queue</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {upcomingAppts.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pending AI Summaries</p>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {pendingSummaries.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Completed Visits</p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {completedCount}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Patient Review Queue */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Pending Summary Review Queue
            </h3>
            <button
              type="button"
              onClick={() => navigate('/doctor/summaries')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Open Reviewer →
            </button>
          </div>
          {loading ? (
            <div className="mt-4 h-32 animate-pulse rounded-lg bg-slate-100" />
          ) : pendingSummaries.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              All submitted pre-visit summaries have been reviewed.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {pendingSummaries.map((appt) => (
                <div key={appt.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{appt.patientName}</p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatIstDateTime(appt.startTime)} IST
                    </p>
                    {appt.escalationStatus === 'urgent_emergency' && (
                      <p className="mt-0.5 text-xs font-semibold text-rose-700">
                        Urgent warning flag reported
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/doctor/summaries?appointmentId=${appt.id}`)}
                    className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                  >
                    Review Summary
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Today & Upcoming Schedule */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Assigned Appointments
            </h3>
            <button
              type="button"
              onClick={() => navigate('/doctor/schedule')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Full Schedule →
            </button>
          </div>
          {loading ? (
            <div className="mt-4 h-32 animate-pulse rounded-lg bg-slate-100" />
          ) : appointments.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No appointments assigned yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {appointments.slice(0, 5).map((appt) => (
                <div key={appt.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate(`/doctor/patients/${appt.patientId}`)}
                      className="text-sm font-semibold text-slate-900 hover:text-teal-700 cursor-pointer"
                    >
                      {appt.patientName}
                    </button>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatIstDateTime(appt.startTime)} IST
                    </p>
                  </div>
                  <span className={`text-xs font-semibold ${statusColorClass(appt.status)}`}>
                    {formatStatusLabel(appt.status)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function DoctorSchedulePage({ navigate }: PageProps) {
  const [appointments, setAppointments] = useState<AppointmentDetail[]>([]);
  const [filter, setFilter] = useState<'all' | 'today' | 'upcoming' | 'completed'>('all');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ appointments: AppointmentDetail[] }>('/api/doctor/appointments');
      setAppointments(res.appointments);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const markCompleted = async (id: string) => {
    await apiFetch(`/api/doctor/appointments/${id}/complete`, { method: 'PATCH' });
    setMsg('Appointment marked as completed.');
    await load();
  };

  const todayKey = toIstDateInput(new Date().toISOString());
  const visible = appointments.filter((a) => {
    if (filter === 'today') return toIstDateInput(a.startTime) === todayKey;
    if (filter === 'upcoming') return a.status === 'confirmed' || a.status === 'rescheduled';
    if (filter === 'completed') return a.status === 'completed';
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          {(['all', 'today', 'upcoming', 'completed'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                filter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => navigate('/doctor/availability')}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Manage Availability
        </button>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No appointments in this view.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Time (IST)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Intake / Summary</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((appt) => (
                <tr key={appt.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/doctor/patients/${appt.patientId}`)}
                      className="font-semibold text-slate-900 hover:text-teal-700 cursor-pointer"
                    >
                      {appt.patientName}
                    </button>
                    <p className="text-xs text-slate-500">{appt.patientPhone}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums">
                    {formatIstDateTime(appt.startTime)}
                  </td>
                  <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(appt.status)}`}>
                    {formatStatusLabel(appt.status)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {appt.hasSymptoms ? 'Symptoms submitted' : 'No symptoms'}
                    {appt.summaryStatus ? ` · ${formatStatusLabel(appt.summaryStatus)}` : ''}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      {appt.hasSymptoms && (
                        <button
                          type="button"
                          onClick={() => navigate(`/doctor/summaries?appointmentId=${appt.id}`)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Summary
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate(`/doctor/notes?appointmentId=${appt.id}`)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Notes
                      </button>
                      {(appt.status === 'confirmed' || appt.status === 'rescheduled') && (
                        <button
                          type="button"
                          onClick={() => void markCompleted(appt.id)}
                          className="rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function DoctorPatientDetailsPage({
  patientId,
  navigate,
}: PageProps & { patientId: string }) {
  const [data, setData] = useState<{
    patient: PatientWithUser;
    appointments: AppointmentDetail[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ patient: PatientWithUser; appointments: AppointmentDetail[] }>(
      `/api/doctor/patients/${patientId}`
    )
      .then(setData)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : 'Access denied.'));
  }, [patientId]);

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        {error}
      </div>
    );
  }
  if (!data) {
    return <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate('/doctor/schedule')}
        className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
      >
        ← Back to Schedule
      </button>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-200">
            <User className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">{data.patient.fullName}</h2>
            <p className="text-xs text-slate-600">
              {data.patient.email} · {data.patient.phone} · DOB:{' '}
              <span className="font-mono">{data.patient.dateOfBirth}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Assigned Appointments with You
        </h3>
        <div className="mt-4 divide-y divide-slate-100">
          {data.appointments.map((appt) => (
            <div key={appt.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-mono text-xs font-medium text-slate-900">
                  {formatIstDateTime(appt.startTime)} IST
                </p>
                <p className={`text-xs font-semibold ${statusColorClass(appt.status)}`}>
                  {formatStatusLabel(appt.status)}
                </p>
              </div>
              <div className="flex gap-2">
                {appt.hasSymptoms && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(`/doctor/symptoms?appointmentId=${appt.id}`)}
                      className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Symptoms
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/doctor/summaries?appointmentId=${appt.id}`)}
                      className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      AI Summary
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => navigate(`/doctor/notes?appointmentId=${appt.id}`)}
                  className="rounded bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  Consultation Notes
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DoctorSymptomReviewPage({
  preselectedAppointmentId,
  navigate,
}: PageProps & { preselectedAppointmentId?: string }) {
  const [appointments, setAppointments] = useState<AppointmentDetail[]>([]);
  const [selectedId, setSelectedId] = useState(preselectedAppointmentId || '');
  const [symptoms, setSymptoms] = useState<SymptomRecord[]>([]);

  useEffect(() => {
    apiFetch<{ appointments: AppointmentDetail[] }>('/api/doctor/appointments').then((res) => {
      const withSym = res.appointments.filter((a) => a.hasSymptoms);
      setAppointments(withSym);
      if (!preselectedAppointmentId && withSym[0]) setSelectedId(withSym[0].id);
    });
  }, [preselectedAppointmentId]);

  useEffect(() => {
    if (!selectedId) {
      setSymptoms([]);
      return;
    }
    apiFetch<{ symptoms: SymptomRecord[] }>(`/api/symptoms/${selectedId}`).then((res) =>
      setSymptoms(res.symptoms)
    );
  }, [selectedId]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[260px] flex-1">
          <label htmlFor="doc-sym-select" className="block text-xs font-medium text-slate-500">
            Assigned Appointment with Submitted Symptoms
          </label>
          <select
            id="doc-sym-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {appointments.length === 0 && <option value="">No appointments with symptoms yet</option>}
            {appointments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.patientName} · {formatIstDateTime(a.startTime)} IST
              </option>
            ))}
          </select>
        </div>

        {selectedId && (
          <button
            type="button"
            onClick={() => navigate(`/doctor/summaries?appointmentId=${selectedId}`)}
            className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            Open Structured AI Summary →
          </button>
        )}
      </div>

      {symptoms.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Select an appointment to review patient-reported symptoms, duration, and severity.
        </div>
      ) : (
        symptoms.map((s) => (
          <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
                  <Activity className="h-4 w-4" />
                  <span>Patient-Reported Intake</span>
                </div>
                <h3 className="mt-1 font-display text-lg font-semibold text-slate-900">
                  {s.mainSymptoms}
                </h3>
              </div>
              <div className="text-right text-xs">
                <span className={`font-semibold ${statusColorClass(s.severity)}`}>
                  Severity: {s.severity}
                </span>
                <p className="mt-0.5 text-slate-500">Duration: {s.duration}</p>
              </div>
            </div>

            {s.escalationStatus === 'urgent_emergency' && (
              <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" />
                <span>Emergency red flags detected: {s.redFlags.join('; ')}</span>
              </div>
            )}

            <p className="text-sm text-slate-800">{s.description}</p>

            <div className="grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-slate-500">Associated Symptoms</p>
                <p className="mt-1 text-slate-800">{s.associatedSymptoms || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Medical History</p>
                <p className="mt-1 text-slate-800">{s.medicalHistory || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Current Medications</p>
                <p className="mt-1 text-slate-800">{s.medications || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Patient Comments</p>
                <p className="mt-1 text-slate-800">{s.additionalComments || 'Not provided'}</p>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export function DoctorSummaryReviewPage({
  preselectedAppointmentId,
}: PageProps & { preselectedAppointmentId?: string }) {
  const [appointments, setAppointments] = useState<AppointmentDetail[]>([]);
  const [selectedId, setSelectedId] = useState(preselectedAppointmentId || '');
  const [summary, setSummary] = useState<PatientSummaryRecord | null>(null);
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ appointments: AppointmentDetail[] }>('/api/doctor/appointments').then((res) => {
      const list = res.appointments.filter((a) => a.hasSymptoms || a.hasSummary);
      setAppointments(list);
      if (!preselectedAppointmentId && list[0]) setSelectedId(list[0].id);
    });
  }, [preselectedAppointmentId]);

  const loadSummary = useCallback(async (apptId: string) => {
    if (!apptId) {
      setSummary(null);
      return;
    }
    try {
      const res = await apiFetch<{ summary: PatientSummaryRecord }>(`/api/summaries/${apptId}`);
      setSummary(res.summary);
      setComments(res.summary.doctorComments || '');
    } catch {
      setSummary(null);
    }
  }, []);

  useEffect(() => {
    void loadSummary(selectedId);
  }, [selectedId, loadSummary]);

  const generateNow = async () => {
    if (!selectedId) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ summary: PatientSummaryRecord }>(
        `/api/summaries/${selectedId}/generate`,
        { method: 'POST' }
      );
      setSummary(res.summary);
      setFeedback('Doctor summary generated and ready for review.');
    } finally {
      setSubmitting(false);
    }
  };

  const markReviewed = async (e: FormEvent) => {
    e.preventDefault();
    if (!summary) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ summary: PatientSummaryRecord }>(
        `/api/summaries/${summary.id}/review`,
        {
          method: 'PATCH',
          body: JSON.stringify({ doctorComments: comments }),
        }
      );
      setSummary(res.summary);
      setFeedback('Summary marked as reviewed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[260px] flex-1">
          <label htmlFor="doc-sum-select" className="block text-xs font-medium text-slate-500">
            Select Assigned Patient Appointment
          </label>
          <select
            id="doc-sum-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {appointments.length === 0 && <option value="">No symptom intakes submitted yet</option>}
            {appointments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.patientName} · {formatIstDateTime(a.startTime)} IST
              </option>
            ))}
          </select>
        </div>

        {selectedId && !summary && (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void generateNow()}
            className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            Generate Summary Now
          </button>
        )}
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      {summary ? (
        <>
          <SummaryViewer summary={summary} />

          <form onSubmit={markReviewed} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ClipboardCheck className="h-4 w-4 text-teal-700" />
              <span>Doctor Review &amp; Sign-off</span>
            </div>
            <div>
              <label htmlFor="doc-review-comments" className="block text-xs font-medium text-slate-600">
                Doctor Review Comments
              </label>
              <textarea
                id="doc-review-comments"
                rows={3}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Add clinical review observations or follow-up questions for consultation..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
            >
              {summary.reviewStatus === 'reviewed' ? 'Update Review Comments' : 'Mark Summary as Reviewed'}
            </button>
          </form>
        </>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Select an appointment with submitted symptoms to inspect or generate the doctor summary.
        </div>
      )}
    </div>
  );
}

export function DoctorNotesPage({
  preselectedAppointmentId,
}: PageProps & { preselectedAppointmentId?: string }) {
  const [appointments, setAppointments] = useState<AppointmentDetail[]>([]);
  const [selectedId, setSelectedId] = useState(preselectedAppointmentId || '');
  const [notes, setNotes] = useState<ConsultationNoteRecord[]>([]);
  const [noteInput, setNoteInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAppts = useCallback(async () => {
    const res = await apiFetch<{ appointments: AppointmentDetail[] }>('/api/doctor/appointments');
    setAppointments(res.appointments);
    if (!preselectedAppointmentId && !selectedId && res.appointments[0]) {
      setSelectedId(res.appointments[0].id);
    }
  }, [preselectedAppointmentId, selectedId]);

  useEffect(() => {
    void loadAppts();
  }, [loadAppts]);

  const loadNotes = useCallback(async (id: string) => {
    if (!id) return;
    const res = await apiFetch<{ notes: ConsultationNoteRecord[] }>(
      `/api/doctor/consultation-notes/${id}`
    );
    setNotes(res.notes);
  }, []);

  useEffect(() => {
    void loadNotes(selectedId);
  }, [selectedId, loadNotes]);

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedId || !noteInput.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch('/api/doctor/consultation-notes', {
        method: 'POST',
        body: JSON.stringify({ appointmentId: selectedId, notes: noteInput }),
      });
      setNoteInput('');
      setMsg('Consultation note recorded.');
      await loadNotes(selectedId);
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async () => {
    if (!selectedId) return;
    await apiFetch(`/api/doctor/appointments/${selectedId}/complete`, { method: 'PATCH' });
    setMsg('Appointment status updated to Completed.');
    await loadAppts();
  };

  const currentAppt = appointments.find((a) => a.id === selectedId);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[260px] flex-1">
          <label htmlFor="doc-notes-select" className="block text-xs font-medium text-slate-500">
            Select Appointment
          </label>
          <select
            id="doc-notes-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {appointments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.patientName} · {formatIstDateTime(a.startTime)} ({formatStatusLabel(a.status)})
              </option>
            ))}
          </select>
        </div>

        {currentAppt && (currentAppt.status === 'confirmed' || currentAppt.status === 'rescheduled') && (
          <button
            type="button"
            onClick={() => void handleComplete()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            Mark Consultation Completed
          </button>
        )}
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {msg}
        </div>
      )}

      <form onSubmit={handleAddNote} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FileText className="h-4 w-4 text-teal-700" />
          <span>Add Consultation Note</span>
        </div>
        <textarea
          rows={4}
          required
          minLength={3}
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder="Document clinical consultation findings, guidance discussed, and follow-up plan..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={saving || !selectedId}
          className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Saving Note...' : 'Save Consultation Note'}
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <h3 className="font-display text-base font-semibold text-slate-900">Recorded Notes</h3>
        {notes.length === 0 ? (
          <p className="text-sm text-slate-500">No consultation notes added for this visit yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {notes.map((n) => (
              <div key={n.id} className="py-3">
                <p className="text-sm text-slate-800 whitespace-pre-wrap">{n.notes}</p>
                <p className="mt-1 font-mono text-xs text-slate-400">
                  {n.doctorName} · {formatIstDateTime(n.createdAt)} IST
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function DoctorAvailabilityPage() {
  const [slots, setSlots] = useState<DoctorSlotRecord[]>([]);
  const [date, setDate] = useState(toIstDateInput(new Date().toISOString()));
  const [time, setTime] = useState('17:30');
  const [duration, setDuration] = useState(30);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<{ slots: DoctorSlotRecord[] }>('/api/doctor/slots');
    setSlots(res.slots);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddSlot = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const startIst = new Date(`${date}T${time}:00+05:30`);
      const endIst = new Date(startIst.getTime() + duration * 60 * 1000);
      await apiFetch('/api/doctor/availability', {
        method: 'PATCH',
        body: JSON.stringify({
          action: 'create',
          startTime: startIst.toISOString(),
          endTime: endIst.toISOString(),
        }),
      });
      setMsg({ ok: true, text: 'New time slot added to your clinic schedule.' });
      await load();
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof ApiClientError ? err.message : 'Unable to create slot.',
      });
    }
  };

  const toggleBlock = async (slot: DoctorSlotRecord) => {
    setMsg(null);
    try {
      const nextStatus = slot.status === 'available' ? 'blocked' : 'available';
      await apiFetch('/api/doctor/availability', {
        method: 'PATCH',
        body: JSON.stringify({ action: 'status', slotId: slot.id, status: nextStatus }),
      });
      await load();
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof ApiClientError ? err.message : 'Unable to update slot status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleAddSlot} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Plus className="h-4 w-4 text-teal-700" />
          <span>Add Consultation Slot (Asia/Kolkata IST)</span>
        </div>

        {msg && (
          <div
            className={`rounded-lg border px-4 py-3 text-sm ${
              msg.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            {msg.text}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-4 items-end">
          <div>
            <label htmlFor="slot-date" className="block text-xs font-medium text-slate-600">
              Date
            </label>
            <input
              id="slot-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="slot-time" className="block text-xs font-medium text-slate-600">
              Start Time (IST)
            </label>
            <input
              id="slot-time"
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="slot-dur" className="block text-xs font-medium text-slate-600">
              Duration (mins)
            </label>
            <select
              id="slot-dur"
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
          >
            Create Slot
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-base font-semibold text-slate-900">Your Time Slots</h3>
          <span className="font-mono text-xs text-slate-500 tabular-nums">{slots.length} total</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {slots.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3.5"
            >
              <div>
                <p className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                  {formatIstDateTime(s.startTime)}
                </p>
                <p className={`mt-0.5 text-xs font-semibold ${statusColorClass(s.status)}`}>
                  {formatStatusLabel(s.status)}
                </p>
              </div>
              {s.status !== 'booked' && (
                <button
                  type="button"
                  onClick={() => void toggleBlock(s)}
                  className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {s.status === 'available' ? 'Block' : 'Unblock'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
