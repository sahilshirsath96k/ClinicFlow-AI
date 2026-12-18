import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Lock,
  Search,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '../client/api';
import { useAuth } from '../client/AuthContext';
import { DoctorPortrait } from '../components/DoctorPortrait';
import type { DoctorWithUser } from '../shared/types';

interface PageProps {
  navigate: (path: string) => void;
}

export function LandingPage({ navigate }: PageProps) {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState<DoctorWithUser[]>([]);

  useEffect(() => {
    apiFetch<{ doctors: DoctorWithUser[] }>('/api/doctors')
      .then((res) => setDoctors(res.doctors))
      .catch(() => setDoctors([]));
  }, []);

  const primaryAction = () => {
    if (!user) navigate('/register');
    else if (user.role === 'patient') navigate('/patient/book');
    else if (user.role === 'doctor') navigate('/doctor/dashboard');
    else navigate('/admin/dashboard');
  };

  return (
    <div>
      {/* Hero Split Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl items-stretch gap-10 px-6 py-14 lg:grid-cols-12 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-teal-700">
              ClinicFlow AI · Intelligent Clinic Assistant
            </p>
            <h1
              className="mt-3 font-display font-bold tracking-tight text-slate-900"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', lineHeight: 1.1, textWrap: 'balance' }}
            >
              Smarter Appointments. Better Patient Preparation.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              Connected healthcare for modern outpatient clinics. Book verified doctor slots in
              seconds, complete structured pre-visit symptom intake with our AI receptionist, and
              help physicians review patient history before the consultation begins.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={primaryAction}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap cursor-pointer"
              >
                <span>{user ? 'Open My Portal' : 'Book Appointment'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/doctors')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                Explore Doctors
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500">
              <span>Asia/Kolkata Clinic Hours</span>
              <span aria-hidden="true">·</span>
              <span>Atomic Slot Reservation</span>
              <span aria-hidden="true">·</span>
              <span>Deterministic Emergency Screening</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/hero_clinic_lobby_1797420686255.jpg"
                alt="ClinicFlow AI modern outpatient clinic reception lounge"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            End-to-end clinical workflow from intake to consultation
          </h2>
          <p className="mt-2 text-base text-slate-600">
            Every step coordinates patient scheduling, safety screening, and doctor review without
            manual phone queues.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-7 md:col-span-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700">
              <Bot className="h-4 w-4" />
              <span>01. Conversational Clinic Receptionist</span>
            </div>
            <h3 className="mt-3 font-display text-xl font-semibold text-slate-900">
              Natural-language booking backed by server-verified database tools
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Patients ask for a specialization or describe symptoms naturally. ClinicFlow Assistant
              checks real doctor availability, confirms exact Asia/Kolkata time slots, prevents
              double-booking atomically, and collects structured pre-visit intake.
            </p>
            <div className="mt-5 flex flex-wrap gap-4 text-xs text-slate-500">
              <span>Tool-verified availability</span>
              <span aria-hidden="true">·</span>
              <span>Explicit booking confirmation</span>
              <span aria-hidden="true">·</span>
              <span>Standard forms always available</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-7">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-700">
              <ShieldAlert className="h-4 w-4" />
              <span>02. Red-Flag Screening</span>
            </div>
            <h3 className="mt-3 font-display text-lg font-semibold text-slate-900">
              Immediate emergency guidance
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Deterministic safety rules screen chest pain, severe breathing difficulty, and stroke
              warning signs immediately, escalating to urgent emergency care without delay.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-7">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <Activity className="h-4 w-4" />
              <span>03. Doctor Pre-Visit Summaries</span>
            </div>
            <h3 className="mt-3 font-display text-lg font-semibold text-slate-900">
              Structured review queue
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Submitted symptoms are organized into a 6-section clinical summary clearly marked for
              attending doctor review—never inventing missing details or diagnosing.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-7 md:col-span-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <CalendarCheck className="h-4 w-4" />
              <span>04. Role-Based Clinical Portals</span>
            </div>
            <h3 className="mt-3 font-display text-xl font-semibold text-slate-900">
              Dedicated workspaces for Patients, Doctors, and Clinic Administrators
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Doctors only access patients assigned to their own appointments, review summaries,
              and record consultation notes. Administrators manage doctor schedules, clinic slots,
              and appointment activity.
            </p>
          </div>
        </div>
      </section>

      {/* Clinic Doctors Preview */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Our Clinical Specialists
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Book directly with active doctors across General Medicine, Dermatology, and Dentistry.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/doctors')}
              className="text-sm font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              View full directory →
            </button>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {doctors.slice(0, 3).map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-6"
              >
                <div>
                  <div className="flex items-center gap-4">
                    <DoctorPortrait src={doc.avatarUrl} name={doc.fullName} className="h-16 w-16" />
                    <div>
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        {doc.fullName}
                      </h3>
                      <p className="text-sm font-medium text-teal-700">{doc.specialization}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {doc.experience} yrs experience · {doc.consultationDuration} min
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600">{doc.bio}</p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 text-xs">
                  <span className="font-mono text-slate-600 tabular-nums">
                    {doc.availableSlotsCount ?? 0} open slots
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(user?.role === 'patient' ? `/patient/doctors/${doc.id}` : '/login')
                    }
                    className="font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    {user?.role === 'patient' ? 'Select Slot →' : 'Sign in to Book →'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <h2 className="font-display text-2xl font-bold text-slate-900">How ClinicFlow AI Works</h2>
        <div className="mt-8 grid gap-8 md:grid-cols-3">
          <div className="border-t border-slate-300 pt-4">
            <p className="font-mono text-xs font-semibold text-teal-700">Step 01</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
              Choose Specialist &amp; Reserve Slot
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Search doctors by specialization or ask ClinicFlow Assistant to find an available
              Asia/Kolkata slot and confirm your reservation.
            </p>
          </div>
          <div className="border-t border-slate-300 pt-4">
            <p className="font-mono text-xs font-semibold text-teal-700">Step 02</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
              Share Pre-Visit Symptoms
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Describe duration, severity, and relevant medical history ahead of your visit through
              our intake form or guided chat.
            </p>
          </div>
          <div className="border-t border-slate-300 pt-4">
            <p className="font-mono text-xs font-semibold text-teal-700">Step 03</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
              Focused Doctor Consultation
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Your assigned doctor reviews the structured summary before you walk in, keeping
              consultation time focused on care.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-8">
          <div>
            <h3 className="font-display text-xl font-bold text-slate-900">
              Ready to schedule your clinic visit?
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Create a patient account or test the full clinical workflow using synthetic demo
              accounts.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Register as Patient
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Portal Login
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function AboutClinicPage({ navigate }: PageProps) {
  return (
    <div className="mx-auto max-w-4xl px-6 py-14 space-y-10">
      <div>
        <p className="text-sm font-medium text-teal-700">About ClinicFlow AI</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
          Structured outpatient coordination with strict medical safety boundaries
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          ClinicFlow AI connects a single outpatient clinic&apos;s doctors, patients, and operations
          administrators in one unified system. Every schedule is normalized to Asia/Kolkata (IST),
          and every appointment slot is protected by atomic database locking to prevent double
          booking.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <Clock className="h-5 w-5 text-teal-700" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
            Clinic Hours &amp; Scheduling
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Consultations operate Monday through Saturday between 09:00 AM and 07:00 PM IST.
            Cancelled appointments immediately release the time slot so other patients can book
            without administrative delay.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <Lock className="h-5 w-5 text-teal-700" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
            Role-Based Privacy Boundaries
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Patients can only access and update their own appointments and symptom submissions.
            Doctors can only inspect patients and summaries assigned directly to their own
            appointments.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
          <div>
            <h2 className="font-display text-base font-semibold text-amber-950">
              AI Receptionist &amp; Medical Safety Notice
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-amber-900">
              ClinicFlow Assistant is a digital clinic receptionist and pre-visit intake coordinator.
              It never diagnoses conditions, prescribes medications, or recommends dosages. All
              AI-structured summaries explicitly carry the notice:{' '}
              <span className="font-medium">
                &ldquo;AI-generated patient-reported information. Not a medical diagnosis. Requires
                doctor review.&rdquo;
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="flex gap-4">
        <button
          type="button"
          onClick={() => navigate('/doctors')}
          className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
        >
          Browse Clinic Doctors
        </button>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Sign In
        </button>
      </div>
    </div>
  );
}

export function PublicDoctorDirectoryPage({ navigate }: PageProps) {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState<DoctorWithUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [specialization, setSpecialization] = useState('all');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (specialization !== 'all') params.set('specialization', specialization);
    if (query.trim()) params.set('query', query.trim());
    apiFetch<{ doctors: DoctorWithUser[] }>(`/api/doctors?${params.toString()}`)
      .then((res) => setDoctors(res.doctors))
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false));
  }, [specialization, query]);

  const specs = ['all', 'General Physician', 'Dermatologist', 'Dentist'];

  return (
    <div className="mx-auto max-w-7xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Clinic Doctor Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search active specialists and view available appointment slots in Asia/Kolkata (IST).
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search doctor or specialty..."
            aria-label="Search doctors"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Segmented filter tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit">
        {specs.map((spec) => (
          <button
            key={spec}
            type="button"
            onClick={() => setSpecialization(spec)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              specialization === spec
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {spec === 'all' ? 'All Specializations' : spec}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
          ))}
        </div>
      ) : doctors.length === 0 ? (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Stethoscope className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-900">No doctors matched your filter</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSpecialization('all');
            }}
            className="mt-3 text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {doctors.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
            >
              <div>
                <div className="flex items-start gap-4">
                  <DoctorPortrait src={doc.avatarUrl} name={doc.fullName} className="h-16 w-16" />
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-900">{doc.fullName}</h2>
                    <p className="text-sm font-medium text-teal-700">{doc.specialization}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{doc.qualification}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">{doc.bio}</p>
                <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span>{doc.experience} yrs experience</span>
                  <span aria-hidden="true">·</span>
                  <span>{doc.consultationDuration} min consultation</span>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="font-mono text-xs font-medium text-emerald-700 tabular-nums">
                  {doc.availableSlotsCount ?? 0} slots available
                </span>
                <button
                  type="button"
                  onClick={() =>
                    navigate(user?.role === 'patient' ? `/patient/doctors/${doc.id}` : '/login')
                  }
                  className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer whitespace-nowrap"
                >
                  {user?.role === 'patient' ? 'View Slots & Book' : 'Sign In to Book'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function LoginPage({ navigate }: PageProps) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(targetEmail, targetPassword);
      if (user.role === 'patient') navigate('/patient/dashboard');
      else if (user.role === 'doctor') navigate('/doctor/dashboard');
      else navigate('/admin/dashboard');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Sign in failed. Please check credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performLogin(email, password);
  };

  return (
    <div className="mx-auto max-w-xl px-6 py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="font-display text-2xl font-bold text-slate-900">Sign in to ClinicFlow AI</h1>
        <p className="mt-1 text-sm text-slate-600">
          Access your patient, doctor, or administrator workspace.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-sm text-slate-600">
          New patient?{' '}
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            Create a patient account
          </button>
        </p>
      </div>


    </div>
  );
}

export function RegisterPage({ navigate }: PageProps) {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({ fullName, email, phone, dateOfBirth, password });
      navigate('/patient/dashboard');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-6 py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-8">
        <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
          <CheckCircle2 className="h-4 w-4" />
          <span>Patient Account Registration</span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-bold text-slate-900">
          Create your ClinicFlow AI account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Book doctor appointments, submit pre-visit symptoms, and chat with ClinicFlow Assistant.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
              Full name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Ananya Deshpande"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-700">
                Phone number
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                minLength={7}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98200 00000"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-dob" className="block text-sm font-medium text-slate-700">
                Date of birth
              </label>
              <input
                id="reg-dob"
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
              Password (minimum 8 characters)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a secure password"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Creating account...' : 'Create Patient Account'}
          </button>
        </form>

        <p className="mt-5 text-sm text-slate-600">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            Sign in here
          </button>
        </p>
      </div>
    </div>
  );
}
