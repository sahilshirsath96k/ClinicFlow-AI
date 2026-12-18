export const CLINIC_TZ = 'Asia/Kolkata';

export function formatIstDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: CLINIC_TZ,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso));
}

export function formatIstDate(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: CLINIC_TZ,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function formatIstTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: CLINIC_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso));
}

export function toIstDateInput(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CLINIC_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

export function formatStatusLabel(status: string): string {
  const map: Record<string, string> = {
    confirmed: 'Confirmed',
    rescheduled: 'Rescheduled',
    completed: 'Completed',
    cancelled: 'Cancelled',
    awaiting_review: 'Awaiting Doctor Review',
    reviewed: 'Reviewed by Doctor',
    available: 'Available',
    booked: 'Booked',
    blocked: 'Blocked',
    urgent_emergency: 'Urgent Emergency Flag',
    routine: 'Routine Intake',
  };
  return map[status] ?? status;
}

export function statusColorClass(status: string): string {
  switch (status) {
    case 'confirmed':
    case 'available':
    case 'reviewed':
    case 'completed':
      return 'text-emerald-700';
    case 'rescheduled':
    case 'awaiting_review':
    case 'Moderate':
      return 'text-amber-700';
    case 'cancelled':
    case 'urgent_emergency':
    case 'Severe':
    case 'blocked':
      return 'text-rose-700';
    default:
      return 'text-slate-600';
  }
}
