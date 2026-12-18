import { useState } from 'react';
import { Stethoscope } from 'lucide-react';

interface DoctorPortraitProps {
  src?: string | null;
  name: string;
  className?: string;
}

export function DoctorPortrait({ src, name, className = 'h-16 w-16' }: DoctorPortraitProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-gradient-to-br from-teal-50 to-slate-100 text-teal-700`}
        aria-label={name}
      >
        <Stethoscope className="h-6 w-6" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} shrink-0 rounded-xl border border-slate-200 object-cover`}
    />
  );
}
