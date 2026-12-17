import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Users,
  CheckCircle2,
  XCircle,
  Percent,
  Play,
  Square,
  Sliders,
  Clock,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
  Loader2,
  Trash2,
  Scan,
  UserPlus,
  FileBarChart2,
  ShieldAlert,
  ArrowUpRight,
  X
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Scanner & Settings state
  const [scannerActive, setScannerActive] = useState(true);
  const [threshold, setThreshold] = useState(0.75);
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('17:00');
  const [updatingSettings, setUpdatingSettings] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Confirmation Modal states (fully iframe-friendly)
  const [confirmingAction, setConfirmingAction] = useState<'clearLogs' | 'clearStudents' | 'factoryReset' | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<{ id: string; name: string } | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    fetchDashboard();
    fetchSettings();
  }, []);

  const fetchDashboard = async () => {
    try {
      setRefreshing(true);
      const response = await client.get('/admin/dashboard');
      setData(response.data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch dashboard intelligence statistics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const sRes = await client.get('/settings');
      setThreshold(sRes.data.recognitionThreshold || 0.75);
      setStartTime(sRes.data.attendanceStart || '08:00');
      setEndTime(sRes.data.attendanceEnd || '17:00');

      const scRes = await client.get('/attendance/scanner-status');
      setScannerActive(scRes.data.active);
    } catch (err) {
      console.error('Failed to load system settings', err);
    }
  };

  const toggleScanner = async () => {
    try {
      const endpoint = scannerActive ? '/attendance/stop' : '/attendance/start';
      const response = await client.post(endpoint);
      setScannerActive(!scannerActive);
      showToast('success', response.data.message);
    } catch (err) {
      showToast('error', 'Failed to toggle active scanner.');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingSettings(true);
    try {
      await client.put('/settings', {
        recognitionThreshold: threshold,
        attendanceStart: startTime,
        attendanceEnd: endTime
      });
      showToast('success', 'Biometric matching rules updated successfully.');
    } catch (err) {
      showToast('error', 'Failed to save biometric settings.');
    } finally {
      setUpdatingSettings(false);
    }
  };

  const handleClearAttendance = () => setConfirmingAction('clearLogs');
  const handleClearStudents = () => setConfirmingAction('clearStudents');
  const handleFactoryReset = () => setConfirmingAction('factoryReset');
  const handleDeleteAttendance = (attendanceId: string, studentName: string) => {
    setConfirmDeleteId({ id: attendanceId, name: studentName });
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-36 rounded-2xl bg-navy-900/10 dark:bg-slate-800/40 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl sa-card animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-2xl sa-card animate-pulse" />
          <div className="h-80 rounded-2xl sa-card animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 text-center sa-card rounded-2xl max-w-md mx-auto mt-10">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">Unable to Load Console</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{error || 'Data is currently unavailable.'}</p>
        <button
          onClick={() => { setLoading(true); fetchDashboard(); }}
          className="mt-4 px-4 py-2 rounded-xl bg-navy-900 dark:bg-lavender-600 text-white text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const { stats, recentLogs, departmentStats, attendanceTrend } = data;
  const adminFirstName = user?.name?.split(' ')[0] || 'Administrator';

  return (
    <div className="space-y-6 pb-8">
      {/* Personalized Welcome Hero & Quick Actions */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 text-white p-6 sm:p-7 shadow-lg border border-navy-700/60">
        <div className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-lavender-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-lavender-400/10 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-[11px] font-semibold tracking-wide text-lavender-200 uppercase">
              Administrative Intelligence
            </span>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-white mt-2.5">
              Welcome back, {adminFirstName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
              Monitor campus biometric attendance performance, department compliance, and live scanner gate controls from one unified workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/admin/scanner"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-lavender-500 hover:bg-lavender-400 text-white text-xs font-semibold shadow-md shadow-lavender-600/25 transition-all active:scale-95"
            >
              <Scan className="w-4 h-4" />
              <span>Open Scanner</span>
            </Link>
            <Link
              to="/admin/students"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold transition-all"
            >
              <UserPlus className="w-3.5 h-3.5 text-lavender-200" />
              <span>Enroll Student</span>
            </Link>
            <Link
              to="/admin/reports"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold transition-all"
            >
              <FileBarChart2 className="w-3.5 h-3.5 text-lavender-200" />
              <span>Reports</span>
            </Link>
            <button
              onClick={fetchDashboard}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-lavender-100 text-xs font-semibold transition-all disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Toast Feedback Banner */}
      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 animate-fade-in ${
            toast.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button onClick={() => setToast(null)} className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="sa-card sa-card-hover rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Students</span>
            <p className="font-display font-bold text-2xl sm:text-3xl text-navy-900 dark:text-white mt-1 tabular-nums">
              {stats.totalStudents}
            </p>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 block">Enrolled biometric profiles</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-lavender-100 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="sa-card sa-card-hover rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Present Today</span>
            <p className="font-display font-bold text-2xl sm:text-3xl text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {stats.presentToday}
            </p>
            <span className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-1 block">Verified check-ins</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="sa-card sa-card-hover rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Absent Today</span>
            <p className="font-display font-bold text-2xl sm:text-3xl text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
              {stats.absentToday}
            </p>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 block">Pending or unmarked</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <XCircle className="w-6 h-6" />
          </div>
        </div>

        <div className="sa-card sa-card-hover rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Average Attendance</span>
            <p className="font-display font-bold text-2xl sm:text-3xl text-navy-900 dark:text-white mt-1 tabular-nums">
              {stats.averageAttendance}%
            </p>
            <span className="text-[11px] text-lavender-600 dark:text-lavender-300 mt-1 block">Overall turnout ratio</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-navy-900 dark:bg-navy-700 text-lavender-200 flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 7-Day Attendance Trend */}
        <div className="sa-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">7-Day Attendance Trend</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Daily verified check-in trajectory across campus</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-lavender-50 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 text-[11px] font-semibold">
              Last 7 Days
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceTrend}>
                <defs>
                  <linearGradient id="presentGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6e63eb" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#6e63eb" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.18)" />
                <XAxis dataKey="date" stroke="rgba(100, 116, 139, 0.7)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="rgba(100, 116, 139, 0.7)" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b142b',
                    border: '1px solid rgba(190, 187, 250, 0.25)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px'
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="Present" stroke="#6e63eb" strokeWidth={2.5} fillOpacity={1} fill="url(#presentGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Department Attendance Coverage */}
        <div className="sa-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">Department Attendance Coverage</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Comparison of average turnout by academic department</p>
            </div>
            <Link
              to="/admin/reports"
              className="inline-flex items-center gap-1 text-xs font-semibold text-lavender-600 dark:text-lavender-300 hover:underline"
            >
              <span>Full Audit</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentStats}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.18)" />
                <XAxis dataKey="department" stroke="rgba(100, 116, 139, 0.7)" fontSize={10} tickLine={false} axisLine={false} />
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
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="averageAttendance" name="Avg Attendance %" fill="#132042" radius={[6, 6, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Biometric Controls & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Biometric Rules & Controls Panel */}
        <div className="lg:col-span-5 sa-card rounded-2xl p-6 space-y-5">
          <div>
            <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">Biometric Rules & Controls</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Configure scanner availability, match confidence, and operating hours.</p>
          </div>

          {/* Scanner Gate Toggle */}
          <div className="sa-lavender-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-navy-900 dark:text-white block">Attendance Scan Gate</span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {scannerActive ? 'Gate is open for biometric check-ins.' : 'Check-in gate is currently paused.'}
              </p>
            </div>
            <button
              onClick={toggleScanner}
              id="toggle-scanner-btn"
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all active:scale-95 ${
                scannerActive
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                  : 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm'
              }`}
            >
              {scannerActive ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-white" />
                  <span>Scanner Active</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Scanner Suspended</span>
                </>
              )}
            </button>
          </div>

          {/* Settings Form */}
          <form onSubmit={saveSettings} className="space-y-4">
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-semibold text-navy-900 dark:text-slate-200 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-lavender-600 dark:text-lavender-400" />
                  <span>Recognition Threshold</span>
                </label>
                <span className="text-xs font-mono font-bold text-lavender-600 dark:text-lavender-300 tabular-nums">
                  {Math.round(threshold * 100)}% Match
                </span>
              </div>
              <input
                id="threshold-slider"
                type="range"
                min="0.50"
                max="0.95"
                step="0.05"
                value={threshold}
                onChange={(e) => setThreshold(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-lavender-600"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Higher thresholds require stricter facial symmetry matches. 75% is recommended.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-lavender-600 dark:text-lavender-400" />
                  <span>Opens At</span>
                </label>
                <input
                  id="start-time-input"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-lavender-600 dark:text-lavender-400" />
                  <span>Closes At</span>
                </label>
                <input
                  id="end-time-input"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="submit"
                disabled={updatingSettings}
                id="save-settings-btn"
                className="flex-1 bg-navy-900 hover:bg-navy-800 dark:bg-lavender-600 dark:hover:bg-lavender-500 text-white font-semibold text-xs py-2.5 px-4 rounded-xl active:scale-95 transition-all disabled:opacity-60"
              >
                {updatingSettings ? 'Saving Rules...' : 'Save Rules'}
              </button>

              <button
                type="button"
                onClick={handleClearAttendance}
                id="clear-logs-btn"
                className="px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-xs font-semibold active:scale-95 transition-all inline-flex items-center gap-1.5"
                title="Clear all logs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Logs</span>
              </button>
            </div>
          </form>
        </div>

        {/* Recent Attendance Activity */}
        <div className="lg:col-span-7 sa-card rounded-2xl p-6 flex flex-col h-[400px]">
          <div className="flex items-center justify-between mb-4 shrink-0">
            <div>
              <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">Recent Biometric Check-ins</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Latest verified campus attendance activity</p>
            </div>
            <Link
              to="/admin/reports"
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold hover:bg-lavender-100 hover:text-lavender-700 dark:hover:bg-lavender-500/20 dark:hover:text-lavender-300 transition-colors"
            >
              View All
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {recentLogs.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 dark:text-slate-500">
                <div className="w-12 h-12 rounded-2xl bg-lavender-50 dark:bg-slate-800 flex items-center justify-center mb-3">
                  <Clock className="w-6 h-6 text-lavender-500" />
                </div>
                <p className="text-xs font-semibold text-navy-900 dark:text-slate-300">No Check-in Events Today</p>
                <p className="text-[11px] text-slate-400 mt-1">Verified biometric scans will appear here as students check in.</p>
              </div>
            ) : (
              recentLogs.map((log: any) => (
                <div
                  key={log.attendanceId}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 hover:bg-lavender-50/50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-navy-900 dark:bg-lavender-500/20 text-white dark:text-lavender-300 flex items-center justify-center text-xs font-bold shrink-0">
                      {log.studentName?.[0] || 'S'}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-navy-900 dark:text-white truncate">{log.studentName}</h4>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {log.rollNo} • {log.department}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-xs font-mono font-semibold text-navy-900 dark:text-slate-200 tabular-nums">{log.time}</p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {log.confidence}% match
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteAttendance(log.attendanceId, log.studentName)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      title="Remove check-in record"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* System Data Management & Purge Center */}
      <div className="sa-card rounded-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-navy-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              <span>System Data Management & Purge Center</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Irreversibly clear attendance history, student biometric profiles, or reset the platform state.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex flex-col justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-navy-900 dark:text-white">Attendance Logs</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Wipes out all historical daily attendance registers, biometric scan events, and mismatch records.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearAttendance}
              className="w-full py-2.5 px-3 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 font-semibold text-xs rounded-xl active:scale-95 transition-all flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Attendance Logs</span>
            </button>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex flex-col justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-navy-900 dark:text-white">Student Directory</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Permanently deletes all student accounts, active biometric face keys, and clears linked logs.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearStudents}
              className="w-full py-2.5 px-3 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 font-semibold text-xs rounded-xl active:scale-95 transition-all flex items-center justify-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Purge Student Directory</span>
            </button>
          </div>

          <div className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-950/15 flex flex-col justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-rose-700 dark:text-rose-300">Full Factory Reset</h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Completely wipes both rosters and registers, restoring the platform to an empty state.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFactoryReset}
              className="w-full py-2.5 px-3 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-xl active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow-sm"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Wipe All System Data</span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for System Actions */}
      {confirmingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-sm animate-fade-in">
          <div className="sa-card rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">
                  {confirmingAction === 'clearLogs' && 'Reset Attendance Logs?'}
                  {confirmingAction === 'clearStudents' && 'Purge Student Directory?'}
                  {confirmingAction === 'factoryReset' && 'Wipe All System Data?'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {confirmingAction === 'clearLogs' &&
                    'This action will permanently erase all historical daily check-in registers, biometric session events, and scanning statistics. This is irreversible.'}
                  {confirmingAction === 'clearStudents' &&
                    'This will permanently delete all student login accounts, registered face templates, and physical profiles. It will also clear any linked attendance history.'}
                  {confirmingAction === 'factoryReset' &&
                    'WARNING: You are about to initiate a full system data wipe. This deletes all registered students, all logs, and resets registers back to empty defaults.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmingAction(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmingAction;
                  setConfirmingAction(null);
                  if (action === 'clearLogs') {
                    try {
                      await client.delete('/attendance/clear');
                      fetchDashboard();
                      showToast('success', 'All attendance logs have been permanently deleted.');
                    } catch (err) {
                      console.error(err);
                      showToast('error', 'Failed to clear attendance logs.');
                    }
                  } else if (action === 'clearStudents') {
                    try {
                      await client.delete('/students');
                      fetchDashboard();
                      showToast('success', 'All student profiles and keys have been permanently deleted.');
                    } catch (err) {
                      console.error(err);
                      showToast('error', 'Failed to purge student directory.');
                    }
                  } else if (action === 'factoryReset') {
                    try {
                      await client.delete('/students');
                      await client.delete('/attendance/clear');
                      fetchDashboard();
                      showToast('success', 'Full system factory reset completed successfully.');
                    } catch (err) {
                      console.error(err);
                      showToast('error', 'Failed to complete factory reset.');
                    }
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-xl transition-colors shadow-sm"
              >
                Confirm Purge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Attendance Record Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-sm animate-fade-in">
          <div className="sa-card rounded-2xl p-6 max-w-sm w-full space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-sm text-navy-900 dark:text-white">Delete Attendance Record?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Are you sure you want to remove the check-in record for{' '}
                  <span className="font-semibold text-navy-900 dark:text-white">{confirmDeleteId.name}</span>?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmDeleteId;
                  setConfirmDeleteId(null);
                  try {
                    await client.delete(`/attendance/${target.id}`);
                    fetchDashboard();
                    showToast('success', `Attendance record for ${target.name} removed successfully.`);
                  } catch (err) {
                    console.error(err);
                    showToast('error', 'Failed to remove attendance record.');
                  }
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs rounded-xl transition-colors shadow-sm"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
