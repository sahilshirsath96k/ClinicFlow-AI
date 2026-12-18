import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Send,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '../client/api';
import { useAuth } from '../client/AuthContext';
import {
  formatIstDateTime,
  formatIstTime,
  formatStatusLabel,
  statusColorClass,
} from '../client/formatters';
import { DoctorPortrait } from '../components/DoctorPortrait';
import type {
  AppointmentDetail,
  AssistantChatResponse,
  DoctorSlotRecord,
  DoctorWithUser,
  PatientWithUser,
  SymptomRecord,
  SymptomSeverity,
  ToolExecutionEvent,
} from '../shared/types';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface PageProps {
  navigate: (path: string) => void;
}

export function PatientDashboardPage({ navigate }: PageProps) {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<AppointmentDetail[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ appointments: AppointmentDetail[] }>('/api/appointments')
      .then((res) => setAppointments(res.appointments))
      .catch(() => setAppointments([]))
      .finally(() => setLoading(false));
  }, []);

  const upcoming = appointments.filter(
    (a) => a.status === 'confirmed' || a.status === 'rescheduled'
  );
  const nextAppt = upcoming[0];
  const needsSymptoms = upcoming.filter((a) => !a.hasSymptoms);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Welcome back, {user?.fullName}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Manage your clinic appointments, pre-visit symptom reports, and AI receptionist requests.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/patient/assistant')}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer whitespace-nowrap"
            >
              <Bot className="h-4 w-4" />
              Chat with Assistant
            </button>
            <button
              type="button"
              onClick={() => navigate('/patient/book')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Calendar className="h-4 w-4" />
              Book Appointment
            </button>
          </div>
        </div>
      </div>

      {needsSymptoms.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <Activity className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Pre-visit symptom intake pending for {needsSymptoms.length} upcoming appointment(s)
              </p>
              <p className="mt-0.5 text-xs text-amber-900">
                Submitting your symptoms ahead of time helps your doctor prepare before the visit.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/patient/symptoms?appointmentId=${needsSymptoms[0].id}`)}
            className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900 cursor-pointer whitespace-nowrap"
          >
            Submit Symptoms Now
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h3 className="font-display text-base font-semibold text-slate-900">Next Appointment</h3>
          {loading ? (
            <div className="mt-4 h-28 animate-pulse rounded-lg bg-slate-100" />
          ) : nextAppt ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-start gap-4">
                <DoctorPortrait
                  src={nextAppt.doctorAvatarUrl}
                  name={nextAppt.doctorName}
                  className="h-14 w-14"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-semibold text-slate-900">
                    {nextAppt.doctorName}
                  </p>
                  <p className="text-sm text-teal-700">{nextAppt.doctorSpecialization}</p>
                  <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
                    {formatIstDateTime(nextAppt.startTime)} IST
                  </p>
                </div>
                <span className={`text-xs font-semibold ${statusColorClass(nextAppt.status)}`}>
                  {formatStatusLabel(nextAppt.status)}
                </span>
              </div>

              <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => navigate(`/patient/symptoms?appointmentId=${nextAppt.id}`)}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {nextAppt.hasSymptoms ? 'Update Symptoms' : 'Submit Symptoms'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/patient/appointments')}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Manage Appointment
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-slate-200 p-6 text-center">
              <p className="text-sm text-slate-600">You have no upcoming appointments scheduled.</p>
              <button
                type="button"
                onClick={() => navigate('/patient/book')}
                className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                Schedule a Visit
              </button>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">Recent Appointments</h3>
            <button
              type="button"
              onClick={() => navigate('/patient/appointments')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              View all →
            </button>
          </div>
          {loading ? (
            <div className="mt-4 h-28 animate-pulse rounded-lg bg-slate-100" />
          ) : appointments.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No appointment history recorded yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {appointments.slice(0, 4).map((appt) => (
                <div key={appt.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{appt.doctorName}</p>
                    <p className="text-xs text-slate-500">
                      {appt.doctorSpecialization} ·{' '}
                      <span className="font-mono tabular-nums">{formatIstDateTime(appt.startTime)}</span>
                    </p>
                  </div>
                  <span className={`text-xs font-semibold shrink-0 ${statusColorClass(appt.status)}`}>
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

interface ChatMessage {
  id: string;
  sender: 'patient' | 'assistant';
  text: string;
  timestamp: string;
  toolsExecuted?: ToolExecutionEvent[];
  emergencyAlert?: AssistantChatResponse['emergencyAlert'];
  quotaFallback?: boolean;
  suggestedActions?: Array<{ label: string; path: string }>;
}

export function PatientAssistantPage({ navigate }: PageProps) {
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Hello! I am ClinicFlow Assistant, your digital clinic receptionist. I can help you find doctors, check available IST slots, book or reschedule appointments, and collect pre-visit symptom details for your doctor.',
      timestamp: new Date().toISOString(),
      suggestedActions: [
        { label: 'Find Doctors', path: '/patient/doctors' },
        { label: 'Symptom Form', path: '/patient/symptoms' },
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [statusLabel, setStatusLabel] = useState('Thinking and checking clinic records...');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'patient',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    // Contextual progress hint while server tools run
    const lower = trimmed.toLowerCase();
    if (lower.includes('book') || lower.includes('slot') || lower.includes('doctor')) {
      setStatusLabel('Searching doctors and checking available slots...');
    } else if (lower.includes('symptom') || lower.includes('headache') || lower.includes('pain')) {
      setStatusLabel('Screening safety flags and preparing intake...');
    } else {
      setStatusLabel('Processing with ClinicFlow tools...');
    }

    try {
      const res = await apiFetch<AssistantChatResponse>('/api/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed, sessionId }),
      });
      setSessionId(res.sessionId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: res.reply,
          timestamp: new Date().toISOString(),
          toolsExecuted: res.toolsExecuted,
          emergencyAlert: res.emergencyAlert,
          quotaFallback: res.quotaFallback,
          suggestedActions: res.suggestedActions,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to reach ClinicFlow Assistant right now. You can use the standard booking and symptom forms.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: msg,
          timestamp: new Date().toISOString(),
          quotaFallback: true,
          suggestedActions: [
            { label: 'Book Appointment', path: '/patient/book' },
            { label: 'Submit Symptoms', path: '/patient/symptoms' },
          ],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const quickSuggestions = [
    'I want to book an appointment.',
    'I have been experiencing headaches for two days.',
    'Show my upcoming appointments.',
    'Check available slots for Dr. Priya Patil.',
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="flex h-[680px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-8">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700 border border-teal-200">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                ClinicFlow Assistant
              </h2>
              <p className="text-xs text-slate-500">
                Digital Receptionist · Never diagnoses or prescribes
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-slate-500">Asia/Kolkata</span>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.sender === 'patient' ? 'items-end' : 'items-start'}`}
            >
              {m.emergencyAlert?.triggered && (
                <div className="mb-2 w-full rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
                    <div>
                      <p className="font-semibold">Urgent Emergency Warning</p>
                      <p className="mt-1">{m.emergencyAlert.message}</p>
                    </div>
                  </div>
                </div>
              )}

              {m.toolsExecuted && m.toolsExecuted.length > 0 && (
                <div className="mb-1.5 flex flex-wrap gap-2 text-xs text-slate-500">
                  {m.toolsExecuted.map((t, i) => (
                    <span key={`${t.name}-${i}`} className="inline-flex items-center gap-1">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          t.status === 'completed' ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      />
                      <span>{t.label}</span>
                      {t.summary && <span className="text-slate-400">({t.summary})</span>}
                    </span>
                  ))}
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.sender === 'patient'
                    ? 'bg-teal-700 text-white'
                    : m.quotaFallback
                      ? 'border border-amber-200 bg-amber-50 text-amber-950'
                      : 'border border-slate-200 bg-slate-50 text-slate-900'
                }`}
              >
                {m.text}
		{m.sender === 'assistant' ? (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                      components={{
                       p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                        strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                      ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5">{children}</ul>,
      ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5">{children}</ol>,
      li: ({ children }) => <li>{children}</li>,
    }}
  >
    {m.text}
  </ReactMarkdown>
) : (
  m.text
)}		
              </div>

              {m.suggestedActions && m.suggestedActions.length > 0 && m.sender === 'assistant' && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.suggestedActions.map((act) => (
                    <button
                      key={act.path + act.label}
                      type="button"
                      onClick={() => navigate(act.path)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 cursor-pointer"
                    >
                      {act.label} →
                    </button>
                  ))}
                </div>
              )}

              <span className="mt-1 font-mono text-[11px] text-slate-400">
                {formatIstTime(m.timestamp)}
              </span>
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Clock className="h-4 w-4 animate-spin text-teal-700" />
              <span>{statusLabel}</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="border-t border-slate-200 p-4"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask to book an appointment, check slots, or share pre-visit symptoms..."
              aria-label="Message ClinicFlow Assistant"
              disabled={sending}
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>Send</span>
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900">Quick Prompts</h3>
          <p className="mt-1 text-xs text-slate-500">
            Click any prompt to test tool-backed booking or symptom intake.
          </p>
          <div className="mt-3 space-y-2">
            {quickSuggestions.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => void sendMessage(prompt)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs text-slate-700 hover:border-teal-300 hover:bg-teal-50/50 cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900">Medical Safety Rules</h3>
          <p className="text-xs leading-relaxed text-slate-600">
            ClinicFlow Assistant coordinates appointments and collects patient-reported symptoms for
            doctor review. It never diagnoses conditions or prescribes medications.
          </p>
          <p className="text-xs leading-relaxed text-rose-700">
            If you experience severe chest pain, serious difficulty breathing, or stroke warning
            signs, call emergency services (112 / 108) immediately.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
          <h3 className="font-display text-sm font-semibold text-slate-900">Direct Forms</h3>
          <p className="text-xs text-slate-500">
            Standard deterministic forms work independently at all times:
          </p>
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={() => navigate('/patient/book')}
              className="rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Direct Appointment Booking →
            </button>
            <button
              type="button"
              onClick={() => navigate('/patient/symptoms')}
              className="rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Symptom Intake Form →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PatientDoctorsPage({ navigate }: PageProps) {
  const [doctors, setDoctors] = useState<DoctorWithUser[]>([]);
  const [specialization, setSpecialization] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (specialization !== 'all') params.set('specialization', specialization);
    if (query.trim()) params.set('query', query.trim());
    apiFetch<{ doctors: DoctorWithUser[] }>(`/api/doctors?${params.toString()}`)
      .then((r) => setDoctors(r.doctors))
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false));
  }, [specialization, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {['all', 'General Physician', 'Dermatologist', 'Dentist'].map((spec) => (
            <button
              key={spec}
              type="button"
              onClick={() => setSpecialization(spec)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                specialization === spec
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {spec === 'all' ? 'All Specialists' : spec}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search doctor name..."
          aria-label="Search doctors"
          className="w-full sm:w-64 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          {doctors.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
            >
              <div>
                <div className="flex items-start gap-4">
                  <DoctorPortrait src={doc.avatarUrl} name={doc.fullName} className="h-14 w-14" />
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {doc.fullName}
                    </h3>
                    <p className="text-sm font-medium text-teal-700">{doc.specialization}</p>
                    <p className="text-xs text-slate-500">{doc.qualification}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-slate-600">{doc.bio}</p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="font-mono text-xs text-emerald-700 tabular-nums">
                  {doc.availableSlotsCount ?? 0} available slots
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/patient/doctors/${doc.id}`)}
                  className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  View Profile &amp; Slots
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PatientDoctorProfilePage({
  doctorId,
  navigate,
}: PageProps & { doctorId: string }) {
  const [doctor, setDoctor] = useState<DoctorWithUser | null>(null);
  const [slots, setSlots] = useState<DoctorSlotRecord[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [booking, setBooking] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    const [dRes, sRes] = await Promise.all([
      apiFetch<{ doctor: DoctorWithUser }>(`/api/doctors/${doctorId}`),
      apiFetch<{ slots: DoctorSlotRecord[] }>(`/api/doctors/${doctorId}/slots?available=true`),
    ]);
    setDoctor(dRes.doctor);
    setSlots(sRes.slots);
  }, [doctorId]);

  useEffect(() => {
    void load().catch(() => setDoctor(null));
  }, [load]);

  const handleBook = async () => {
    if (!selectedSlotId) return;
    setBooking(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ appointment: AppointmentDetail }>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({ doctorId, slotId: selectedSlotId }),
      });
      setSelectedSlotId('');
      setFeedback({
        type: 'ok',
        text: `Appointment confirmed with ${res.appointment.doctorName} for ${formatIstDateTime(
          res.appointment.startTime
        )} IST.`,
      });
      await load();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Booking failed.',
      });
    } finally {
      setBooking(false);
    }
  };

  if (!doctor) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600">Loading doctor profile...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate('/patient/doctors')}
        className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
      >
        ← Back to Find Doctors
      </button>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start gap-6">
          <DoctorPortrait src={doctor.avatarUrl} name={doctor.fullName} className="h-24 w-24" />
          <div className="flex-1 min-w-[240px]">
            <h2 className="font-display text-2xl font-bold text-slate-900">{doctor.fullName}</h2>
            <p className="text-base font-medium text-teal-700">{doctor.specialization}</p>
            <p className="mt-1 text-sm text-slate-600">
              {doctor.qualification} · {doctor.experience} years experience ·{' '}
              {doctor.consultationDuration} min session
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">{doctor.bio}</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Available Time Slots (Asia/Kolkata)
            </h3>
            <p className="text-xs text-slate-500">Select a slot below and confirm your booking.</p>
          </div>
          <span className="font-mono text-xs text-slate-600 tabular-nums">
            {slots.length} open
          </span>
        </div>

        {feedback && (
          <div
            className={`rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            {feedback.text}
            {feedback.type === 'ok' && (
              <button
                type="button"
                onClick={() => navigate('/patient/appointments')}
                className="ml-3 font-semibold underline cursor-pointer"
              >
                Go to My Appointments →
              </button>
            )}
          </div>
        )}

        {slots.length === 0 ? (
          <p className="text-sm text-slate-500">
            No open slots currently available for this doctor. Please check back later or pick another specialist.
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {slots.map((slot) => {
                const selected = selectedSlotId === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedSlotId(slot.id)}
                    className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-teal-700 bg-teal-50 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <p className="font-mono text-xs font-semibold tabular-nums">
                      {formatIstDateTime(slot.startTime)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Ends {formatIstTime(slot.endTime)} IST
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={!selectedSlotId || booking}
                onClick={handleBook}
                className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
              >
                {booking ? 'Confirming Booking...' : 'Confirm Appointment'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function PatientBookingPage({ navigate }: PageProps) {
  const [doctors, setDoctors] = useState<DoctorWithUser[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [slots, setSlots] = useState<DoctorSlotRecord[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string; appointmentId?: string } | null>(
    null
  );

  useEffect(() => {
    apiFetch<{ doctors: DoctorWithUser[] }>('/api/doctors').then((res) => {
      setDoctors(res.doctors);
      if (res.doctors[0]) setSelectedDoctorId(res.doctors[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedDoctorId) return;
    setSelectedSlotId('');
    apiFetch<{ slots: DoctorSlotRecord[] }>(
      `/api/doctors/${selectedDoctorId}/slots?available=true`
    ).then((res) => setSlots(res.slots));
  }, [selectedDoctorId]);

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDoctorId || !selectedSlotId) return;
    setSubmitting(true);
    setResult(null);
    try {
      const res = await apiFetch<{ appointment: AppointmentDetail }>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({ doctorId: selectedDoctorId, slotId: selectedSlotId }),
      });
      setResult({
        ok: true,
        msg: `Confirmed: ${res.appointment.doctorName} (${res.appointment.doctorSpecialization}) on ${formatIstDateTime(
          res.appointment.startTime
        )} IST.`,
        appointmentId: res.appointment.id,
      });
      const updated = await apiFetch<{ slots: DoctorSlotRecord[] }>(
        `/api/doctors/${selectedDoctorId}/slots?available=true`
      );
      setSlots(updated.slots);
      setSelectedSlotId('');
    } catch (err) {
      setResult({
        ok: false,
        msg: err instanceof ApiClientError ? err.message : 'Unable to complete booking.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={handleBook} className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Book a Clinic Appointment
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            All times are displayed in Asia/Kolkata (IST) and reserved atomically.
          </p>
        </div>

        {result && (
          <div
            className={`rounded-lg border px-4 py-3 text-sm ${
              result.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <p>{result.msg}</p>
            {result.ok && result.appointmentId && (
              <div className="mt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/patient/symptoms?appointmentId=${result.appointmentId}`)}
                  className="font-semibold underline cursor-pointer"
                >
                  Submit Pre-Visit Symptoms →
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/patient/appointments')}
                  className="font-semibold underline cursor-pointer"
                >
                  View My Appointments →
                </button>
              </div>
            )}
          </div>
        )}

        <div>
          <label htmlFor="book-doctor" className="block text-sm font-medium text-slate-700">
            1. Select Specialist
          </label>
          <select
            id="book-doctor"
            value={selectedDoctorId}
            onChange={(e) => setSelectedDoctorId(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          >
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fullName} — {d.specialization} ({d.availableSlotsCount ?? 0} slots open)
              </option>
            ))}
          </select>
        </div>

        <div>
          <p className="text-sm font-medium text-slate-700">2. Choose an Available Time Slot</p>
          {slots.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">
              No available slots for this specialist right now. Try selecting another doctor.
            </p>
          ) : (
            <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
              {slots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSelectedSlotId(slot.id)}
                  className={`rounded-lg border p-3 text-left text-xs cursor-pointer ${
                    selectedSlotId === slot.id
                      ? 'border-teal-700 bg-teal-50 font-semibold text-teal-950'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span className="font-mono tabular-nums">{formatIstDateTime(slot.startTime)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={!selectedSlotId || submitting}
          className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
        >
          {submitting ? 'Reserving Slot...' : 'Confirm Booking'}
        </button>
      </form>
    </div>
  );
}

export function PatientAppointmentsPage({ navigate }: PageProps) {
  const [appointments, setAppointments] = useState<AppointmentDetail[]>([]);
  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming');
  const [loading, setLoading] = useState(true);
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentDetail | null>(null);
  const [availableSlots, setAvailableSlots] = useState<DoctorSlotRecord[]>([]);
  const [selectedNewSlot, setSelectedNewSlot] = useState('');
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ appointments: AppointmentDetail[] }>('/api/appointments');
      setAppointments(res.appointments);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openReschedule = async (appt: AppointmentDetail) => {
    setRescheduleTarget(appt);
    setSelectedNewSlot('');
    const res = await apiFetch<{ slots: DoctorSlotRecord[] }>(
      `/api/doctors/${appt.doctorId}/slots?available=true`
    );
    setAvailableSlots(res.slots);
  };

  const confirmReschedule = async () => {
    if (!rescheduleTarget || !selectedNewSlot) return;
    try {
      await apiFetch(`/api/appointments/${rescheduleTarget.id}/reschedule`, {
        method: 'PATCH',
        body: JSON.stringify({ newSlotId: selectedNewSlot }),
      });
      setActionMsg({ type: 'ok', text: 'Appointment rescheduled and previous slot released.' });
      setRescheduleTarget(null);
      await load();
    } catch (err) {
      setActionMsg({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Reschedule failed.',
      });
    }
  };

  const cancelAppt = async (id: string) => {
    try {
      await apiFetch(`/api/appointments/${id}/cancel`, { method: 'PATCH' });
      setActionMsg({ type: 'ok', text: 'Appointment cancelled and slot made available again.' });
      await load();
    } catch (err) {
      setActionMsg({
        type: 'err',
        text: err instanceof ApiClientError ? err.message : 'Cancellation failed.',
      });
    }
  };

  const visible = appointments.filter((a) =>
    tab === 'upcoming'
      ? a.status === 'confirmed' || a.status === 'rescheduled'
      : a.status === 'completed' || a.status === 'cancelled'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`rounded-md px-4 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'upcoming' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Upcoming
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`rounded-md px-4 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            History
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate('/patient/book')}
          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
        >
          + New Appointment
        </button>
      </div>

      {actionMsg && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            actionMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <CalendarClock className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm text-slate-600">No {tab} appointments found.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((appt) => (
            <div
              key={appt.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-start gap-4">
                <DoctorPortrait src={appt.doctorAvatarUrl} name={appt.doctorName} className="h-14 w-14" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {appt.doctorName}
                    </h3>
                    <span className="text-xs text-slate-400">·</span>
                    <span className={`text-xs font-semibold ${statusColorClass(appt.status)}`}>
                      {formatStatusLabel(appt.status)}
                    </span>
                  </div>
                  <p className="text-sm text-teal-700">{appt.doctorSpecialization}</p>
                  <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
                    {formatIstDateTime(appt.startTime)} IST
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {appt.hasSymptoms ? 'Symptoms submitted' : 'No symptoms submitted yet'}
                    {appt.summaryStatus ? ` · Summary: ${formatStatusLabel(appt.summaryStatus)}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(appt.status === 'confirmed' || appt.status === 'rescheduled') && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(`/patient/symptoms?appointmentId=${appt.id}`)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {appt.hasSymptoms ? 'Add / Update Symptoms' : 'Submit Symptoms'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void openReschedule(appt)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => void cancelAppt(appt.id)}
                      className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Reschedule with {rescheduleTarget.doctorName}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Current slot: {formatIstDateTime(rescheduleTarget.startTime)} IST
            </p>
            {availableSlots.length === 0 ? (
              <p className="text-sm text-slate-500">No other open slots available for this doctor.</p>
            ) : (
              <div className="max-h-60 space-y-2 overflow-y-auto">
                {availableSlots.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedNewSlot(s.id)}
                    className={`w-full rounded-lg border p-3 text-left font-mono text-xs cursor-pointer ${
                      selectedNewSlot === s.id
                        ? 'border-teal-700 bg-teal-50 text-teal-950 font-semibold'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {formatIstDateTime(s.startTime)} IST
                  </button>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Keep Existing
              </button>
              <button
                type="button"
                disabled={!selectedNewSlot}
                onClick={() => void confirmReschedule()}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
              >
                Confirm Reschedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function PatientSymptomIntakePage({
  preselectedAppointmentId,
  navigate,
}: PageProps & { preselectedAppointmentId?: string }) {
  const [appointments, setAppointments] = useState<AppointmentDetail[]>([]);
  const [appointmentId, setAppointmentId] = useState(preselectedAppointmentId || '');
  const [mainSymptoms, setMainSymptoms] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('');
  const [severity, setSeverity] = useState<SymptomSeverity>('Moderate');
  const [associatedSymptoms, setAssociatedSymptoms] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [medications, setMedications] = useState('');
  const [additionalComments, setAdditionalComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emergencyAlert, setEmergencyAlert] = useState<{
    triggered: boolean;
    message: string;
    flags: string[];
  } | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    apiFetch<{ appointments: AppointmentDetail[] }>('/api/appointments').then((res) => {
      const active = res.appointments.filter(
        (a) => a.status === 'confirmed' || a.status === 'rescheduled'
      );
      setAppointments(active);
      if (!preselectedAppointmentId && active[0]) {
        setAppointmentId(active[0].id);
      }
    });
  }, [preselectedAppointmentId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        symptom: SymptomRecord;
        emergencyAlert: { triggered: boolean; message: string; flags: string[] } | null;
      }>('/api/symptoms', {
        method: 'POST',
        body: JSON.stringify({
          appointmentId,
          mainSymptoms,
          description,
          duration,
          severity,
          associatedSymptoms,
          medicalHistory,
          medications,
          additionalComments,
        }),
      });
      setEmergencyAlert(res.emergencyAlert);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save symptoms.');
    } finally {
      setSubmitting(false);
    }
  };

  if (appointments.length === 0) {
    return (
      <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-8 text-center">
        <Stethoscope className="mx-auto h-8 w-8 text-slate-400" />
        <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
          No active upcoming appointments
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Book an appointment first so your pre-visit symptoms are attached to the right doctor.
        </p>
        <button
          type="button"
          onClick={() => navigate('/patient/book')}
          className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
        >
          Book Appointment
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      {emergencyAlert?.triggered && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-5 text-rose-950">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-rose-700" />
            <div>
              <h3 className="font-display text-base font-bold">Urgent Medical Warning</h3>
              <p className="mt-1 text-sm leading-relaxed">{emergencyAlert.message}</p>
            </div>
          </div>
        </div>
      )}

      {submitted && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm">
                Pre-visit symptom intake saved and structured for doctor review.
              </p>
              <p className="mt-0.5 text-xs text-emerald-900">
                Your attending doctor can now review your summary before your consultation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/submissions')}
              className="rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer"
            >
              View My Submissions
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Pre-Consultation Symptom Intake
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Information shared here prepares your doctor and is never used as an automated diagnosis.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="sym-appt" className="block text-sm font-medium text-slate-700">
            Select Upcoming Appointment
          </label>
          <select
            id="sym-appt"
            value={appointmentId}
            onChange={(e) => setAppointmentId(e.target.value)}
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          >
            {appointments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.doctorName} ({a.doctorSpecialization}) · {formatIstDateTime(a.startTime)} IST
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="sym-main" className="block text-sm font-medium text-slate-700">
            Main reported symptoms *
          </label>
          <input
            id="sym-main"
            type="text"
            required
            minLength={2}
            value={mainSymptoms}
            onChange={(e) => setMainSymptoms(e.target.value)}
            placeholder="e.g. Frontal headache and mild eye strain"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="sym-desc" className="block text-sm font-medium text-slate-700">
            Detailed symptom description *
          </label>
          <textarea
            id="sym-desc"
            required
            minLength={3}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what you feel, triggers, or pattern throughout the day..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sym-dur" className="block text-sm font-medium text-slate-700">
              Duration *
            </label>
            <input
              id="sym-dur"
              type="text"
              required
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g. 2 days"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="sym-sev" className="block text-sm font-medium text-slate-700">
              Severity *
            </label>
            <select
              id="sym-sev"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as SymptomSeverity)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value="Mild">Mild</option>
              <option value="Moderate">Moderate</option>
              <option value="Severe">Severe</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="sym-assoc" className="block text-sm font-medium text-slate-700">
            Associated symptoms (optional)
          </label>
          <input
            id="sym-assoc"
            type="text"
            value={associatedSymptoms}
            onChange={(e) => setAssociatedSymptoms(e.target.value)}
            placeholder="e.g. Sensitivity to bright light, fatigue"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sym-hist" className="block text-sm font-medium text-slate-700">
              Relevant medical history (optional)
            </label>
            <textarea
              id="sym-hist"
              rows={2}
              value={medicalHistory}
              onChange={(e) => setMedicalHistory(e.target.value)}
              placeholder="Allergies, prior conditions..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="sym-meds" className="block text-sm font-medium text-slate-700">
              Current medications (if voluntarily provided)
            </label>
            <textarea
              id="sym-meds"
              rows={2}
              value={medications}
              onChange={(e) => setMedications(e.target.value)}
              placeholder="Current supplements or medicines..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="sym-comm" className="block text-sm font-medium text-slate-700">
            Additional comments for the doctor (optional)
          </label>
          <textarea
            id="sym-comm"
            rows={2}
            value={additionalComments}
            onChange={(e) => setAdditionalComments(e.target.value)}
            placeholder="Anything else you want your doctor to know..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
        >
          {submitting ? 'Saving & Screening...' : 'Save Symptom Submission'}
        </button>
      </form>
    </div>
  );
}

export function PatientSubmissionsPage({ navigate }: PageProps) {
  const [submissions, setSubmissions] = useState<
    Array<SymptomRecord & { doctorName: string; specialization: string; startTime: string }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{
      submissions: Array<
        SymptomRecord & { doctorName: string; specialization: string; startTime: string }
      >;
    }>('/api/symptoms')
      .then((res) => setSubmissions(res.submissions))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">
          Review symptom details you submitted for clinic consultations.
        </p>
        <button
          type="button"
          onClick={() => navigate('/patient/symptoms')}
          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
        >
          + New Submission
        </button>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : submissions.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <FileText className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm text-slate-600">You have not submitted any symptoms yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {submissions.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {item.mainSymptoms}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {item.doctorName} ({item.specialization}) · Visit:{' '}
                    <span className="font-mono">{formatIstDateTime(item.startTime)}</span>
                  </p>
                </div>
                <div className="text-right text-xs">
                  <span className={`font-semibold ${statusColorClass(item.severity)}`}>
                    {item.severity}
                  </span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="text-slate-600">{item.duration}</span>
                </div>
              </div>

              <p className="text-sm text-slate-700">{item.description}</p>
              <div className="grid gap-3 pt-1 text-xs text-slate-600 sm:grid-cols-3">
                <div>
                  <span className="font-medium text-slate-800">Associated: </span>
                  {item.associatedSymptoms || 'Not provided'}
                </div>
                <div>
                  <span className="font-medium text-slate-800">Medical History: </span>
                  {item.medicalHistory || 'Not provided'}
                </div>
                <div>
                  <span className="font-medium text-slate-800">Medications: </span>
                  {item.medications || 'Not provided'}
                </div>
              </div>
              {item.escalationStatus === 'urgent_emergency' && (
                <p className="text-xs font-semibold text-rose-700">
                  Safety Note: Predefined emergency warning flags matched ({item.redFlags.join(', ')}).
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PatientProfilePage() {
  const [profile, setProfile] = useState<PatientWithUser | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    apiFetch<{ patient: PatientWithUser }>('/api/patients/me').then((res) => {
      setProfile(res.patient);
      setFullName(res.patient.fullName);
      setPhone(res.patient.phone);
      setDateOfBirth(res.patient.dateOfBirth);
    });
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await apiFetch<{ patient: PatientWithUser }>('/api/patients/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, dateOfBirth }),
      });
      setProfile(res.patient);
      setMessage({ ok: true, text: 'Patient profile updated successfully.' });
    } catch (err) {
      setMessage({
        ok: false,
        text: err instanceof ApiClientError ? err.message : 'Unable to update profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
        <UserCheck className="h-4 w-4" />
        <span>Patient Profile Settings</span>
      </div>
      <h2 className="mt-2 font-display text-lg font-semibold text-slate-900">{profile.email}</h2>

      {message && (
        <div
          className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
            message.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <div>
          <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700">
            Full name
          </label>
          <input
            id="prof-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="prof-phone" className="block text-sm font-medium text-slate-700">
            Phone number
          </label>
          <input
            id="prof-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="prof-dob" className="block text-sm font-medium text-slate-700">
            Date of birth
          </label>
          <input
            id="prof-dob"
            type="date"
            required
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
