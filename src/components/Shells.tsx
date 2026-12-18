import { useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  Calendar,
  CalendarClock,
  ClipboardCheck,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldAlert,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../client/AuthContext';

export interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
}

interface PublicLayoutProps {
  currentPath: string;
  navigate: (path: string) => void;
  children: ReactNode;
}

export function PublicLayout({ currentPath, navigate, children }: PublicLayoutProps) {
  const { user, health } = useAuth();

  const handlePrimaryCta = () => {
    if (!user) {
      navigate('/register');
      return;
    }
    if (user.role === 'patient') navigate('/patient/book');
    else if (user.role === 'doctor') navigate('/doctor/dashboard');
    else navigate('/admin/dashboard');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {health?.mode === 'misconfigured' && (
        <div className="border-b border-rose-200 bg-rose-50 px-6 py-2.5 text-sm text-rose-900">
          <div className="mx-auto flex max-w-7xl items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-700" />
            <span>{health.error || 'Database configuration is missing.'}</span>
          </div>
        </div>
      )}

      {/* Top Bar Contract: Zone 1 Brand Wordmark, Zone 2 4 single-line links, Zone 3 1 primary action */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-left text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            ClinicFlow AI
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => navigate('/')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 hover:underline underline-offset-4 ${
                currentPath === '/' ? 'text-teal-700 font-semibold' : ''
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigate('/doctors')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 hover:underline underline-offset-4 ${
                currentPath === '/doctors' ? 'text-teal-700 font-semibold' : ''
              }`}
            >
              Doctors
            </button>
            <button
              type="button"
              onClick={() => navigate('/about')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 hover:underline underline-offset-4 ${
                currentPath === '/about' ? 'text-teal-700 font-semibold' : ''
              }`}
            >
              About
            </button>
            <button
              type="button"
              onClick={() => navigate(user ? `/${user.role}/dashboard` : '/login')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 hover:underline underline-offset-4 ${
                currentPath === '/login' ? 'text-teal-700 font-semibold' : ''
              }`}
            >
              {user ? 'Dashboard' : 'Sign In'}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              {user ? 'Open Portal' : 'Book Appointment'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-10 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-display text-base font-bold text-slate-900">ClinicFlow AI</p>
            <p className="mt-1 text-sm text-slate-500">
              Smarter Appointments. Better Patient Preparation. Connected Healthcare.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Clinic Timezone: Asia/Kolkata (IST) · Not a medical diagnosis tool.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <button type="button" onClick={() => navigate('/doctors')} className="hover:text-slate-900 cursor-pointer">
              Doctor Directory
            </button>
            <button type="button" onClick={() => navigate('/about')} className="hover:text-slate-900 cursor-pointer">
              About Clinic
            </button>
            <button type="button" onClick={() => navigate('/login')} className="hover:text-slate-900 cursor-pointer">
              Portal Login
            </button>
            <button type="button" onClick={() => navigate('/register')} className="hover:text-slate-900 cursor-pointer">
              Patient Registration
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

interface PortalLayoutProps {
  currentPath: string;
  navigate: (path: string) => void;
  pageTitle: string;
  children: ReactNode;
}

export function PortalLayout({ currentPath, navigate, pageTitle, children }: PortalLayoutProps) {
  const { user, health, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) return null;

  const patientNav: NavItem[] = [
    { label: 'Dashboard', path: '/patient/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'AI Assistant', path: '/patient/assistant', icon: <Bot className="h-4 w-4" /> },
    { label: 'Find Doctors', path: '/patient/doctors', icon: <Search className="h-4 w-4" /> },
    { label: 'Book Appointment', path: '/patient/book', icon: <Calendar className="h-4 w-4" /> },
    { label: 'My Appointments', path: '/patient/appointments', icon: <CalendarClock className="h-4 w-4" /> },
    { label: 'Symptom Intake', path: '/patient/symptoms', icon: <Activity className="h-4 w-4" /> },
    { label: 'My Submissions', path: '/patient/submissions', icon: <FileText className="h-4 w-4" /> },
    { label: 'My Profile', path: '/patient/profile', icon: <UserCheck className="h-4 w-4" /> },
  ];

  const doctorNav: NavItem[] = [
    { label: 'Dashboard', path: '/doctor/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Schedule', path: '/doctor/schedule', icon: <Calendar className="h-4 w-4" /> },
    { label: 'Symptom Review', path: '/doctor/symptoms', icon: <Activity className="h-4 w-4" /> },
    { label: 'AI Summaries', path: '/doctor/summaries', icon: <ClipboardCheck className="h-4 w-4" /> },
    { label: 'Consultation Notes', path: '/doctor/notes', icon: <FileText className="h-4 w-4" /> },
    { label: 'Availability', path: '/doctor/availability', icon: <CalendarClock className="h-4 w-4" /> },
  ];

  const adminNav: NavItem[] = [
    { label: 'Dashboard', path: '/admin/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Doctors', path: '/admin/doctors', icon: <Stethoscope className="h-4 w-4" /> },
    { label: 'Patients', path: '/admin/patients', icon: <Users className="h-4 w-4" /> },
    { label: 'Appointments', path: '/admin/appointments', icon: <Calendar className="h-4 w-4" /> },
    { label: 'Schedules', path: '/admin/schedules', icon: <CalendarClock className="h-4 w-4" /> },
    { label: 'Analytics', path: '/admin/analytics', icon: <BarChart3 className="h-4 w-4" /> },
  ];

  const navItems =
    user.role === 'patient' ? patientNav : user.role === 'doctor' ? doctorNav : adminNav;

  const roleLabel =
    user.role === 'patient' ? 'Patient Portal' : user.role === 'doctor' ? 'Doctor Portal' : 'Admin Portal';

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-left font-display text-lg font-bold tracking-tight text-slate-900 cursor-pointer"
          >
            ClinicFlow AI
          </button>
          <p className="mt-0.5 text-xs text-slate-500">{roleLabel}</p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = currentPath === item.path || currentPath.startsWith(`${item.path}/`);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-slate-900 truncate">{user.fullName}</p>
            <p className="text-slate-500 truncate">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              Public Site
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-72 flex-col bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="font-display text-base font-bold text-slate-900">ClinicFlow AI</p>
                <p className="text-xs text-slate-500">{roleLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1">
              {navItems.map((item) => {
                const active = currentPath === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => {
                      navigate(item.path);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-teal-50 text-teal-800' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 truncate">
                  {roleLabel} / {pageTitle}
                </p>
                <h1 className="font-display text-lg font-semibold text-slate-900 truncate">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0 text-xs text-slate-600">
              {health?.mode === 'demo' && (
                <span className="hidden sm:inline text-slate-500">
                  Synthetic Demo Mode · Asia/Kolkata
                </span>
              )}
              {health?.mode === 'postgres' && (
                <span className="hidden sm:inline text-emerald-700 font-medium">
                  PostgreSQL Connected · Asia/Kolkata
                </span>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
