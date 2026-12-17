import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { AdminDashboard } from './pages/AdminDashboard';
import { TeacherDashboard } from './pages/TeacherDashboard';
import { StudentDashboard } from './pages/StudentDashboard';
import { StudentManagement } from './pages/StudentManagement';
import { TeacherManagement } from './pages/TeacherManagement';
import { AttendanceScanner } from './pages/AttendanceScanner';
import { Reports } from './pages/Reports';
import { ScanLine } from 'lucide-react';

const SessionLoader: React.FC = () => (
  <div className="min-h-screen bg-[#f6f7fb] dark:bg-[#070d1f] flex flex-col items-center justify-center gap-4 px-4">
    <div className="w-12 h-12 rounded-2xl bg-[#0b142b] dark:bg-[#132042] border border-indigo-400/25 flex items-center justify-center shadow-lg shadow-indigo-950/20">
      <ScanLine className="w-6 h-6 text-[#bebbfa] animate-pulse" />
    </div>
    <div className="flex flex-col items-center gap-1">
      <p className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">SnapAttend</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">Verifying your workspace session...</p>
    </div>
  </div>
);

// Protected Route Guard
const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  allowedRoles?: ('Admin' | 'Teacher' | 'Student')[];
}> = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <SessionLoader />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === 'Admin') return <Navigate to="/admin/dashboard" replace />;
    if (user.role === 'Teacher') return <Navigate to="/teacher/dashboard" replace />;
    return <Navigate to="/student/dashboard" replace />;
  }

  return <>{children}</>;
};

// Home router selector: chooses landing page depending on auth state & role
const HomeRoute: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <SessionLoader />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'Admin') return <Navigate to="/admin/dashboard" replace />;
  if (user.role === 'Teacher') return <Navigate to="/teacher/dashboard" replace />;
  return <Navigate to="/student/dashboard" replace />;
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Authentication Portals */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Admin Protected Routes */}
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowedRoles={['Admin']}>
                <Layout>
                  <Routes>
                    <Route path="dashboard" element={<AdminDashboard />} />
                    <Route path="students" element={<StudentManagement />} />
                    <Route path="teachers" element={<TeacherManagement />} />
                    <Route path="scanner" element={<AttendanceScanner />} />
                    <Route path="reports" element={<Reports />} />
                    <Route path="*" element={<Navigate to="dashboard" replace />} />
                  </Routes>
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Teacher Protected Routes */}
          <Route
            path="/teacher/*"
            element={
              <ProtectedRoute allowedRoles={['Teacher']}>
                <Layout>
                  <Routes>
                    <Route path="dashboard" element={<TeacherDashboard />} />
                    <Route path="scanner" element={<AttendanceScanner />} />
                    <Route path="reports" element={<Reports />} />
                    <Route path="*" element={<Navigate to="dashboard" replace />} />
                  </Routes>
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Student Protected Routes */}
          <Route
            path="/student/*"
            element={
              <ProtectedRoute allowedRoles={['Student']}>
                <Layout>
                  <Routes>
                    <Route path="dashboard" element={<StudentDashboard />} />
                    <Route path="live-attendance" element={<AttendanceScanner />} />
                    <Route path="*" element={<Navigate to="dashboard" replace />} />
                  </Routes>
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* General Fallbacks */}
          <Route path="/" element={<HomeRoute />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
