import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './client/AuthContext';
import { PortalLayout, PublicLayout } from './components/Shells';
import {
  AdminAnalyticsPage,
  AdminAppointmentsPage,
  AdminDashboardPage,
  AdminDoctorsPage,
  AdminPatientsPage,
  AdminSchedulesPage,
} from './pages/AdminPages';
import {
  DoctorAvailabilityPage,
  DoctorDashboardPage,
  DoctorNotesPage,
  DoctorPatientDetailsPage,
  DoctorSchedulePage,
  DoctorSummaryReviewPage,
  DoctorSymptomReviewPage,
} from './pages/DoctorPages';
import {
  PatientAppointmentsPage,
  PatientAssistantPage,
  PatientBookingPage,
  PatientDashboardPage,
  PatientDoctorProfilePage,
  PatientDoctorsPage,
  PatientProfilePage,
  PatientSubmissionsPage,
  PatientSymptomIntakePage,
} from './pages/PatientPages';
import {
  AboutClinicPage,
  LandingPage,
  LoginPage,
  PublicDoctorDirectoryPage,
  RegisterPage,
} from './pages/PublicPages';

function parseRoute(fullPath: string): { path: string; query: URLSearchParams } {
  const [pathname, search = ''] = fullPath.split('?');
  return { path: pathname || '/', query: new URLSearchParams(search) };
}

function ClinicRouter() {
  const { user, loading } = useAuth();
  const [locationStr, setLocationStr] = useState(
    () => `${window.location.pathname}${window.location.search}`
  );

  useEffect(() => {
    const onPopState = () => {
      setLocationStr(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setLocationStr(nextPath);
    window.scrollTo({ top: 0 });
  }, []);

  const { path, query } = parseRoute(locationStr);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading ClinicFlow AI...
      </div>
    );
  }

  // Public pages
  if (path === '/') {
    return (
      <PublicLayout currentPath={path} navigate={navigate}>
        <LandingPage navigate={navigate} />
      </PublicLayout>
    );
  }
  if (path === '/about') {
    return (
      <PublicLayout currentPath={path} navigate={navigate}>
        <AboutClinicPage navigate={navigate} />
      </PublicLayout>
    );
  }
  if (path === '/doctors') {
    return (
      <PublicLayout currentPath={path} navigate={navigate}>
        <PublicDoctorDirectoryPage navigate={navigate} />
      </PublicLayout>
    );
  }
  if (path === '/login') {
    return (
      <PublicLayout currentPath={path} navigate={navigate}>
        <LoginPage navigate={navigate} />
      </PublicLayout>
    );
  }
  if (path === '/register') {
    return (
      <PublicLayout currentPath={path} navigate={navigate}>
        <RegisterPage navigate={navigate} />
      </PublicLayout>
    );
  }

  // Protected route helper
  if (!user) {
    return (
      <PublicLayout currentPath="/login" navigate={navigate}>
        <LoginPage navigate={navigate} />
      </PublicLayout>
    );
  }

  const renderRoleMismatch = (required: string) => (
    <PublicLayout currentPath={path} navigate={navigate}>
      <div className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Access Restricted</h1>
        <p className="mt-2 text-sm text-slate-600">
          This route requires a {required} account. You are currently signed in as {user.role}.
        </p>
        <button
          type="button"
          onClick={() => navigate(`/${user.role}/dashboard`)}
          className="mt-5 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          Go to My Dashboard
        </button>
      </div>
    </PublicLayout>
  );

  // Patient Portal Routes
  if (path.startsWith('/patient')) {
    if (user.role !== 'patient') return renderRoleMismatch('patient');

    const doctorMatch = path.match(/^\/patient\/doctors\/([^/]+)$/);
    if (doctorMatch) {
      return (
        <PortalLayout currentPath={path} navigate={navigate} pageTitle="Doctor Profile & Slots">
          <PatientDoctorProfilePage doctorId={doctorMatch[1]} navigate={navigate} />
        </PortalLayout>
      );
    }

    switch (path) {
      case '/patient/dashboard':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Patient Dashboard">
            <PatientDashboardPage navigate={navigate} />
          </PortalLayout>
        );
      case '/patient/assistant':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="ClinicFlow AI Assistant">
            <PatientAssistantPage navigate={navigate} />
          </PortalLayout>
        );
      case '/patient/doctors':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Find Doctors">
            <PatientDoctorsPage navigate={navigate} />
          </PortalLayout>
        );
      case '/patient/book':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Book Appointment">
            <PatientBookingPage navigate={navigate} />
          </PortalLayout>
        );
      case '/patient/appointments':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="My Appointments">
            <PatientAppointmentsPage navigate={navigate} />
          </PortalLayout>
        );
      case '/patient/symptoms':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Symptom Intake">
            <PatientSymptomIntakePage
              preselectedAppointmentId={query.get('appointmentId') || undefined}
              navigate={navigate}
            />
          </PortalLayout>
        );
      case '/patient/submissions':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="My Medical Submissions">
            <PatientSubmissionsPage navigate={navigate} />
          </PortalLayout>
        );
      case '/patient/profile':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Patient Profile">
            <PatientProfilePage />
          </PortalLayout>
        );
      default:
        return (
          <PortalLayout currentPath="/patient/dashboard" navigate={navigate} pageTitle="Patient Dashboard">
            <PatientDashboardPage navigate={navigate} />
          </PortalLayout>
        );
    }
  }

  // Doctor Portal Routes
  if (path.startsWith('/doctor')) {
    if (user.role !== 'doctor') return renderRoleMismatch('doctor');

    const patientMatch = path.match(/^\/doctor\/patients\/([^/]+)$/);
    if (patientMatch) {
      return (
        <PortalLayout currentPath={path} navigate={navigate} pageTitle="Assigned Patient Details">
          <DoctorPatientDetailsPage patientId={patientMatch[1]} navigate={navigate} />
        </PortalLayout>
      );
    }

    switch (path) {
      case '/doctor/dashboard':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Doctor Dashboard">
            <DoctorDashboardPage navigate={navigate} />
          </PortalLayout>
        );
      case '/doctor/schedule':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Appointment Schedule">
            <DoctorSchedulePage navigate={navigate} />
          </PortalLayout>
        );
      case '/doctor/symptoms':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Symptom Review">
            <DoctorSymptomReviewPage
              preselectedAppointmentId={query.get('appointmentId') || undefined}
              navigate={navigate}
            />
          </PortalLayout>
        );
      case '/doctor/summaries':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="AI Summary Review">
            <DoctorSummaryReviewPage
              preselectedAppointmentId={query.get('appointmentId') || undefined}
              navigate={navigate}
            />
          </PortalLayout>
        );
      case '/doctor/notes':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Consultation Notes">
            <DoctorNotesPage
              preselectedAppointmentId={query.get('appointmentId') || undefined}
              navigate={navigate}
            />
          </PortalLayout>
        );
      case '/doctor/availability':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Availability Management">
            <DoctorAvailabilityPage />
          </PortalLayout>
        );
      default:
        return (
          <PortalLayout currentPath="/doctor/dashboard" navigate={navigate} pageTitle="Doctor Dashboard">
            <DoctorDashboardPage navigate={navigate} />
          </PortalLayout>
        );
    }
  }

  // Admin Portal Routes
  if (path.startsWith('/admin')) {
    if (user.role !== 'admin') return renderRoleMismatch('admin');

    switch (path) {
      case '/admin/dashboard':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Admin Dashboard">
            <AdminDashboardPage navigate={navigate} />
          </PortalLayout>
        );
      case '/admin/doctors':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Doctor Management">
            <AdminDoctorsPage />
          </PortalLayout>
        );
      case '/admin/patients':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Patient Management">
            <AdminPatientsPage />
          </PortalLayout>
        );
      case '/admin/appointments':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Appointment Management">
            <AdminAppointmentsPage />
          </PortalLayout>
        );
      case '/admin/schedules':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Schedule Management">
            <AdminSchedulesPage />
          </PortalLayout>
        );
      case '/admin/analytics':
        return (
          <PortalLayout currentPath={path} navigate={navigate} pageTitle="Clinic Analytics">
            <AdminAnalyticsPage />
          </PortalLayout>
        );
      default:
        return (
          <PortalLayout currentPath="/admin/dashboard" navigate={navigate} pageTitle="Admin Dashboard">
            <AdminDashboardPage navigate={navigate} />
          </PortalLayout>
        );
    }
  }

  return (
    <PublicLayout currentPath="/" navigate={navigate}>
      <LandingPage navigate={navigate} />
    </PublicLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ClinicRouter />
    </AuthProvider>
  );
}
