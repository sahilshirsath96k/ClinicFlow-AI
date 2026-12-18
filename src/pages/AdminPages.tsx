import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BarChart3, Plus, Search, Stethoscope, Users } from 'lucide-react';
import { apiFetch, ApiClientError } from '../client/api';
import {
  formatIstDateTime,
  formatStatusLabel,
  statusColorClass,
  toIstDateInput,
} from '../client/formatters';
import { DoctorPortrait } from '../components/DoctorPortrait';
import type {
  AppointmentDetail,
  AppointmentStatus,
  AuditLogRecord,
  DoctorSlotRecord,
  DoctorWithUser,
  PatientWithUser,
} from '../shared/types';

interface AdminStats {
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
}

interface PageProps {
  navigate: (path: string) => void;
}

export function AdminDashboardPage({ navigate }: PageProps) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);

  useEffect(() => {
    apiFetch<{ stats: AdminStats; recentLogs: AuditLogRecord[] }>('/api/admin/dashboard').then(
      (res) => {
        setStats(res.stats);
        setLogs(res.recentLogs);
      }
    );
  }, []);

  if (!stats) {
    return <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  const maxSpec = Math.max(1, ...stats.specializationBreakdown.map((s) => s.count));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Doctors</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {stats.totalDoctors}
          </p>
          <p className="mt-1 text-xs text-emerald-700">{stats.activeDoctors} active</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Patients</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {stats.totalPatients}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Today&apos;s Appointments</p>
          <p className="mt-2 font-mono text-2xl font-bold text-teal-700 tabular-nums">
            {stats.todayAppointments}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Upcoming</p>
          <p className="mt-2 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {stats.upcomingAppointments}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Cancelled</p>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-700 tabular-nums">
            {stats.cancelledAppointments}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Appointments by Specialization
            </h3>
            <button
              type="button"
              onClick={() => navigate('/admin/analytics')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Detailed Analytics →
            </button>
          </div>
          <div className="mt-5 space-y-4">
            {stats.specializationBreakdown.map((row) => (
              <div key={row.specialization} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">{row.specialization}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {row.count}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-700"
                    style={{ width: `${Math.round((row.count / maxSpec) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Recent Clinic Activity
          </h3>
          <div className="mt-4 divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {logs.slice(0, 8).map((log) => (
              <div key={log.id} className="py-2.5 text-xs">
                <p className="font-medium text-slate-900">{log.action.replace(/_/g, ' ')}</p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {log.resourceType} · {formatIstDateTime(log.createdAt)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminDoctorsPage() {
  const [doctors, setDoctors] = useState<DoctorWithUser[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<DoctorWithUser | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [specialization, setSpecialization] = useState('General Physician');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState(5);
  const [consultationDuration, setConsultationDuration] = useState(30);
  const [bio, setBio] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<{ doctors: DoctorWithUser[] }>('/api/admin/doctors');
    setDoctors(res.doctors);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddDoctor = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/admin/doctors', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email,
          specialization,
          qualification,
          experience,
          consultationDuration,
          bio,
        }),
      });
      setShowAdd(false);
      setFullName('');
      setEmail('');
      setQualification('');
      setBio('');
      setMsg({ ok: true, text: 'Doctor added to clinic directory.' });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiClientError ? err.message : 'Failed to add doctor.' });
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setMsg(null);
    try {
      await apiFetch(`/api/admin/doctors/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editing.fullName,
          specialization: editing.specialization,
          qualification: editing.qualification,
          experience: editing.experience,
          consultationDuration: editing.consultationDuration,
          bio: editing.bio,
        }),
      });
      setEditing(null);
      setMsg({ ok: true, text: 'Doctor profile updated.' });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiClientError ? err.message : 'Update failed.' });
    }
  };

  const toggleActive = async (doc: DoctorWithUser) => {
    await apiFetch(`/api/admin/doctors/${doc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !doc.isActive }),
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">
          Add, edit, deactivate, and manage specializations for clinic doctors.
        </p>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Doctor
        </button>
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

      {showAdd && (
        <form onSubmit={handleAddDoctor} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">New Clinic Doctor</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Full name (e.g. Dr. Kavita Rao)"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Clinic email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Specialization"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Qualification (e.g. MBBS, MD)"
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              max={70}
              required
              placeholder="Years experience"
              value={experience}
              onChange={(e) => setExperience(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={10}
              max={120}
              required
              placeholder="Session minutes"
              value={consultationDuration}
              onChange={(e) => setConsultationDuration(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Clinical bio..."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Save Doctor
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {editing && (
        <form onSubmit={handleSaveEdit} className="rounded-xl border border-teal-200 bg-teal-50/40 p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Edit {editing.fullName}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              type="text"
              required
              value={editing.fullName}
              onChange={(e) => setEditing({ ...editing, fullName: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={editing.specialization}
              onChange={(e) => setEditing({ ...editing, specialization: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={editing.qualification}
              onChange={(e) => setEditing({ ...editing, qualification: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              value={editing.experience}
              onChange={(e) => setEditing({ ...editing, experience: Number(e.target.value) })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Save Changes
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {doctors.map((doc) => (
          <div key={doc.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <DoctorPortrait src={doc.avatarUrl} name={doc.fullName} className="h-14 w-14" />
                <div>
                  <h4 className="font-display text-base font-semibold text-slate-900">
                    {doc.fullName}
                  </h4>
                  <p className="text-sm text-teal-700">{doc.specialization}</p>
                  <p className="text-xs text-slate-500">
                    {doc.qualification} · {doc.experience} yrs
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-semibold ${
                  doc.isActive ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {doc.isActive ? 'Active' : 'Deactivated'}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="font-mono text-xs text-slate-500">{doc.email}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(doc)}
                  className="rounded border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void toggleActive(doc)}
                  className="rounded border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {doc.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminPatientsPage() {
  const [patients, setPatients] = useState<Array<PatientWithUser & { appointmentCount: number }>>([]);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    const params = query.trim() ? `?query=${encodeURIComponent(query.trim())}` : '';
    const res = await apiFetch<{ patients: Array<PatientWithUser & { appointmentCount: number }> }>(
      `/api/admin/patients${params}`
    );
    setPatients(res.patients);
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  const togglePatient = async (p: PatientWithUser) => {
    await apiFetch(`/api/admin/patients/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Users className="h-4 w-4 text-teal-700" />
          <span>{patients.length} patient records</span>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patient name or email..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">DOB</th>
              <th className="px-4 py-3 text-right">Appointments</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {patients.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">{p.fullName}</p>
                  <p className="text-xs text-slate-500">{p.email}</p>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">{p.phone}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">{p.dateOfBirth}</td>
                <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                  {p.appointmentCount}
                </td>
                <td className="px-4 py-3 text-xs font-semibold">
                  <span className={p.isActive ? 'text-emerald-700' : 'text-rose-700'}>
                    {p.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => void togglePatient(p)}
                    className="rounded border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {p.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminAppointmentsPage() {
  const [appointments, setAppointments] = useState<AppointmentDetail[]>([]);
  const [status, setStatus] = useState<'all' | AppointmentStatus>('all');

  useEffect(() => {
    const q = status === 'all' ? '' : `?status=${status}`;
    apiFetch<{ appointments: AppointmentDetail[] }>(`/api/admin/appointments${q}`).then((res) =>
      setAppointments(res.appointments)
    );
  }, [status]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit">
        {(['all', 'confirmed', 'rescheduled', 'completed', 'cancelled'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize cursor-pointer ${
              status === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Doctor</th>
              <th className="px-4 py-3">Time (IST)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {appointments.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{a.patientName}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">{a.doctorName}</p>
                  <p className="text-xs text-slate-500">{a.doctorSpecialization}</p>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums">
                  {formatIstDateTime(a.startTime)}
                </td>
                <td className={`px-4 py-3 text-xs font-semibold ${statusColorClass(a.status)}`}>
                  {formatStatusLabel(a.status)}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {a.summaryStatus ? formatStatusLabel(a.summaryStatus) : 'None'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSchedulesPage() {
  const [doctors, setDoctors] = useState<DoctorWithUser[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [slots, setSlots] = useState<DoctorSlotRecord[]>([]);
  const [date, setDate] = useState(toIstDateInput(new Date().toISOString()));
  const [time, setTime] = useState('12:00');
  const [duration, setDuration] = useState(30);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    apiFetch<{ doctors: DoctorWithUser[] }>('/api/admin/doctors').then((res) => {
      setDoctors(res.doctors);
      if (res.doctors[0]) setDoctorId(res.doctors[0].id);
    });
  }, []);

  const loadSlots = useCallback(async (id: string) => {
    if (!id) return;
    const res = await apiFetch<{ slots: DoctorSlotRecord[] }>(
      `/api/doctors/${id}/slots?available=false`
    );
    setSlots(res.slots);
  }, []);

  useEffect(() => {
    void loadSlots(doctorId);
  }, [doctorId, loadSlots]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const startIst = new Date(`${date}T${time}:00+05:30`);
      const endIst = new Date(startIst.getTime() + duration * 60 * 1000);
      await apiFetch('/api/admin/slots', {
        method: 'POST',
        body: JSON.stringify({
          doctorId,
          startTime: startIst.toISOString(),
          endTime: endIst.toISOString(),
        }),
      });
      setMsg({ ok: true, text: 'Time slot created for selected doctor.' });
      await loadSlots(doctorId);
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiClientError ? err.message : 'Failed to create slot.' });
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Stethoscope className="h-4 w-4 text-teal-700" />
          <span>Configure Doctor Time Slots (Asia/Kolkata)</span>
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
            <label htmlFor="adm-doc" className="block text-xs font-medium text-slate-600">
              Doctor
            </label>
            <select
              id="adm-doc"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adm-date" className="block text-xs font-medium text-slate-600">
              Date
            </label>
            <input
              id="adm-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="adm-time" className="block text-xs font-medium text-slate-600">
              Start Time (IST)
            </label>
            <input
              id="adm-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              aria-label="Duration minutes"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
            >
              <option value={15}>15m</option>
              <option value={30}>30m</option>
              <option value={45}>45m</option>
            </select>
            <button
              type="submit"
              className="flex-1 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Add Slot
            </button>
          </div>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
          Doctor Schedule Slots ({slots.length})
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {slots.map((s) => (
            <div key={s.id} className="rounded-lg border border-slate-200 p-3 text-xs">
              <p className="font-mono font-medium text-slate-900 tabular-nums">
                {formatIstDateTime(s.startTime)}
              </p>
              <p className={`mt-1 font-semibold ${statusColorClass(s.status)}`}>
                {formatStatusLabel(s.status)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminAnalyticsPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);

  useEffect(() => {
    apiFetch<{ stats: AdminStats }>('/api/admin/dashboard').then((res) => setStats(res.stats));
  }, []);

  if (!stats) {
    return <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  const maxSev = Math.max(1, ...stats.severityBreakdown.map((s) => s.count));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <BarChart3 className="h-4 w-4 text-teal-700" />
            <span>Appointment Outcome Distribution</span>
          </div>
          <div className="grid grid-cols-3 gap-4 pt-2 text-center">
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
              <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums">
                {stats.upcomingAppointments}
              </p>
              <p className="mt-1 text-xs text-slate-600">Upcoming</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
              <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {stats.completedAppointments}
              </p>
              <p className="mt-1 text-xs text-slate-600">Completed</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
              <p className="font-mono text-2xl font-bold text-rose-700 tabular-nums">
                {stats.cancelledAppointments}
              </p>
              <p className="mt-1 text-xs text-slate-600">Cancelled</p>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Pending pre-visit summaries awaiting doctor review:{' '}
            <span className="font-mono font-semibold text-slate-900">{stats.pendingSummaries}</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Symptom Severity Breakdown
          </h3>
          <div className="space-y-3">
            {stats.severityBreakdown.map((item) => (
              <div key={item.severity} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className={`font-semibold ${statusColorClass(item.severity)}`}>
                    {item.severity}
                  </span>
                  <span className="font-mono text-slate-700 tabular-nums">{item.count}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      item.severity === 'Severe'
                        ? 'bg-rose-600'
                        : item.severity === 'Moderate'
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.round((item.count / maxSev) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
