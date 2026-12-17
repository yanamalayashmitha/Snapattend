import React, { useState, useEffect } from 'react';
import {
  Users,
  Calendar as CalendarIcon,
  Play,
  Square,
  CheckCircle2,
  XCircle,
  Download,
  Search,
  RefreshCw,
  Lock,
  GraduationCap,
  Camera,
  AlertCircle,
  Scan,
  Maximize2,
  X,
  Sparkles,
  Loader2,
  AlertTriangle,
  Save,
  Check,
  UserCheck,
  UserX,
  Radio
} from 'lucide-react';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { CameraCapture } from '../components/CameraCapture';
import { getISTDateString } from '../utils/dateUtils';

interface Department {
  id: string;
  name: string;
  code: string;
}

interface Subject {
  id: string;
  name: string;
  code: string;
  department: string;
  semester: string;
}

interface Session {
  sessionId: string;
  teacherId: string;
  teacherName: string;
  department: string;
  semester: string;
  subject: string;
  section: string;
  date: string;
  startTime: string;
  endTime?: string;
  status: 'active' | 'completed';
}

interface ClassStudentRecord {
  studentId: string;
  name: string;
  rollNo: string;
  department: string;
  semester: string;
  section?: string;
  photoURL?: string;
  status: 'Present' | 'Absent';
  time?: string;
  verifiedBy?: string;
  overallAttendance?: number;
  classesAttended?: number;
  totalClasses?: number;
}

interface AttendanceRecord {
  attendanceId: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  subject: string;
  time: string;
  date: string;
  status: 'Present' | 'Absent';
  confidence: number;
  verifiedBy?: string;
}

export const TeacherDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [activeSession, setActiveSession] = useState<Session | null>(null);

  // Tabs
  const [activeTab, setActiveTab] = useState<'dailyClass' | 'session' | 'history'>('dailyClass');

  // Daily Class Sheet State
  const [selectedDate, setSelectedDate] = useState<string>(getISTDateString());
  const [classStudents, setClassStudents] = useState<ClassStudentRecord[]>([]);
  const [classInfo, setClassInfo] = useState<any>(null);
  const [loadingClassStudents, setLoadingClassStudents] = useState(false);
  const [savingDailySheet, setSavingDailySheet] = useState(false);
  const [sheetSaveSuccess, setSheetSaveSuccess] = useState<string | null>(null);
  const [sheetSaveError, setSheetSaveError] = useState<string | null>(null);

  // Metadata
  const [departments, setDepartments] = useState<Department[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sessionStudents, setSessionStudents] = useState<any[]>([]);
  const [sessionAttendance, setSessionAttendance] = useState<AttendanceRecord[]>([]);

  // Create Session Form
  const [selectedDept, setSelectedDept] = useState(user?.department || 'Computer Science and Engineering');
  const [selectedSemester, setSelectedSemester] = useState('Semester 4');
  const [selectedSubject, setSelectedSubject] = useState(user?.assignedSubjects?.[0] || 'Data Structures');
  const [selectedSection, setSelectedSection] = useState('A');
  const [isStartingSession, setIsStartingSession] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Search
  const [searchQuery, setSearchQuery] = useState('');

  // Biometric Face Scanner Modal state
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  const [scanError, setScanError] = useState<any>(null);

  // Change Password
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const fetchDashboard = async () => {
    try {
      setRefreshing(true);
      const [dashRes, deptRes, subRes] = await Promise.all([
        client.get('/teacher/dashboard'),
        client.get('/departments'),
        client.get('/subjects')
      ]);

      setDashboardData(dashRes.data);
      setActiveSession(dashRes.data.stats?.activeSession || null);
      setDepartments(deptRes.data);
      setSubjects(subRes.data);

      if (dashRes.data.stats?.activeSession) {
        fetchSessionStudents(dashRes.data.stats.activeSession);
      }
    } catch (err: any) {
      console.error('Failed to load teacher dashboard:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchClassStudents = async (date: string) => {
    try {
      setLoadingClassStudents(true);
      const res = await client.get(`/teacher/class-students?date=${date}`);
      setClassStudents(res.data.students || []);
      setClassInfo(res.data.classInfo || null);
    } catch (err) {
      console.error('Failed to load class students:', err);
    } finally {
      setLoadingClassStudents(false);
    }
  };

  const fetchSessionStudents = async (session: Session) => {
    try {
      const [stuRes, attRes] = await Promise.all([
        client.get(`/students?department=${encodeURIComponent(session.department)}&semester=${encodeURIComponent(session.semester)}`),
        client.get(`/attendance/today?sessionId=${session.sessionId}`)
      ]);
      setSessionStudents(stuRes.data);
      setSessionAttendance(attRes.data);
    } catch (err) {
      console.error('Failed to fetch class students:', err);
    }
  };

  useEffect(() => {
    fetchDashboard();
    fetchClassStudents(selectedDate);
  }, []);

  useEffect(() => {
    fetchClassStudents(selectedDate);
  }, [selectedDate]);

  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    setIsStartingSession(true);

    try {
      const res = await client.post('/teacher/session/create', {
        department: selectedDept,
        semester: selectedSemester,
        subject: selectedSubject,
        section: selectedSection
      });

      setActiveSession(res.data.session);
      setActionSuccess(res.data.message);
      fetchSessionStudents(res.data.session);
      fetchDashboard();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to start attendance session.');
    } finally {
      setIsStartingSession(false);
    }
  };

  const handleEndSession = async () => {
    if (!activeSession) return;
    try {
      const res = await client.post('/teacher/session/end', { sessionId: activeSession.sessionId });
      setActionSuccess(res.data.message);
      setActiveSession(null);
      fetchDashboard();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to close session.');
    }
  };

  const handleToggleDailyStudent = (studentId: string) => {
    setClassStudents((prev) =>
      prev.map((stu) => {
        if (stu.studentId === studentId) {
          const nextStatus = stu.status === 'Present' ? 'Absent' : 'Present';
          return {
            ...stu,
            status: nextStatus,
            time: nextStatus === 'Present' ? stu.time || new Date().toLocaleTimeString('en-US', { hour12: true }) : undefined
          };
        }
        return stu;
      })
    );
  };

  const handleMarkAllClass = (status: 'Present' | 'Absent') => {
    const currentTime = new Date().toLocaleTimeString('en-US', { hour12: true });
    setClassStudents((prev) =>
      prev.map((stu) => ({
        ...stu,
        status,
        time: status === 'Present' ? stu.time || currentTime : undefined
      }))
    );
  };

  const handleSaveDailySheet = async () => {
    setSavingDailySheet(true);
    setSheetSaveSuccess(null);
    setSheetSaveError(null);

    try {
      const records = classStudents.map((s) => ({
        studentId: s.studentId,
        status: s.status
      }));

      const res = await client.post('/teacher/attendance/save-daily-sheet', {
        date: selectedDate,
        records
      });

      setSheetSaveSuccess(res.data.message || 'Daily attendance sheet saved successfully!');
      setTimeout(() => setSheetSaveSuccess(null), 3500);
      fetchClassStudents(selectedDate);
      fetchDashboard();
    } catch (err: any) {
      setSheetSaveError(err.response?.data?.error || 'Failed to save attendance sheet.');
    } finally {
      setSavingDailySheet(false);
    }
  };

  const handleManualToggleSession = async (studentId: string, currentStatus: 'Present' | 'Absent' | 'Not Marked') => {
    if (!activeSession) return;
    const newStatus = currentStatus === 'Present' ? 'Absent' : 'Present';

    try {
      await client.post('/attendance/manual', {
        studentId,
        sessionId: activeSession.sessionId,
        subject: activeSession.subject,
        status: newStatus
      });
      fetchSessionStudents(activeSession);
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to update attendance.');
    }
  };

  const handleExportSessionCSV = (sessionId: string) => {
    window.location.href = `/api/reports/export?type=session&sessionId=${sessionId}`;
  };

  const handleScanCapture = async (base64Image: string) => {
    setScanLoading(true);
    setScanResult(null);
    setScanError(null);

    try {
      const payload: any = {
        photo: base64Image
      };

      if (activeSession) {
        payload.sessionId = activeSession.sessionId;
        payload.department = activeSession.department;
        payload.semester = activeSession.semester;
        payload.subject = activeSession.subject;
      } else if (classInfo) {
        payload.department = classInfo.department;
        payload.semester = classInfo.semester;
        payload.subject = 'Daily Attendance';
      } else {
        payload.department = selectedDept;
        payload.semester = selectedSemester;
        payload.subject = selectedSubject;
      }

      const res = await client.post('/attendance/scan', payload);
      setScanResult(res.data);

      if (!res.data?.alreadyMarked) {
        try {
          const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.type = 'sine';
          osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
          osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.1);
          gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.3);
        } catch (e) {
          // audio context optional
        }
      }

      fetchClassStudents(selectedDate);
      if (activeSession) {
        fetchSessionStudents(activeSession);
      }
      fetchDashboard();
    } catch (err: any) {
      console.error('Biometric scan match failed:', err);
      setScanError(
        err.response?.data || {
          error: 'Student not registered.',
          reason: 'Biometric face match failed. Biometric landmarks do not match any enrolled student.'
        }
      );
    } finally {
      setScanLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);

    if (newPassword !== confirmPassword) {
      setPwdMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    try {
      await client.put('/teacher/password', {
        currentPassword,
        newPassword,
        confirmPassword
      });
      setPwdMsg({ type: 'success', text: 'Password updated successfully!' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setShowPasswordModal(false), 1500);
    } catch (err: any) {
      setPwdMsg({ type: 'error', text: err.response?.data?.error || 'Password update failed.' });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="h-40 rounded-2xl bg-navy-900/10 dark:bg-slate-800/40 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl sa-card animate-pulse" />
          ))}
        </div>
        <div className="h-96 rounded-2xl sa-card animate-pulse" />
      </div>
    );
  }

  const teacher = dashboardData?.teacher || user;
  const presentCount = classStudents.filter((s) => s.status === 'Present').length;
  const absentCount = classStudents.length - presentCount;

  const filteredClassStudents = classStudents.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.rollNo.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 border border-navy-700/60 rounded-2xl p-6 sm:p-7 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="pointer-events-none absolute -top-20 -right-12 w-72 h-72 rounded-full bg-lavender-500/20 blur-3xl" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold bg-white/10 text-lavender-200 border border-white/15 uppercase tracking-wide">
              Faculty Portal
            </span>
            <span className="text-xs text-lavender-200/90 font-mono tabular-nums">ID: {teacher.teacherId}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Welcome back, {teacher.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {teacher.department} • {teacher.designation || 'Class Teacher'}
          </p>
          {classInfo ? (
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-medium">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>
                Assigned Class: {classInfo.department} - {classInfo.semester} (Section {classInfo.section})
              </span>
            </div>
          ) : (
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 text-lavender-200 border border-white/15 text-xs font-medium">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Department Faculty • {teacher.assignedSubjects?.join(', ') || 'General Faculty'}</span>
            </div>
          )}
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <button
            id="refresh-teacher-dashboard-btn"
            onClick={() => {
              fetchDashboard();
              fetchClassStudents(selectedDate);
            }}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            id="teacher-open-scanner-btn"
            onClick={() => setShowScannerModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-lavender-500 hover:bg-lavender-400 text-white text-xs font-semibold shadow-md shadow-lavender-600/25 transition-all active:scale-95"
          >
            <Camera className="w-4 h-4" />
            <span>Biometric Scanner</span>
          </button>

          <button
            id="teacher-password-btn"
            onClick={() => setShowPasswordModal(true)}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-lavender-100 border border-white/15 transition-colors"
            title="Account Security"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="sa-card sa-card-hover rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Class Students</span>
            <p className="font-display font-bold text-2xl sm:text-3xl text-navy-900 dark:text-white mt-1 tabular-nums">
              {classStudents.length}
            </p>
            <span className="text-[11px] text-slate-400 mt-1 block">Enrolled in assigned class</span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-lavender-100 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="sa-card sa-card-hover rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Present (Selected Date)</span>
            <p className="font-display font-bold text-2xl sm:text-3xl text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {presentCount}
            </p>
            <span className="text-[11px] text-slate-400 mt-1 block tabular-nums">
              {classStudents.length > 0 ? `${((presentCount / classStudents.length) * 100).toFixed(0)}% attendance rate` : 'No records'}
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="sa-card sa-card-hover rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Absent (Selected Date)</span>
            <p className="font-display font-bold text-2xl sm:text-3xl text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
              {absentCount}
            </p>
            <span className="text-[11px] text-slate-400 mt-1 block">Unverified or absent</span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="sa-card sa-card-hover rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Session Status</span>
            <p className="font-display font-bold text-lg sm:text-xl text-navy-900 dark:text-white mt-1 truncate">
              {activeSession ? 'Lecture Active' : 'Daily Sheet Ready'}
            </p>
            <span className="text-[11px] font-mono text-lavender-600 dark:text-lavender-300 mt-1 block truncate">
              {activeSession ? activeSession.subject : selectedDate}
            </span>
          </div>
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              activeSession
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-navy-900 dark:bg-navy-700 text-lavender-200'
            }`}
          >
            <Radio className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 p-1.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
        <button
          id="teacher-tab-daily-class"
          onClick={() => setActiveTab('dailyClass')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'dailyClass'
              ? 'bg-navy-900 dark:bg-lavender-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white hover:bg-lavender-50 dark:hover:bg-slate-800'
          }`}
        >
          Daily Class Attendance Sheet
        </button>
        <button
          id="teacher-tab-session"
          onClick={() => setActiveTab('session')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'session'
              ? 'bg-navy-900 dark:bg-lavender-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white hover:bg-lavender-50 dark:hover:bg-slate-800'
          }`}
        >
          Lecture Session Mode
        </button>
        <button
          id="teacher-tab-history"
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'history'
              ? 'bg-navy-900 dark:bg-lavender-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white hover:bg-lavender-50 dark:hover:bg-slate-800'
          }`}
        >
          Reports & History
        </button>
      </div>

      {/* TAB 1: DAILY CLASS ATTENDANCE SHEET */}
      {activeTab === 'dailyClass' && (
        <div className="space-y-5">
          {sheetSaveSuccess && (
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-xl flex items-center justify-between animate-fade-in">
              <div className="flex items-center gap-2.5 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{sheetSaveSuccess}</span>
              </div>
              <button onClick={() => setSheetSaveSuccess(null)} className="p-1 hover:bg-black/5 rounded-lg">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {sheetSaveError && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 rounded-xl flex items-center justify-between animate-fade-in">
              <div className="flex items-center gap-2.5 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{sheetSaveError}</span>
              </div>
              <button onClick={() => setSheetSaveError(null)} className="p-1 hover:bg-black/5 rounded-lg">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Controls Toolbar */}
          <div className="sa-card rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-lavender-600 dark:text-lavender-400" />
                <label className="text-xs font-semibold text-navy-900 dark:text-slate-300">Date:</label>
                <input
                  id="teacher-sheet-date-picker"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs font-mono font-semibold text-navy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="mark-all-present-btn"
                  onClick={() => handleMarkAllClass('Present')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Mark All Present</span>
                </button>
                <button
                  id="mark-all-absent-btn"
                  onClick={() => handleMarkAllClass('Absent')}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>Mark All Absent</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                id="open-camera-biometric-btn"
                onClick={() => setShowScannerModal(true)}
                className="px-3.5 py-2 rounded-xl bg-lavender-50 dark:bg-lavender-500/15 hover:bg-lavender-100 dark:hover:bg-lavender-500/25 text-navy-900 dark:text-lavender-200 border border-lavender-200 dark:border-lavender-500/30 text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4 text-lavender-600 dark:text-lavender-300" />
                <span>Open Biometric Camera</span>
              </button>

              <button
                id="save-daily-sheet-btn"
                onClick={handleSaveDailySheet}
                disabled={savingDailySheet || classStudents.length === 0}
                className="px-4 py-2 rounded-xl bg-navy-900 dark:bg-lavender-600 hover:opacity-95 text-white text-xs font-semibold shadow-sm inline-flex items-center gap-1.5 transition-all disabled:opacity-50"
              >
                {savingDailySheet ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Attendance Sheet</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Student Roster Table */}
          <div className="sa-card rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">Class Student Roster</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {classStudents.length} students enrolled • Toggle Present / Absent status and save changes
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="search-class-student-input"
                  type="text"
                  placeholder="Search name or roll number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs text-navy-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                />
              </div>
            </div>

            {loadingClassStudents ? (
              <div className="py-16 text-center text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-lavender-500" />
                <p className="text-xs font-medium">Loading class attendance sheet...</p>
              </div>
            ) : filteredClassStudents.length === 0 ? (
              <div className="text-center py-14 px-6">
                <div className="w-12 h-12 rounded-2xl bg-lavender-50 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-lavender-500">
                  <Users className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-navy-900 dark:text-slate-200">No students found</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {classInfo
                    ? `No students match your filter in ${classInfo.department} (${classInfo.semester}).`
                    : 'No students are currently assigned to your faculty profile.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      <th className="px-5 py-3.5">Student</th>
                      <th className="px-5 py-3.5">Roll Number</th>
                      <th className="px-5 py-3.5">Department & Semester</th>
                      <th className="px-5 py-3.5">Overall %</th>
                      <th className="px-5 py-3.5">Check-in Time</th>
                      <th className="px-5 py-3.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredClassStudents.map((stu) => {
                      const isPresent = stu.status === 'Present';
                      const overallPct = stu.overallAttendance ?? 100;
                      const isOverallGood = overallPct >= 75;

                      return (
                        <tr key={stu.studentId} className="hover:bg-lavender-50/40 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              {stu.photoURL ? (
                                <img
                                  src={stu.photoURL}
                                  alt={stu.name}
                                  className="w-9 h-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-xl bg-navy-900 dark:bg-lavender-500/20 text-white dark:text-lavender-300 font-bold flex items-center justify-center shrink-0">
                                  {stu.name?.[0] || 'S'}
                                </div>
                              )}
                              <span className="font-semibold text-navy-900 dark:text-white text-sm">{stu.name}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-mono font-bold text-lavender-600 dark:text-lavender-300 tabular-nums">
                            {stu.rollNo}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400">
                            {stu.department} • {stu.semester}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-mono font-bold text-[11px] tabular-nums ${
                                isOverallGood
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300'
                              }`}
                            >
                              {overallPct}% ({stu.classesAttended || 0}/{stu.totalClasses || 0})
                            </span>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {stu.time || '-'}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              id={`toggle-daily-${stu.studentId}`}
                              onClick={() => handleToggleDailyStudent(stu.studentId)}
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                                isPresent
                                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100'
                              }`}
                            >
                              {isPresent ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Present</span>
                                </>
                              ) : (
                                <>
                                  <X className="w-3.5 h-3.5" />
                                  <span>Absent</span>
                                </>
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LECTURE SESSION MODE */}
      {activeTab === 'session' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-5">
            {activeSession ? (
              <div className="relative overflow-hidden bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 border border-navy-700 rounded-2xl p-6 text-white shadow-lg">
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Class Session Active
                  </span>
                  <span className="text-xs font-mono text-lavender-200 tabular-nums">{activeSession.sessionId}</span>
                </div>

                <h3 className="font-display text-xl font-bold text-white">{activeSession.subject}</h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  {activeSession.department} • {activeSession.semester} (Sec {activeSession.section})
                </p>

                <div className="mt-5 pt-4 border-t border-white/10 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400">Started At</span>
                    <p className="text-white font-mono font-semibold mt-0.5 tabular-nums">{activeSession.startTime} IST</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Present Count</span>
                    <p className="text-emerald-400 font-mono font-bold text-sm mt-0.5 tabular-nums">
                      {sessionAttendance.filter((a) => a.status === 'Present').length} / {sessionStudents.length}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-3">
                  <button
                    id="teacher-session-scan-cam-btn"
                    onClick={() => setShowScannerModal(true)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-lavender-500 hover:bg-lavender-400 text-white font-semibold text-xs shadow-md transition-all"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Open Camera & Mark Biometric Attendance</span>
                  </button>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      id="end-session-btn"
                      onClick={handleEndSession}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-all"
                    >
                      <Square className="w-3.5 h-3.5 fill-white" />
                      <span>End Class Session</span>
                    </button>
                    <button
                      id="export-session-btn"
                      onClick={() => handleExportSessionCSV(activeSession.sessionId)}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 font-semibold text-xs transition-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="sa-card rounded-2xl p-6">
                <div className="flex items-center gap-2.5 text-lavender-600 dark:text-lavender-300 mb-2">
                  <Play className="w-5 h-5" />
                  <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">Create Attendance Session</h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                  Select classroom details to start real-time biometric and manual lecture tracking.
                </p>

                {actionError && (
                  <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{actionError}</span>
                  </div>
                )}
                {actionSuccess && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{actionSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleStartSession} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5">Department</label>
                    <select
                      id="session-department-select"
                      value={selectedDept}
                      onChange={(e) => setSelectedDept(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-navy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5">Semester</label>
                      <select
                        id="session-semester-select"
                        value={selectedSemester}
                        onChange={(e) => setSelectedSemester(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-navy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                      >
                        {Array.from({ length: 8 }, (_, i) => `Semester ${i + 1}`).map((sem) => (
                          <option key={sem} value={sem}>
                            {sem}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5">Section</label>
                      <select
                        id="session-section-select"
                        value={selectedSection}
                        onChange={(e) => setSelectedSection(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-navy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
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
                    <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5">Subject</label>
                    <select
                      id="session-subject-select"
                      value={selectedSubject}
                      onChange={(e) => setSelectedSubject(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-navy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                    >
                      {teacher.assignedSubjects && teacher.assignedSubjects.length > 0
                        ? teacher.assignedSubjects.map((sub: string) => (
                            <option key={sub} value={sub}>
                              {sub}
                            </option>
                          ))
                        : subjects.map((s) => (
                            <option key={s.id} value={s.name}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                    </select>
                  </div>

                  <button
                    id="start-session-submit-btn"
                    type="submit"
                    disabled={isStartingSession}
                    className="w-full py-3 rounded-xl bg-navy-900 dark:bg-lavender-600 hover:opacity-95 text-white font-semibold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-all mt-2 disabled:opacity-60"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{isStartingSession ? 'Starting Session...' : 'Start Attendance Session'}</span>
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Active Session Roster */}
          <div className="lg:col-span-7">
            <div className="sa-card rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">Active Session Students</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {activeSession ? `${sessionStudents.length} enrolled in ${activeSession.department}` : 'No lecture session running'}
                  </p>
                </div>
              </div>

              {sessionStudents.length === 0 ? (
                <div className="text-center py-14 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  <Users className="w-8 h-8 text-lavender-500 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-navy-900 dark:text-slate-200">No session students loaded</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Start a lecture session to manage live attendance.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
                  {sessionStudents.map((stu) => {
                    const record = sessionAttendance.find((a) => a.studentId === stu.studentId);
                    const isPresent = record?.status === 'Present';

                    return (
                      <div key={stu.studentId} className="py-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {stu.photoURL ? (
                            <img
                              src={stu.photoURL}
                              alt={stu.name}
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-navy-900 dark:bg-lavender-500/20 text-white dark:text-lavender-300 font-bold flex items-center justify-center shrink-0">
                              {stu.name?.[0] || 'S'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-navy-900 dark:text-white truncate">{stu.name}</span>
                              <span className="text-[11px] font-mono font-bold text-lavender-600 dark:text-lavender-300 bg-lavender-50 dark:bg-lavender-500/15 px-2 py-0.5 rounded-md tabular-nums">
                                {stu.rollNo}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              {stu.department} • {stu.semester}
                              {record && <span className="ml-2 font-mono text-slate-400 tabular-nums">Checked in at {record.time}</span>}
                            </p>
                          </div>
                        </div>

                        <button
                          id={`toggle-att-${stu.studentId}`}
                          disabled={!activeSession}
                          onClick={() => handleManualToggleSession(stu.studentId, record?.status || 'Not Marked')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 ${
                            isPresent
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-lavender-50'
                          }`}
                        >
                          {isPresent ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Present</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Mark Present</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REPORTS & HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          <div className="sa-card rounded-2xl p-6">
            <h3 className="font-display text-base font-bold text-navy-900 dark:text-white mb-4">
              Subject Attendance Breakdown
            </h3>

            {!dashboardData?.subjectStats || dashboardData.subjectStats.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No subject statistics available yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {dashboardData.subjectStats.map((sub: any) => (
                  <div key={sub.subject} className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-900/60">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-lavender-600 dark:text-lavender-300 uppercase tracking-wider">
                        Subject
                      </span>
                      <span
                        className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                          sub.averageRate >= 75
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {sub.averageRate}% Avg
                      </span>
                    </div>
                    <h4 className="font-display text-base font-bold text-navy-900 dark:text-white mt-1.5">{sub.subject}</h4>

                    <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">Conducted</span>
                        <p className="font-semibold text-navy-900 dark:text-slate-200 tabular-nums">
                          {sub.totalSessions} Sessions
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">Present Marks</span>
                        <p className="font-semibold text-navy-900 dark:text-slate-200 tabular-nums">
                          {sub.totalPresent} Logs
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="sa-card rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">Past Class Sessions</h3>
              <button
                id="export-weekly-report-btn"
                onClick={() => (window.location.href = '/api/reports/export?type=weekly')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-lavender-50 dark:bg-lavender-500/15 hover:bg-lavender-100 text-xs font-semibold text-navy-900 dark:text-lavender-200 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Weekly Report</span>
              </button>
            </div>

            {dashboardData?.recentSessions?.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No recorded class sessions yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      <th className="px-5 py-3.5">Session ID</th>
                      <th className="px-5 py-3.5">Subject</th>
                      <th className="px-5 py-3.5">Dept & Sem</th>
                      <th className="px-5 py-3.5">Date</th>
                      <th className="px-5 py-3.5">Duration</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Export</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {dashboardData?.recentSessions?.map((sess: Session) => (
                      <tr key={sess.sessionId} className="hover:bg-lavender-50/40 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-5 py-3.5 font-mono font-medium text-navy-900 dark:text-white tabular-nums">
                          {sess.sessionId}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-navy-900 dark:text-slate-100">{sess.subject}</td>
                        <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400">
                          {sess.department} ({sess.semester})
                        </td>
                        <td className="px-5 py-3.5 font-mono text-slate-500 dark:text-slate-400 tabular-nums">{sess.date}</td>
                        <td className="px-5 py-3.5 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {sess.startTime} - {sess.endTime || 'Live'}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                              sess.status === 'active'
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {sess.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            id={`download-session-${sess.sessionId}`}
                            onClick={() => handleExportSessionCSV(sess.sessionId)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-navy-900 hover:text-white dark:hover:bg-lavender-600 text-slate-600 dark:text-slate-300 transition-colors"
                            title="Download Session CSV"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Password Change Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 bg-navy-950/65 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="sa-card rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">Change Teacher Password</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Enter your current password to set a new secure password.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pwdMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-medium ${
                  pwdMsg.type === 'error'
                    ? 'bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-300'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {pwdMsg.text}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Current Password</label>
                <input
                  id="teacher-curr-pwd"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-navy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">New Password</label>
                <input
                  id="teacher-new-pwd"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-navy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Confirm New Password</label>
                <input
                  id="teacher-conf-pwd"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-sm text-navy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  id="teacher-pwd-submit-btn"
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-navy-900 dark:bg-lavender-600 hover:opacity-95 text-white text-xs font-semibold shadow-sm transition-all"
                >
                  Save Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Biometric Face Scanner Modal */}
      {showScannerModal && (
        <div className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-navy-700 flex items-center justify-between bg-navy-900 text-white">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-lavender-500/20 text-lavender-200 border border-lavender-400/30">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base sm:text-lg font-bold text-white">Biometric Face Scanner</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      LIVE CAMERA
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {activeSession
                      ? `${activeSession.subject} • ${activeSession.department} (${activeSession.semester})`
                      : classInfo
                      ? `${classInfo.department} • ${classInfo.semester} (Sec ${classInfo.section})`
                      : `${selectedSubject} • ${selectedDept} (${selectedSemester})`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="scanner-modal-terminal-link"
                  onClick={() => {
                    setShowScannerModal(false);
                    navigate('/teacher/scanner');
                  }}
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-lavender-100 border border-white/15 text-xs font-semibold transition-colors"
                  title="Open Full Screen Terminal"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Full Screen</span>
                </button>
                <button
                  id="scanner-modal-close-btn"
                  onClick={() => {
                    setShowScannerModal(false);
                    setScanResult(null);
                    setScanError(null);
                  }}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 flex flex-col gap-3">
                <CameraCapture
                  mode="continuous"
                  scanIntervalMs={2200}
                  isLoading={scanLoading}
                  onCapture={handleScanCapture}
                />

                <div className="sa-lavender-panel rounded-xl p-3 flex items-center gap-2 text-xs text-navy-900 dark:text-lavender-200">
                  <Sparkles className="w-4 h-4 text-lavender-600 dark:text-lavender-300 shrink-0" />
                  <span>Position face inside camera frame to mark attendance automatically.</span>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Real-Time Biometric Verification
                </div>

                {scanLoading && (
                  <div className="sa-lavender-panel rounded-2xl p-6 text-center">
                    <Loader2 className="w-8 h-8 text-lavender-600 dark:text-lavender-300 mx-auto animate-spin mb-2" />
                    <p className="text-sm font-bold text-navy-900 dark:text-white">Analyzing Facial Biometrics...</p>
                    <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                      Comparing facial embeddings against registered students
                    </p>
                  </div>
                )}

                {scanResult && scanResult.student && !scanLoading && (
                  <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                          Face Verified
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {scanResult.confidence
                          ? `${scanResult.confidence <= 1 ? Math.round(scanResult.confidence * 100) : Math.round(scanResult.confidence)}% Match`
                          : 'Verified'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3.5">
                      {scanResult.student.photoURL ? (
                        <img
                          src={scanResult.student.photoURL}
                          alt={scanResult.student.name}
                          className="w-16 h-16 rounded-xl object-cover border-2 border-emerald-400/60 shadow-xs"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-navy-900 text-white flex items-center justify-center text-xl font-bold">
                          {scanResult.student.name?.[0] || 'S'}
                        </div>
                      )}
                      <div>
                        <h4 className="text-base font-bold text-navy-900 dark:text-white">{scanResult.student.name}</h4>
                        <p className="text-xs font-mono text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                          {scanResult.student.rollNo}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {scanResult.student.department} • {scanResult.student.semester}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Status</span>
                      <span
                        className={`font-semibold ${
                          scanResult.alreadyMarked
                            ? 'text-amber-600 dark:text-amber-300'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {scanResult.alreadyMarked ? 'Attendance is already marked' : 'Attendance Logged (Present)'}
                      </span>
                    </div>
                  </div>
                )}

                {scanError && !scanLoading && (
                  <div className="bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                      <AlertTriangle className="w-5 h-5 shrink-0" />
                      <span className="text-xs font-bold uppercase tracking-wider">Student Not Registered</span>
                    </div>
                    <p className="text-sm font-semibold text-navy-900 dark:text-white">
                      {scanError.error || 'Student not registered.'}
                    </p>
                    <p className="text-xs text-rose-700 dark:text-rose-300">
                      {scanError.reason ||
                        scanError.message ||
                        'The captured image does not match any registered student in the system.'}
                    </p>
                    {scanError.confidence > 0 && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        Similarity Score: {(scanError.confidence * 100).toFixed(0)}% (Required: 65%)
                      </p>
                    )}
                  </div>
                )}

                {!scanLoading && !scanResult && !scanError && (
                  <div className="border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center bg-slate-50/60 dark:bg-slate-900/50">
                    <Scan className="w-8 h-8 text-lavender-500 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-navy-900 dark:text-slate-200">Camera Scanner Ready</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Students can stand in front of the camera. The system detects faces, verifies templates, and updates attendance in real time.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950/60 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Attendance updates immediately on the class roster.
              </span>
              <button
                id="scanner-modal-done-btn"
                onClick={() => {
                  setShowScannerModal(false);
                  setScanResult(null);
                  setScanError(null);
                }}
                className="px-4 py-2 rounded-xl bg-navy-900 dark:bg-lavender-600 hover:opacity-95 text-white text-xs font-semibold shadow-sm transition-all"
              >
                Done Scanning
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
