import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getISTMonthString } from '../utils/dateUtils';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import {
  Calendar as CalendarIcon,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Award,
  Download,
  Lock,
  CheckCircle2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Mail,
  GraduationCap,
  Scan,
  X
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Month selector for Calendar
  const [selectedMonth, setSelectedMonth] = useState(getISTMonthString()); // "YYYY-MM"

  // Password Modal
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const fetchDashboard = async (month?: string) => {
    try {
      setRefreshing(true);
      const targetMonth = month || selectedMonth;
      const response = await client.get(`/student/dashboard?month=${targetMonth}`);
      setData(response.data);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError('Failed to fetch dashboard data. Please try again later.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboard(selectedMonth);
  }, [selectedMonth]);

  const handleMonthChange = (direction: 'prev' | 'next') => {
    const [yearStr, monthStr] = selectedMonth.split('-');
    let year = parseInt(yearStr, 10);
    let month = parseInt(monthStr, 10);

    if (direction === 'prev') {
      month -= 1;
      if (month < 1) {
        month = 12;
        year -= 1;
      }
    } else {
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }

    const newMonth = `${year}-${String(month).padStart(2, '0')}`;
    setSelectedMonth(newMonth);
  };

  const handleDownloadCSV = () => {
    window.location.href = '/api/student/export-attendance';
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);

    if (newPassword !== confirmPassword) {
      setPwdMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    try {
      await client.put('/student/password', {
        currentPassword,
        newPassword,
        confirmPassword
      });
      setPwdMsg({ type: 'success', text: 'Password changed successfully!' });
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
        <div className="h-36 rounded-2xl bg-navy-900/10 dark:bg-slate-800/40 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-4 h-80 rounded-2xl sa-card animate-pulse" />
          <div className="md:col-span-8 h-80 rounded-2xl sa-card animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 text-center sa-card rounded-2xl max-w-md mx-auto mt-10">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-rose-500 flex items-center justify-center mx-auto mb-3">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">Dashboard Unavailable</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{error || 'Data is currently unavailable.'}</p>
        <button
          onClick={() => fetchDashboard()}
          className="mt-4 px-4 py-2 rounded-xl bg-navy-900 dark:bg-lavender-600 text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const { student, stats, history, trend, subjectWiseStats, calendar } = data;
  const pct = stats.attendancePercentage;
  const isGood = pct >= 75;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const [currentYearStr, currentMonthStr] = selectedMonth.split('-');
  const currentMonthName = monthNames[parseInt(currentMonthStr, 10) - 1];
  const displayFirstName = student?.name?.split(' ')[0] || user?.name?.split(' ')[0] || 'Student';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Personalized Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 border border-navy-700/60 rounded-2xl p-6 sm:p-7 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="pointer-events-none absolute -top-20 -right-12 w-64 h-64 rounded-full bg-lavender-500/20 blur-3xl" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold bg-white/10 text-lavender-200 border border-white/15 uppercase tracking-wide">
              Student Portal
            </span>
            <span className="text-xs text-lavender-200/90 font-mono tabular-nums">Roll: {student.rollNo}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Welcome back, {displayFirstName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {student.name} • {student.department} • {student.semester || 'Semester 4'} (Section {student.section || 'A'})
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <Link
            to="/student/live-attendance"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-lavender-500 hover:bg-lavender-400 text-white text-xs font-semibold shadow-md shadow-lavender-600/25 transition-all active:scale-95"
          >
            <Scan className="w-4 h-4" />
            <span>Live Check-in</span>
          </Link>

          <button
            id="student-refresh-btn"
            onClick={() => fetchDashboard()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            id="student-download-csv-btn"
            onClick={handleDownloadCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-lavender-100 border border-white/15 text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>

          <button
            id="student-password-btn"
            onClick={() => setShowPasswordModal(true)}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-lavender-100 border border-white/15 transition-colors"
            title="Change Password"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Profile Card & Monthly Attendance Gauge */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Profile & Assigned Class Teacher */}
        <div className="md:col-span-4 sa-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col items-center text-center">
            <div className="relative w-24 h-24 rounded-2xl bg-gradient-to-tr from-navy-800 to-lavender-500 overflow-hidden border-2 border-lavender-200 dark:border-slate-700 shadow-md mb-3">
              {student.photoURL ? (
                <img
                  src={student.photoURL}
                  alt={student.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white text-3xl font-display font-bold">
                  {student.name?.[0] || 'S'}
                </div>
              )}
              <div
                className={`absolute bottom-1.5 right-1.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 ${
                  stats.todayStatus === 'Present' ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
            </div>

            <h3 className="font-display font-bold text-lg text-navy-900 dark:text-white leading-tight">{student.name}</h3>
            <p className="text-xs font-mono text-lavender-600 dark:text-lavender-300 font-bold uppercase mt-1 tracking-wider tabular-nums">
              {student.rollNo}
            </p>
            <span className="text-xs text-slate-600 dark:text-slate-300 bg-lavender-50 dark:bg-lavender-500/15 px-3 py-1 rounded-full font-medium mt-2">
              {student.department}
            </span>
          </div>

          <div className="w-full border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
            <div className="sa-lavender-panel p-3.5 rounded-xl">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                Assigned Class Teacher
              </span>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-navy-900 dark:bg-lavender-600 text-white shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-navy-900 dark:text-white truncate">
                    {student.assignedClassTeacher}
                  </p>
                  {student.assignedTeacherEmail && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1 mt-0.5">
                      <Mail className="w-3 h-3 text-lavender-500 shrink-0" />
                      <span className="truncate">{student.assignedTeacherEmail}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-1">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Standing</span>
                <p className={`font-bold mt-0.5 ${isGood ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {isGood ? 'ELIGIBLE (≥75%)' : 'SHORTAGE (<75%)'}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Today Check-in</span>
                <p className="font-semibold text-navy-900 dark:text-slate-200 mt-0.5 tabular-nums">
                  {stats.todayStatus === 'Present' ? `Present (${stats.todayTime || 'IST'})` : 'Not Marked'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Circular Progress & Key Monthly Metrics */}
        <div className="md:col-span-8 sa-card rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
          <div className="sm:col-span-5 flex flex-col items-center justify-center p-2">
            <div className="w-36 h-36 relative">
              <CircularProgressbar
                value={pct}
                text={`${pct}%`}
                styles={buildStyles({
                  pathColor: isGood ? '#10b981' : '#f43f5e',
                  textColor: isGood ? '#10b981' : '#f43f5e',
                  trailColor: 'rgba(110, 99, 235, 0.14)',
                  strokeLinecap: 'round',
                  textSize: '20px'
                })}
              />
            </div>
            <div className="mt-3 text-center space-y-1">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
                  isGood
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50'
                    : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50'
                }`}
              >
                {isGood ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                <span>{isGood ? 'Attendance ≥ 75%' : 'Critical < 75%'}</span>
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {currentMonthName} {currentYearStr}
              </p>
            </div>
          </div>

          <div className="sm:col-span-7 space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Monthly Summary ({currentMonthName})
                </span>
                <span className="text-[11px] font-mono text-lavender-600 dark:text-lavender-300 bg-lavender-50 dark:bg-lavender-500/15 px-2.5 py-0.5 rounded-lg font-semibold">
                  Monthly Basis
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mt-3">
                <div className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Present Days</span>
                  <p className="font-display font-bold text-xl text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                    {stats.presentDays || stats.classesAttended || 0}
                  </p>
                  <span className="text-[10px] text-slate-400 font-mono">days present</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Absent Days</span>
                  <p className="font-display font-bold text-xl text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
                    {stats.absentDays || stats.classesAbsent || 0}
                  </p>
                  <span className="text-[10px] text-slate-400 font-mono">days absent</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Working Days</span>
                  <p className="font-display font-bold text-xl text-navy-900 dark:text-white mt-0.5 tabular-nums">
                    {stats.totalWorkingDays || 24}
                  </p>
                  <span className="text-[10px] text-slate-400 font-mono">working days</span>
                </div>
              </div>

              <div className="mt-3 px-3.5 py-2 rounded-xl sa-lavender-panel flex items-center justify-between text-[11px]">
                <span className="text-navy-900 dark:text-lavender-200 font-medium">
                  Formula: ({stats.presentDays || 0} Present ÷ {stats.totalWorkingDays || 24} Working Days) × 100
                </span>
                <span className="font-bold text-lavender-600 dark:text-lavender-300 font-mono tabular-nums">
                  = {pct}%
                </span>
              </div>
            </div>

            {isGood ? (
              <div className="flex gap-2.5 p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs">
                <Award className="w-5 h-5 shrink-0" />
                <div>
                  <p className="font-semibold">Compliant Standing</p>
                  <p className="text-[11px] opacity-90 mt-0.5">
                    Your {currentMonthName} attendance meets institutional examination regulations (≥ 75%).
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex gap-2.5 p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/40 text-rose-700 dark:text-rose-300 rounded-xl text-xs">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div>
                  <p className="font-semibold">Attendance Shortage Warning</p>
                  <p className="text-[11px] opacity-90 mt-0.5">
                    Your {currentMonthName} attendance is below 75% ({stats.presentDays || 0}/{stats.totalWorkingDays || 24} days). Attend upcoming classes to stay eligible.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Monthly Attendance Calendar */}
      <div className="sa-card rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-lavender-600 dark:text-lavender-400" />
              <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">
                Monthly Attendance Calendar
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Day-by-day attendance status for {currentMonthName} {currentYearStr}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleMonthChange('prev')}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-lavender-100 dark:hover:bg-slate-700 text-navy-900 dark:text-slate-200 transition-colors"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-navy-900 dark:text-white min-w-[130px] text-center font-mono">
              {currentMonthName} {currentYearStr}
            </span>
            <button
              onClick={() => handleMonthChange('next')}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-lavender-100 dark:hover:bg-slate-700 text-navy-900 dark:text-slate-200 transition-colors"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 mb-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-slate-600 dark:text-slate-400">Present</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="text-slate-600 dark:text-slate-400">Absent</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="text-slate-600 dark:text-slate-400">Not Marked / Weekend</span>
          </div>
        </div>

        {/* Days of week */}
        <div className="grid grid-cols-7 gap-2 mb-2 text-center text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          <span>Sun</span>
          <span>Mon</span>
          <span>Tue</span>
          <span>Wed</span>
          <span>Thu</span>
          <span>Fri</span>
          <span>Sat</span>
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {calendar?.days?.[0] &&
            Array.from({ length: calendar.days[0].dayOfWeek }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="h-14 sm:h-16 rounded-xl bg-slate-50/40 dark:bg-slate-900/30 border border-transparent"
              />
            ))}

          {calendar?.days?.map((dayObj: any) => {
            const isPresent = dayObj.status === 'Present';
            const isAbsent = dayObj.status === 'Absent';
            const isWeekend = dayObj.isWeekend;

            let cellStyle =
              'bg-slate-50 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300';
            if (isPresent) {
              cellStyle =
                'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300';
            } else if (isAbsent) {
              cellStyle =
                'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300';
            } else if (isWeekend) {
              cellStyle =
                'bg-slate-100/50 dark:bg-slate-900/20 border-slate-200/40 dark:border-slate-800/40 text-slate-400';
            }

            return (
              <div
                key={dayObj.date}
                className={`h-14 sm:h-16 p-1.5 sm:p-2 rounded-xl border flex flex-col justify-between transition-colors ${cellStyle}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold font-mono tabular-nums">{dayObj.day}</span>
                  {isPresent && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                  {isAbsent && <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />}
                </div>

                <div className="text-[10px] truncate">
                  {isPresent && (
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {dayObj.time ? dayObj.time : 'Present'}
                    </span>
                  )}
                  {isAbsent && <span className="font-semibold text-rose-600 dark:text-rose-400">Absent</span>}
                  {!isPresent && !isAbsent && (
                    <span className="text-slate-400">{isWeekend ? 'Off' : '-'}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Calendar Summary Footer */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-300">
            <span>
              Month: <strong className="text-navy-900 dark:text-white">{currentMonthName} {currentYearStr}</strong>
            </span>
            <span>
              Present: <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">{stats.presentDays || 0} days</strong>
            </span>
            <span>
              Absent: <strong className="text-rose-600 dark:text-rose-400 tabular-nums">{stats.absentDays || 0} days</strong>
            </span>
            <span>
              Working Days: <strong className="text-navy-900 dark:text-white tabular-nums">{stats.totalWorkingDays || 24} days</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400">Rate:</span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-bold font-mono text-xs tabular-nums ${
                isGood
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70'
                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-200/70'
              }`}
            >
              {pct}% ({stats.presentDays || 0}/{stats.totalWorkingDays || 24})
            </span>
          </div>
        </div>
      </div>

      {/* Subject-wise Attendance Breakdown */}
      <div className="sa-card rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">Subject-wise Attendance</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Individual lecture attendance rates and eligibility thresholds
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-lavender-50 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 text-xs font-mono font-semibold">
            75% Target
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {subjectWiseStats?.map((subj: any) => (
            <div key={subj.subject} className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-900/60">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-navy-900 dark:text-white truncate">{subj.subject}</span>
                <span
                  className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full tabular-nums shrink-0 ${
                    subj.isEligible
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {subj.percentage}%
                </span>
              </div>

              <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${subj.isEligible ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.min(100, subj.percentage)}%` }}
                />
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Present: <b className="text-navy-900 dark:text-slate-200 tabular-nums">{subj.present}</b>
                </span>
                <span>
                  Total: <b className="text-navy-900 dark:text-slate-200 tabular-nums">{subj.conducted}</b>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Trend Chart & History Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 sa-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">Monthly Attendance Trend</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Historical attendance % over the past 6 months</p>
            </div>
            <span className="text-xs font-mono bg-lavender-50 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 px-2.5 py-1 rounded-lg font-semibold">
              Semester Timeline
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="rateColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6e63eb" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#6e63eb" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.18)" />
                <XAxis dataKey="name" stroke="rgba(100, 116, 139, 0.7)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke="rgba(100, 116, 139, 0.7)" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b142b',
                    border: '1px solid rgba(190, 187, 250, 0.25)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px'
                  }}
                />
                <Area type="monotone" dataKey="rate" stroke="#6e63eb" strokeWidth={2.5} fillOpacity={1} fill="url(#rateColor)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Attendance Log History */}
        <div className="lg:col-span-5 sa-card rounded-2xl p-6 flex flex-col h-[360px]">
          <div className="flex items-center justify-between mb-4 shrink-0">
            <div>
              <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">Attendance Log History</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Timestamped biometric check-ins</p>
            </div>
            <span className="text-xs font-mono text-lavender-600 dark:text-lavender-300 bg-lavender-50 dark:bg-lavender-500/15 px-2.5 py-0.5 rounded-lg font-semibold tabular-nums">
              {history.length} Logs
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {history.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <Clock className="w-8 h-8 mb-2 opacity-50 text-lavender-500" />
                <p className="text-xs font-medium text-navy-900 dark:text-slate-300">No check-in records found</p>
                <p className="text-[11px] text-slate-400 mt-1">Completed attendance records will appear here.</p>
              </div>
            ) : (
              history.map((record: any, index: number) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        record.status === 'Present'
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {record.status === 'Present' ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-navy-900 dark:text-white truncate">
                        {record.subject || 'Daily Class Attendance'}
                      </h4>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {record.date} {record.teacherName ? `• ${record.teacherName}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono font-semibold text-navy-900 dark:text-slate-200 tabular-nums">
                      {record.time || '-'}
                    </p>
                    {record.confidence > 0 && (
                      <p className="text-[10px] font-mono text-lavender-600 dark:text-lavender-300 mt-0.5 tabular-nums">
                        {record.confidence}% match
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Password Change Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 bg-navy-950/65 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="sa-card rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">Change Student Password</h3>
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
                  id="student-curr-pwd"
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
                  id="student-new-pwd"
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
                  id="student-conf-pwd"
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
                  id="student-pwd-submit-btn"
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
    </div>
  );
};
