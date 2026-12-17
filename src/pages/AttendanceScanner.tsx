import React, { useState, useEffect } from 'react';
import client from '../api/client';
import { CameraCapture } from '../components/CameraCapture';
import { useAuth } from '../context/AuthContext';
import {
  Scan,
  CheckCircle2,
  XCircle,
  Play,
  Square,
  Clock,
  Sparkles,
  AlertTriangle,
  Loader2,
  ShieldCheck,
  BookOpen,
  X
} from 'lucide-react';

export const AttendanceScanner: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const isTeacher = user?.role === 'Teacher';

  const [scannerActive, setScannerActive] = useState(true);
  const [scanResult, setScanResult] = useState<any>(null);
  const [scanError, setScanError] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [todayLogs, setTodayLogs] = useState<any[]>([]);
  const [gatewayNotice, setGatewayNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  // Teacher sessions & subjects
  const [teacherSessions, setTeacherSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>(user?.assignedSubjects?.[0] || '');
  const [selectedDept, setSelectedDept] = useState<string>(user?.department || '');

  useEffect(() => {
    fetchScannerStatus();
    fetchTodayLogs();
    if (isTeacher) {
      fetchTeacherSessions();
    }
  }, [isTeacher]);

  const fetchTeacherSessions = async () => {
    try {
      const res = await client.get('/teacher/dashboard');
      if (res.data?.stats?.activeSession) {
        setSelectedSessionId(res.data.stats.activeSession.sessionId);
        setSelectedSubject(res.data.stats.activeSession.subject);
        setSelectedDept(res.data.stats.activeSession.department);
      }
      if (res.data?.recentSessions) {
        setTeacherSessions(res.data.recentSessions);
      }
    } catch (err) {
      console.error('Error fetching teacher session context:', err);
    }
  };

  const fetchScannerStatus = async () => {
    try {
      const response = await client.get('/attendance/scanner-status');
      setScannerActive(response.data.active);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchTodayLogs = async () => {
    try {
      const response = await client.get('/attendance/today');
      setTodayLogs(response.data);
    } catch (err) {
      console.error(err);
    }
  };

  const toggleScanner = async () => {
    try {
      const endpoint = scannerActive ? '/attendance/stop' : '/attendance/start';
      const response = await client.post(endpoint);
      setScannerActive(!scannerActive);
      setGatewayNotice({ type: 'info', text: response.data.message });
      setTimeout(() => setGatewayNotice(null), 3500);
    } catch (err) {
      setGatewayNotice({ type: 'error', text: 'Failed to toggle active scanner gate.' });
      setTimeout(() => setGatewayNotice(null), 3500);
    }
  };

  const handleCapture = async (base64Image: string) => {
    setIsLoading(true);
    setScanResult(null);
    setScanError(null);

    try {
      const payload: any = { photo: base64Image };
      if (selectedSessionId) {
        payload.sessionId = selectedSessionId;
      }
      if (selectedSubject) {
        payload.subject = selectedSubject;
      }
      if (selectedDept) {
        payload.department = selectedDept;
      }

      const response = await client.post('/attendance/scan', payload);
      setScanResult(response.data);
      fetchTodayLogs();
    } catch (err: any) {
      console.error(err);
      setScanError(
        err.response?.data || {
          error: 'Student not registered.',
          reason: 'Biometric face match failed. Facial landmarks do not match any enrolled student.'
        }
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <div className="sa-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-navy-900 dark:bg-lavender-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Scan className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-navy-900 dark:text-white tracking-tight">
                {isAdmin ? 'Attendance Scanner Terminal' : isTeacher ? 'Classroom Biometric Scanner' : 'Live Attendance Scanner'}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  scannerActive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/60'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-900/60'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${scannerActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                {scannerActive ? 'Gate Open' : 'Gate Paused'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              {isAdmin
                ? 'Position the terminal camera at the check-in desk. Facial captures are matched and logged in real time.'
                : isTeacher
                ? 'Capture student faces using the classroom camera to automatically verify and mark attendance.'
                : 'Center your face clearly inside the camera frame to verify identity and record today’s attendance.'}
            </p>
          </div>
        </div>

        {(isAdmin || isTeacher) && (
          <button
            onClick={toggleScanner}
            id="toggle-gate-btn"
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold self-start md:self-auto transition-all active:scale-95 shadow-sm ${
              scannerActive
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-rose-600 hover:bg-rose-500 text-white'
            }`}
          >
            {scannerActive ? (
              <>
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>Check-in Gate Active</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Check-in Gate Paused</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Teacher Session Context Bar */}
      {isTeacher && (
        <div className="sa-lavender-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-lavender-600 dark:text-lavender-300 shrink-0" />
            <span className="font-semibold text-navy-900 dark:text-white">Active Classroom Context:</span>
            {selectedSessionId ? (
              <span className="px-2.5 py-0.5 rounded-lg bg-navy-900 dark:bg-lavender-600 text-white font-mono text-[11px] font-semibold">
                Session {selectedSessionId}
              </span>
            ) : (
              <span className="text-slate-600 dark:text-slate-300">General Faculty Mode</span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {teacherSessions.length > 0 && !selectedSessionId && (
              <select
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-lavender-200 dark:border-slate-700 text-xs text-navy-900 dark:text-slate-200 font-medium focus:outline-none"
              >
                <option value="">Default Roster</option>
                {teacherSessions.map((s: any) => (
                  <option key={s.sessionId} value={s.sessionId}>
                    {s.subject} ({s.date})
                  </option>
                ))}
              </select>
            )}
            {user?.assignedSubjects && user.assignedSubjects.length > 0 && (
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-lavender-200 dark:border-slate-700 text-xs text-navy-900 dark:text-slate-200 font-medium focus:outline-none"
              >
                {user.assignedSubjects.map((sub: string) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {gatewayNotice && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 animate-fade-in ${
            gatewayNotice.type === 'info'
              ? 'bg-lavender-50 dark:bg-lavender-500/15 border-lavender-200 dark:border-lavender-500/30 text-navy-900 dark:text-lavender-200'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{gatewayNotice.text}</span>
          <button onClick={() => setGatewayNotice(null)} className="p-1 rounded-lg hover:bg-black/5">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Scanning Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Camera Terminal */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="sa-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-navy-900 dark:text-white flex items-center gap-2">
                <Scan className="w-4 h-4 text-lavender-600 dark:text-lavender-400" />
                <span>Live Scan Stream</span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
                  scannerActive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                }`}
              >
                {scannerActive ? 'GATE OPEN' : 'GATE SUSPENDED'}
              </span>
            </div>

            {scannerActive ? (
              <CameraCapture onCapture={handleCapture} buttonText="Scan Face Match" isLoading={isLoading} />
            ) : (
              <div className="w-full aspect-video rounded-xl bg-slate-100 dark:bg-slate-900/80 flex flex-col items-center justify-center p-6 text-center border border-dashed border-slate-300 dark:border-slate-700">
                <AlertTriangle className="w-9 h-9 mb-2.5 text-rose-500" />
                <p className="text-xs font-semibold text-navy-900 dark:text-slate-200">
                  Biometric scanner is currently paused
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                  Activate the check-in gate from the header controls to resume facial verification.
                </p>
              </div>
            )}
          </div>

          <div className="sa-lavender-panel rounded-2xl p-4 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed space-y-1">
            <div className="font-bold text-navy-900 dark:text-lavender-200 flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
              <ShieldCheck className="w-3.5 h-3.5 text-lavender-600 dark:text-lavender-400" />
              <span>Quick Scan Guide</span>
            </div>
            <p>1. Ensure adequate front lighting and keep the student’s face centered inside the frame.</p>
            <p>2. Capture a webcam snapshot or upload an image file for instant facial vector verification.</p>
          </div>
        </div>

        {/* Center: Verification Feedback Panel */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {isLoading && (
            <div className="sa-card rounded-2xl p-8 flex flex-col items-center justify-center text-center min-h-[360px] gap-3">
              <div className="w-14 h-14 rounded-2xl bg-lavender-50 dark:bg-lavender-500/15 flex items-center justify-center pulse-scanning">
                <Loader2 className="w-7 h-7 text-lavender-600 dark:text-lavender-300 animate-spin" />
              </div>
              <p className="font-display text-sm font-bold text-navy-900 dark:text-white mt-2">
                Computing Facial Landmarks...
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[220px]">
                Matching biometric embeddings against enrolled student profiles.
              </p>
            </div>
          )}

          {scanResult && !isLoading && (
            <div className="sa-card rounded-2xl p-6 text-center flex flex-col items-center justify-center min-h-[360px] animate-fade-in">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${
                  scanResult.alreadyMarked
                    ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <span
                className={`text-[10px] font-mono font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
                  scanResult.alreadyMarked
                    ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50'
                    : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50'
                }`}
              >
                {scanResult.alreadyMarked ? 'Attendance is already marked' : 'Attendance Marked (Present)'}
              </span>

              <div className="relative w-20 h-20 rounded-2xl overflow-hidden mt-4 border-2 border-lavender-200 dark:border-slate-700 shadow-sm">
                {scanResult.student?.photoURL ? (
                  <img src={scanResult.student.photoURL} alt={scanResult.student.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-navy-900 text-white text-xl font-bold font-display">
                    {scanResult.student?.name?.[0] || 'S'}
                  </div>
                )}
              </div>

              <h4 className="font-display font-bold text-base text-navy-900 dark:text-white mt-3">
                {scanResult.student?.name}
              </h4>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 uppercase">
                {scanResult.student?.rollNo} • {scanResult.student?.department}
              </p>

              <p
                className={`text-xs font-semibold mt-3 px-3.5 py-1.5 rounded-xl ${
                  scanResult.alreadyMarked
                    ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {scanResult.alreadyMarked ? 'Attendance is already marked.' : 'Attendance successfully recorded.'}
              </p>

              <div className="flex items-center justify-center gap-3 border-t border-slate-100 dark:border-slate-800 w-full mt-4 pt-3 text-xs">
                <span className="font-mono flex items-center gap-1.5 text-navy-900 dark:text-slate-200 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-lavender-600 dark:text-lavender-400" />
                  {scanResult.time}
                </span>
                <span className="h-3 w-px bg-slate-200 dark:bg-slate-700" />
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                  {Math.round(scanResult.confidence * 100)}% Match
                </span>
              </div>
            </div>
          )}

          {scanError && !isLoading && (
            <div className="sa-card rounded-2xl p-6 text-center flex flex-col items-center justify-center min-h-[360px] animate-fade-in">
              <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mb-3">
                <XCircle className="w-7 h-7" />
              </div>
              <span className="text-[10px] font-mono text-rose-600 dark:text-rose-300 font-bold bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 px-3 py-1 rounded-full uppercase tracking-wider">
                Access Blocked
              </span>

              <h4 className="font-display font-bold text-sm text-navy-900 dark:text-white mt-3">
                {scanError.error || 'Student is not registered'}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-[230px] leading-relaxed">
                {scanError.reason || 'The captured biometric profile does not match any registered student.'}
              </p>

              <div className="mt-4 p-2.5 w-full bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 rounded-xl flex items-center justify-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>Warning: Student is not registered</span>
              </div>

              {scanError.confidence > 0 && (
                <div className="border-t border-slate-100 dark:border-slate-800 w-full mt-4 pt-3 flex flex-col items-center">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider">Best Match Score</span>
                  <span className="font-mono text-xs text-rose-600 dark:text-rose-400 font-bold mt-0.5 tabular-nums">
                    {Math.round(scanError.confidence * 100)}% Confidence
                  </span>
                </div>
              )}
            </div>
          )}

          {!isLoading && !scanResult && !scanError && (
            <div className="sa-card rounded-2xl p-8 flex flex-col items-center justify-center text-center min-h-[360px]">
              <div className="w-14 h-14 rounded-2xl bg-lavender-50 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 flex items-center justify-center mb-3">
                <Sparkles className="w-7 h-7" />
              </div>
              <h4 className="font-display text-sm font-bold text-navy-900 dark:text-white">Biometric Terminal Ready</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[220px] leading-relaxed mt-1.5">
                Awaiting facial capture. Verified match cards and check-in timestamps will display here.
              </p>
            </div>
          )}
        </div>

        {/* Right: Checked-In Logs Today */}
        <div className="lg:col-span-3 sa-card rounded-2xl p-5 flex flex-col h-[420px]">
          <div className="flex items-center justify-between mb-4 shrink-0">
            <h3 className="font-display font-bold text-sm text-navy-900 dark:text-white">
              Checked-In Today ({todayLogs.length})
            </h3>
            <span className="px-2 py-0.5 rounded-md bg-lavender-50 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 text-[10px] font-mono font-semibold uppercase">
              Live
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {todayLogs.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-400">
                <Clock className="w-7 h-7 mb-2 opacity-60 text-lavender-500" />
                <p className="text-xs font-medium text-navy-900 dark:text-slate-300">No check-ins yet</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Today’s scans will appear here.</p>
              </div>
            ) : (
              todayLogs.map((log) => (
                <div
                  key={log.attendanceId}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg overflow-hidden bg-navy-900 text-white font-bold flex items-center justify-center text-xs shrink-0">
                      {log.photoURL ? (
                        <img src={log.photoURL} alt={log.studentName} className="w-full h-full object-cover" />
                      ) : (
                        log.studentName?.[0] || 'S'
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-navy-900 dark:text-white truncate">{log.studentName}</h4>
                      <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">{log.rollNo}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-mono font-semibold text-navy-900 dark:text-slate-200 tabular-nums">
                      {log.time}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
