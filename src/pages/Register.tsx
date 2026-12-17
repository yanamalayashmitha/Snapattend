import React, { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import client from '../api/client';
import { CameraCapture } from '../components/CameraCapture';
import { ThemeToggle } from '../components/ThemeToggle';
import { CameraSettingsButton } from '../components/CameraSettingsButton';
import {
  User,
  IdCard,
  BookOpen,
  Key,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Briefcase,
  Mail,
  Phone,
  Plus,
  X,
  School,
  ShieldCheck,
  ScanLine,
} from 'lucide-react';

const DEFAULT_DEPARTMENTS = [
  'Computer Science',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Business Administration',
  'Bio-Technology',
];

const DESIGNATION_OPTIONS = [
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Senior Lecturer',
  'Lecturer',
  'Head of Department (HOD)',
  'Visiting Faculty',
];

const DEPARTMENT_SUBJECT_PRESETS: Record<string, string[]> = {
  'Computer Science': [
    'Computer Networks',
    'Data Structures & Algorithms',
    'Operating Systems',
    'Database Management Systems',
    'Artificial Intelligence',
    'Cloud Computing',
  ],
  'Electrical Engineering': [
    'Circuit Theory',
    'Digital Signal Processing',
    'Control Systems',
    'Power Electronics',
    'Microprocessors',
  ],
  'Mechanical Engineering': [
    'Thermodynamics',
    'Fluid Mechanics',
    'Theory of Machines',
    'Manufacturing Processes',
  ],
  'Civil Engineering': [
    'Structural Analysis',
    'Geotechnical Engineering',
    'Transportation Engineering',
    'Hydraulics',
  ],
  'Business Administration': [
    'Marketing Management',
    'Financial Accounting',
    'Organizational Behavior',
    'Operations Research',
  ],
  'Bio-Technology': [
    'Molecular Biology',
    'Bioprocess Engineering',
    'Genetic Engineering',
    'Immunology',
  ],
};

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialRole = searchParams.get('role') === 'teacher' ? 'teacher' : 'student';
  const [activeRole, setActiveRole] = useState<'student' | 'teacher'>(initialRole);

  const handleRoleTabChange = (role: 'student' | 'teacher') => {
    setActiveRole(role);
    setSearchParams({ role });
    setError(null);
  };

  const [studentData, setStudentData] = useState({
    name: '',
    rollNo: '',
    email: '',
    department: 'Computer Science',
    semester: 'Semester 4',
    section: 'A',
    password: '',
    confirmPassword: '',
  });

  const [teacherData, setTeacherData] = useState({
    name: '',
    teacherId: '',
    email: '',
    phone: '',
    department: 'Computer Science',
    designation: 'Assistant Professor',
    password: '',
    confirmPassword: '',
  });

  const [teacherSubjects, setTeacherSubjects] = useState<string[]>([
    'Computer Networks',
    'Operating Systems',
  ]);
  const [subjectInput, setSubjectInput] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [registeredName, setRegisteredName] = useState('');
  const [registeredRole, setRegisteredRole] = useState('');

  const handleStudentChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setStudentData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    if (error) setError(null);
  };

  const handleTeacherChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setTeacherData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'department' && teacherSubjects.length === 0 && DEPARTMENT_SUBJECT_PRESETS[value]) {
        setTeacherSubjects(DEPARTMENT_SUBJECT_PRESETS[value].slice(0, 2));
      }
      return next;
    });
    if (error) setError(null);
  };

  const handleAddSubject = () => {
    const trimmed = subjectInput.trim();
    if (!trimmed) return;
    if (!teacherSubjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setTeacherSubjects((prev) => [...prev, trimmed]);
    }
    setSubjectInput('');
  };

  const handleRemoveSubject = (subToRemove: string) => {
    setTeacherSubjects((prev) => prev.filter((s) => s !== subToRemove));
  };

  const handleAddPresetSubject = (sub: string) => {
    if (!teacherSubjects.some((s) => s.toLowerCase() === sub.toLowerCase())) {
      setTeacherSubjects((prev) => [...prev, sub]);
    }
  };

  const handleCapture = (base64Image: string) => {
    setPhoto(base64Image);
    if (error) setError(null);
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!studentData.name.trim() || !studentData.rollNo.trim() || !studentData.password || !studentData.confirmPassword) {
      setError('Please fill in all required student details.');
      return;
    }

    if (studentData.password !== studentData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (studentData.password.length < 4) {
      setError('Password should be at least 4 characters long.');
      return;
    }

    if (!photo) {
      setError('Biometric enrollment required: Please capture or upload a face photo.');
      return;
    }

    setLoading(true);

    try {
      await client.post('/students/register', {
        name: studentData.name.trim(),
        rollNo: studentData.rollNo.trim().toUpperCase(),
        email: studentData.email.trim() || `${studentData.rollNo.trim().toLowerCase()}@student.university.edu`,
        department: studentData.department,
        semester: studentData.semester,
        section: studentData.section,
        password: studentData.password,
        confirmPassword: studentData.confirmPassword,
        photoURL: photo,
      });

      setRegisteredName(studentData.name);
      setRegisteredRole('Student');
      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 2500);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed. Roll Number may already be in use.');
    } finally {
      setLoading(false);
    }
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!teacherData.name.trim() || !teacherData.teacherId.trim() || !teacherData.email.trim() || !teacherData.password || !teacherData.confirmPassword) {
      setError('Please fill in Full Name, Teacher ID, Email, Department, and Password.');
      return;
    }

    if (teacherData.password !== teacherData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (teacherData.password.length < 4) {
      setError('Password should be at least 4 characters long.');
      return;
    }

    if (teacherSubjects.length === 0) {
      setError('Please assign at least one subject that you teach.');
      return;
    }

    setLoading(true);

    try {
      await client.post('/teacher/register', {
        name: teacherData.name.trim(),
        teacherId: teacherData.teacherId.trim().toUpperCase(),
        email: teacherData.email.trim().toLowerCase(),
        phone: teacherData.phone.trim(),
        department: teacherData.department,
        designation: teacherData.designation,
        assignedSubjects: teacherSubjects,
        password: teacherData.password,
        confirmPassword: teacherData.confirmPassword,
      });

      setRegisteredName(teacherData.name);
      setRegisteredRole('Teacher');
      setSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 2500);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed. Teacher ID or Email may already be registered.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-[#5548d9] transition-all';

  return (
    <div className="min-h-screen bg-[#f6f7fb] dark:bg-[#070d1f] transition-colors duration-300">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-[#0b142b]/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            to="/login"
            id="back-to-login-link"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sign In</span>
          </Link>
          <div className="hidden sm:block h-5 w-px bg-slate-200 dark:bg-slate-800" />
          <div className="hidden sm:flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#0b142b] flex items-center justify-center text-[#bebbfa]">
              <ScanLine className="w-3.5 h-3.5" />
            </div>
            <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
              SnapAttend
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <CameraSettingsButton />
          <ThemeToggle />
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {success ? (
          <div className="sa-card rounded-2xl p-10 text-center max-w-md mx-auto mt-10">
            <div className="w-14 h-14 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white mb-2">
              {registeredRole} Registration Complete
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-1">
              Welcome, <span className="font-semibold text-slate-900 dark:text-white">{registeredName}</span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
              {registeredRole === 'Student'
                ? 'Your biometric profile has been securely saved. Redirecting to sign in...'
                : 'Your faculty profile and assigned subjects have been created. Redirecting to sign in...'}
            </p>
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div className="bg-emerald-500 h-full w-full animate-pulse" />
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Role Selector Banner */}
            <div className="sa-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white tracking-tight">
                  Create your SnapAttend account
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Enroll as a student with facial biometrics or register as a faculty instructor.
                </p>
              </div>

              <div className="grid grid-cols-2 p-1 bg-[#f4f5ff] dark:bg-[#132042] border border-[#d9d8fd]/70 dark:border-slate-700/60 rounded-xl w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => handleRoleTabChange('student')}
                  id="tab-register-student"
                  className={`flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    activeRole === 'student'
                      ? 'bg-[#0b142b] dark:bg-[#5548d9] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Student Enrollment</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRoleTabChange('teacher')}
                  id="tab-register-teacher"
                  className={`flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    activeRole === 'teacher'
                      ? 'bg-[#0b142b] dark:bg-[#5548d9] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Briefcase className="w-4 h-4" />
                  <span>Teacher Signup</span>
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* 1. STUDENT REGISTRATION */}
            {activeRole === 'student' && (
              <div className="sa-card rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <form onSubmit={handleStudentSubmit} className="lg:col-span-7 space-y-4">
                  <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
                    <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      Student Biometric Enrollment
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Enter your academic details and pair a clear portrait for automated check-ins.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Full Name *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <User className="w-4 h-4" />
                        </div>
                        <input
                          name="name"
                          id="student-name-input"
                          type="text"
                          placeholder="e.g. Jordan Patel"
                          value={studentData.name}
                          onChange={handleStudentChange}
                          required
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Roll Number *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <IdCard className="w-4 h-4" />
                        </div>
                        <input
                          name="rollNo"
                          id="student-rollno-input"
                          type="text"
                          placeholder="e.g. 24CS104"
                          value={studentData.rollNo}
                          onChange={handleStudentChange}
                          required
                          className={`${inputClass} uppercase font-mono`}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Department
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <select
                          name="department"
                          id="student-department-select"
                          value={studentData.department}
                          onChange={handleStudentChange}
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-[#5548d9]"
                        >
                          {DEFAULT_DEPARTMENTS.map((dept) => (
                            <option key={dept} value={dept}>
                              {dept}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Semester
                      </label>
                      <select
                        name="semester"
                        id="student-semester-select"
                        value={studentData.semester}
                        onChange={handleStudentChange}
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-[#5548d9]"
                      >
                        {['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8'].map(
                          (sem) => (
                            <option key={sem} value={sem}>
                              {sem}
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Section
                      </label>
                      <select
                        name="section"
                        id="student-section-select"
                        value={studentData.section}
                        onChange={handleStudentChange}
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-[#5548d9]"
                      >
                        {['A', 'B', 'C', 'D'].map((sec) => (
                          <option key={sec} value={sec}>
                            Section {sec}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Student Email <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        name="email"
                        id="student-email-input"
                        type="email"
                        placeholder="student@institution.edu"
                        value={studentData.email}
                        onChange={handleStudentChange}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Password *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Key className="w-4 h-4" />
                        </div>
                        <input
                          name="password"
                          id="student-password-input"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="••••••••"
                          value={studentData.password}
                          onChange={handleStudentChange}
                          required
                          className={`${inputClass} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          id="toggle-student-password-visibility"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Confirm Password *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Key className="w-4 h-4" />
                        </div>
                        <input
                          name="confirmPassword"
                          id="student-confirm-password-input"
                          type={showConfirmPassword ? 'text' : 'password'}
                          placeholder="••••••••"
                          value={studentData.confirmPassword}
                          onChange={handleStudentChange}
                          required
                          className={`${inputClass} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          id="toggle-student-confirm-password-visibility"
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    id="student-submit-btn"
                    className="w-full mt-2 bg-[#0b142b] hover:bg-[#132042] dark:bg-[#5548d9] dark:hover:bg-[#6e63eb] text-white font-semibold text-sm py-3 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? (
                      <span>Creating Biometric Profile...</span>
                    ) : (
                      <>
                        <span>Submit Student Enrollment</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Right Column: Face Capture */}
                <div className="lg:col-span-5 flex flex-col gap-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Biometric Face Capture
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Center your face in good lighting or upload a clear frontal portrait.
                    </p>
                  </div>

                  <CameraCapture
                    onCapture={handleCapture}
                    buttonText="Capture Biometric Image"
                    isLoading={loading}
                  />

                  {photo ? (
                    <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800/60 font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Face portrait captured and ready for enrollment.</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 bg-[#f4f5ff] dark:bg-[#132042] p-3 rounded-xl border border-[#d9d8fd]/70 dark:border-slate-700/60 font-medium">
                      <AlertCircle className="w-4 h-4 shrink-0 text-[#5548d9] dark:text-[#bebbfa]" />
                      <span>Awaiting face photo capture or upload.</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. TEACHER REGISTRATION */}
            {activeRole === 'teacher' && (
              <div className="sa-card rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <form onSubmit={handleTeacherSubmit} className="lg:col-span-7 space-y-4">
                  <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
                    <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      Teacher / Faculty Registration
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Set up your instructor profile, department, and assigned subjects.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Full Name & Title *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <User className="w-4 h-4" />
                        </div>
                        <input
                          name="name"
                          id="teacher-name-input"
                          type="text"
                          placeholder="e.g. Dr. Elena Vance"
                          value={teacherData.name}
                          onChange={handleTeacherChange}
                          required
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Teacher / Faculty ID *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Briefcase className="w-4 h-4" />
                        </div>
                        <input
                          name="teacherId"
                          id="teacher-id-input"
                          type="text"
                          placeholder="e.g. TCH_105"
                          value={teacherData.teacherId}
                          onChange={handleTeacherChange}
                          required
                          className={`${inputClass} uppercase font-mono`}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Institutional Email *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Mail className="w-4 h-4" />
                        </div>
                        <input
                          name="email"
                          id="teacher-email-input"
                          type="email"
                          placeholder="e.g. faculty@institution.edu"
                          value={teacherData.email}
                          onChange={handleTeacherChange}
                          required
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Contact Phone
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Phone className="w-4 h-4" />
                        </div>
                        <input
                          name="phone"
                          id="teacher-phone-input"
                          type="tel"
                          placeholder="+1 (555) 234-5678"
                          value={teacherData.phone}
                          onChange={handleTeacherChange}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Primary Department *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <School className="w-4 h-4" />
                        </div>
                        <select
                          name="department"
                          id="teacher-department-select"
                          value={teacherData.department}
                          onChange={handleTeacherChange}
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-[#5548d9]"
                        >
                          {DEFAULT_DEPARTMENTS.map((dept) => (
                            <option key={dept} value={dept}>
                              {dept}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Academic Designation
                      </label>
                      <select
                        name="designation"
                        id="teacher-designation-select"
                        value={teacherData.designation}
                        onChange={handleTeacherChange}
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-[#5548d9]"
                      >
                        {DESIGNATION_OPTIONS.map((desig) => (
                          <option key={desig} value={desig}>
                            {desig}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Assigned Subjects *
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2 min-h-[38px] p-2.5 rounded-xl bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80">
                      {teacherSubjects.length === 0 ? (
                        <span className="text-xs text-slate-400">No subjects added yet.</span>
                      ) : (
                        teacherSubjects.map((sub) => (
                          <span
                            key={sub}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#eaeafe] dark:bg-[#1d2f5e] text-[#312e81] dark:text-[#eaeafe] border border-[#bebbfa]/60 dark:border-indigo-500/30 text-xs font-medium"
                          >
                            <span>{sub}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSubject(sub)}
                              className="text-[#5548d9] dark:text-[#bebbfa] hover:text-rose-600 cursor-pointer"
                              aria-label={`Remove ${sub}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Add subject (e.g. Distributed Systems)"
                        value={subjectInput}
                        onChange={(e) => setSubjectInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSubject();
                          }
                        }}
                        className="flex-1 px-3.5 py-2 bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-[#5548d9]"
                      />
                      <button
                        type="button"
                        onClick={handleAddSubject}
                        className="px-3.5 py-2 bg-[#f4f5ff] hover:bg-[#eaeafe] dark:bg-[#1d2f5e] dark:hover:bg-[#5548d9] text-[#5548d9] dark:text-[#eaeafe] rounded-xl text-xs font-semibold flex items-center gap-1 border border-[#d9d8fd] dark:border-indigo-500/30 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>

                    {DEPARTMENT_SUBJECT_PRESETS[teacherData.department] && (
                      <div className="mt-2.5">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Quick presets for {teacherData.department}:
                        </span>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {DEPARTMENT_SUBJECT_PRESETS[teacherData.department].map((preset) => {
                            const isAdded = teacherSubjects.includes(preset);
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => (isAdded ? handleRemoveSubject(preset) : handleAddPresetSubject(preset))}
                                className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                                  isAdded
                                    ? 'bg-[#0b142b] dark:bg-[#5548d9] text-white border-transparent font-medium'
                                    : 'bg-white dark:bg-[#132042] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#5548d9]'
                                }`}
                              >
                                {isAdded ? `✓ ${preset}` : `+ ${preset}`}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Account Password *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Key className="w-4 h-4" />
                        </div>
                        <input
                          name="password"
                          id="teacher-password-input"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="••••••••"
                          value={teacherData.password}
                          onChange={handleTeacherChange}
                          required
                          className={`${inputClass} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          id="toggle-teacher-password-visibility"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Confirm Password *
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Key className="w-4 h-4" />
                        </div>
                        <input
                          name="confirmPassword"
                          id="teacher-confirm-password-input"
                          type={showConfirmPassword ? 'text' : 'password'}
                          placeholder="••••••••"
                          value={teacherData.confirmPassword}
                          onChange={handleTeacherChange}
                          required
                          className={`${inputClass} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          id="toggle-teacher-confirm-password-visibility"
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    id="teacher-submit-btn"
                    className="w-full mt-2 bg-[#0b142b] hover:bg-[#132042] dark:bg-[#5548d9] dark:hover:bg-[#6e63eb] text-white font-semibold text-sm py-3 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? (
                      <span>Creating Faculty Profile...</span>
                    ) : (
                      <>
                        <span>Complete Faculty Registration</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Right Column: Faculty Summary */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="sa-lavender-panel p-5 rounded-2xl space-y-4">
                    <div className="flex items-center gap-2.5 text-[#0b142b] dark:text-[#eaeafe] font-display font-bold text-sm">
                      <ShieldCheck className="w-5 h-5 text-[#5548d9] dark:text-[#bebbfa]" />
                      <span>Faculty Portal Capabilities</span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Faculty accounts provide full classroom tools to run live biometric sessions and verify daily student attendance.
                    </p>

                    <div className="space-y-3 pt-1">
                      <div className="flex items-start gap-3 text-xs">
                        <div className="w-6 h-6 rounded-lg bg-[#0b142b] dark:bg-[#5548d9] text-white flex items-center justify-center shrink-0 text-[11px] font-bold">
                          1
                        </div>
                        <div>
                          <strong className="block font-semibold text-slate-900 dark:text-white">
                            Live Classroom Sessions
                          </strong>
                          <span className="text-slate-500 dark:text-slate-400">
                            Launch webcam face recognition scanners during lectures.
                          </span>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 text-xs">
                        <div className="w-6 h-6 rounded-lg bg-[#0b142b] dark:bg-[#5548d9] text-white flex items-center justify-center shrink-0 text-[11px] font-bold">
                          2
                        </div>
                        <div>
                          <strong className="block font-semibold text-slate-900 dark:text-white">
                            Roster & Subject Scoping
                          </strong>
                          <span className="text-slate-500 dark:text-slate-400">
                            Toggle daily attendance rosters and manage assigned subjects.
                          </span>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 text-xs">
                        <div className="w-6 h-6 rounded-lg bg-[#0b142b] dark:bg-[#5548d9] text-white flex items-center justify-center shrink-0 text-[11px] font-bold">
                          3
                        </div>
                        <div>
                          <strong className="block font-semibold text-slate-900 dark:text-white">
                            Exportable Attendance Reports
                          </strong>
                          <span className="text-slate-500 dark:text-slate-400">
                            Download CSV rosters and view periodic attendance trends.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#132042] border border-slate-200 dark:border-slate-700/70 text-xs space-y-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                      Profile Preview
                    </span>
                    <div className="text-slate-600 dark:text-slate-400 flex justify-between">
                      <span>Faculty ID</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {teacherData.teacherId || 'Not set'}
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-400 flex justify-between">
                      <span>Department</span>
                      <span className="font-medium text-slate-900 dark:text-white">{teacherData.department}</span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-400 flex justify-between">
                      <span>Courses</span>
                      <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                        {teacherSubjects.length} subject(s)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
