import React, { useState } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { CameraSettingsButton } from '../components/CameraSettingsButton';
import {
  Mail,
  Key,
  UserCheck,
  ShieldAlert,
  ArrowRight,
  ScanLine,
  GraduationCap,
  Briefcase,
  Shield,
  Eye,
  EyeOff,
  CheckCircle2,
  BarChart3,
  Camera,
} from 'lucide-react';

export const Login: React.FC = () => {
  const { loginAdmin, loginStudent, loginTeacher, user, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<'Student' | 'Teacher' | 'Admin'>('Student');
  const [formData, setFormData] = useState({
    identifier: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authLoading && isAuthenticated && user) {
    const dest =
      user.role === 'Admin'
        ? '/admin/dashboard'
        : user.role === 'Teacher'
        ? '/teacher/dashboard'
        : '/student/dashboard';
    return <Navigate to={dest} replace />;
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    if (error) setError(null);
  };

  const handleRoleChange = (newRole: 'Student' | 'Teacher' | 'Admin') => {
    setRole(newRole);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.identifier || !formData.password) {
      setError('Please enter all required credentials.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (role === 'Admin') {
        await loginAdmin(formData.identifier, formData.password);
        navigate('/admin/dashboard');
      } else if (role === 'Teacher') {
        await loginTeacher(formData.identifier, formData.password);
        navigate('/teacher/dashboard');
      } else {
        await loginStudent(formData.identifier, formData.password);
        navigate('/student/dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'Invalid login credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7fb] dark:bg-[#070d1f] flex flex-col lg:flex-row transition-colors duration-300">
      {/* Left Brand Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[44%] bg-[#0b142b] text-white p-10 xl:p-14 flex-col justify-between relative overflow-hidden border-r border-slate-800/80">
        {/* Soft Lavender Glow Accents */}
        <div className="absolute -top-28 -right-24 w-80 h-80 rounded-full bg-[#6e63eb]/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-[#4338ca]/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6e63eb] to-[#4338ca] flex items-center justify-center text-white shadow-lg ring-1 ring-white/15">
            <ScanLine className="w-5 h-5" />
          </div>
          <div>
            <span className="font-display font-bold text-lg tracking-tight text-white block leading-none">
              SnapAttend
            </span>
            <span className="text-xs text-[#bebbfa] mt-1 block">AI Attendance Platform</span>
          </div>
        </div>

        <div className="relative z-10 space-y-8 max-w-md my-auto py-10">
          <div className="space-y-3">
            <h2 className="font-display font-bold text-3xl xl:text-4xl tracking-tight text-white leading-[1.15] text-balance">
              Seamless biometric attendance for modern classrooms.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Verify student check-ins in seconds with facial recognition, manage live class rosters, and export institutional reports from one unified workspace.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
              <div className="w-9 h-9 rounded-xl bg-[#6e63eb]/20 text-[#bebbfa] flex items-center justify-center shrink-0">
                <Camera className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Real-Time Facial Verification</h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Instant webcam and photo matching powered by configurable confidence thresholds.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
              <div className="w-9 h-9 rounded-xl bg-[#6e63eb]/20 text-[#bebbfa] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Role-Scoped Portals</h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Dedicated workspaces for students, faculty members, and academic administrators.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
              <div className="w-9 h-9 rounded-xl bg-[#6e63eb]/20 text-[#bebbfa] flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Automated Reports & Analytics</h3>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Track daily, weekly, monthly, and department coverage with one-click CSV exports.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          SnapAttend · Smart Academic Attendance Management
        </p>
      </div>

      {/* Right Authentication Panel */}
      <div className="flex-1 flex flex-col justify-between p-4 sm:p-8 lg:p-12 relative">
        {/* Top Controls */}
        <div className="flex items-center justify-between lg:justify-end gap-3">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0b142b] flex items-center justify-center text-[#bebbfa]">
              <ScanLine className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-base text-slate-900 dark:text-white">
              SnapAttend
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <CameraSettingsButton />
            <ThemeToggle />
          </div>
        </div>

        {/* Form Container */}
        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-6">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight">
              Welcome back
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
              Select your portal role and sign in to continue.
            </p>
          </div>

          <div className="sa-card rounded-2xl p-6 sm:p-7">
            {/* Role Selector */}
            <div className="grid grid-cols-3 p-1 bg-[#f4f5ff] dark:bg-[#132042] border border-[#d9d8fd]/70 dark:border-slate-700/60 rounded-xl mb-6 gap-1">
              <button
                onClick={() => handleRoleChange('Student')}
                id="role-student-btn"
                type="button"
                className={`py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  role === 'Student'
                    ? 'bg-[#0b142b] dark:bg-[#5548d9] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Student</span>
              </button>

              <button
                onClick={() => handleRoleChange('Teacher')}
                id="role-teacher-btn"
                type="button"
                className={`py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  role === 'Teacher'
                    ? 'bg-[#0b142b] dark:bg-[#5548d9] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Teacher</span>
              </button>

              <button
                onClick={() => handleRoleChange('Admin')}
                id="role-admin-btn"
                type="button"
                className={`py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  role === 'Admin'
                    ? 'bg-[#0b142b] dark:bg-[#5548d9] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-medium">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="identifier"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {role === 'Admin'
                    ? 'Admin Email Address'
                    : role === 'Teacher'
                    ? 'Teacher ID or Email'
                    : 'Roll Number'}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    {role === 'Admin' ? (
                      <Mail className="w-4 h-4" />
                    ) : role === 'Teacher' ? (
                      <Briefcase className="w-4 h-4" />
                    ) : (
                      <UserCheck className="w-4 h-4" />
                    )}
                  </div>
                  <input
                    id="identifier"
                    name="identifier"
                    type={role === 'Admin' ? 'email' : 'text'}
                    placeholder={
                      role === 'Admin'
                        ? 'Enter admin email'
                        : role === 'Teacher'
                        ? 'Enter teacher ID or email'
                        : 'Enter roll number'
                    }
                    value={formData.identifier}
                    onChange={handleChange}
                    required
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-[#5548d9] transition-all font-mono"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Key className="w-4 h-4" />
                  </div>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-[#5548d9] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    id="toggle-login-password-visibility"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                id="login-submit-btn"
                className="w-full mt-2 bg-[#0b142b] hover:bg-[#132042] dark:bg-[#5548d9] dark:hover:bg-[#6e63eb] text-white font-semibold text-sm py-3 rounded-xl shadow-md shadow-indigo-950/10 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <span>Signing in...</span>
                ) : (
                  <>
                    <span>Sign In as {role}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {role === 'Student' && (
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  New student?{' '}
                  <Link
                    to="/register?role=student"
                    id="nav-student-register-link"
                    className="text-[#5548d9] dark:text-[#bebbfa] font-semibold hover:underline"
                  >
                    Enroll Biometric Face Profile
                  </Link>
                </p>
              </div>
            )}

            {role === 'Teacher' && (
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  New faculty member?{' '}
                  <Link
                    to="/register?role=teacher"
                    id="nav-teacher-register-link"
                    className="text-[#5548d9] dark:text-[#bebbfa] font-semibold hover:underline"
                  >
                    Register Faculty Account
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="text-center lg:text-right text-xs text-slate-400 dark:text-slate-500">
          Secure role-based authentication
        </div>
      </div>
    </div>
  );
};
