import React, { useState, useEffect } from 'react';
import client from '../api/client';
import { getISTDateString, getISTMonthString } from '../utils/dateUtils';
import {
  FileBarChart2,
  Download,
  Search,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Loader2,
  Trash2,
  Users,
  UserCheck,
  UserX,
  TrendingUp,
  X
} from 'lucide-react';

export const Reports: React.FC = () => {
  const [reportType, setReportType] = useState<'daily' | 'weekly' | 'monthly' | 'department'>('daily');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<any[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string; code: string }[]>([]);
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [recordToDelete, setRecordToDelete] = useState<{ id: string; studentName: string } | null>(null);

  // Filter criteria
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(getISTDateString());
  const [selectedMonth, setSelectedMonth] = useState(getISTMonthString());

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [reportType, selectedDate, selectedMonth]);

  const fetchDepartments = async () => {
    try {
      const res = await client.get('/departments');
      setDepartments(res.data || []);
    } catch (err) {
      console.warn('Could not load departments list', err);
    }
  };

  const fetchReport = async () => {
    setLoading(true);
    setError(null);
    try {
      let endpoint = `/reports/${reportType}`;
      if (reportType === 'daily') {
        endpoint += `?date=${selectedDate}`;
      } else if (reportType === 'monthly') {
        endpoint += `?month=${selectedMonth}`;
      }

      const response = await client.get(endpoint);
      setReportData(response.data || []);
    } catch (err) {
      console.error(err);
      setError('Failed to compile attendance report. Please verify connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAttendance = (attendanceId: string, studentName: string) => {
    setRecordToDelete({ id: attendanceId, studentName });
  };

  const confirmDeleteRecord = async () => {
    if (!recordToDelete) return;
    try {
      await client.delete(`/attendance/${recordToDelete.id}`);
      setSuccess(`Attendance check-in record for ${recordToDelete.studentName} was successfully deleted.`);
      setRecordToDelete(null);
      setTimeout(() => setSuccess(null), 3000);
      fetchReport();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to delete attendance record.');
      setRecordToDelete(null);
      setTimeout(() => setActionError(null), 4000);
    }
  };

  const handleExportCSV = async () => {
    setExporting(true);
    setActionError(null);
    try {
      let endpoint = `/reports/export?type=${reportType}`;
      let filename = `SnapAttend-Report-${reportType}-${getISTDateString()}.csv`;

      if (reportType === 'daily') {
        endpoint += `&date=${selectedDate}`;
        filename = `SnapAttend-DailyReport-${selectedDate}.csv`;
      } else if (reportType === 'monthly') {
        endpoint += `&month=${selectedMonth}`;
        filename = `SnapAttend-MonthlyReport-${selectedMonth}.csv`;
      } else if (reportType === 'weekly') {
        filename = `SnapAttend-WeeklyReport-${getISTDateString()}.csv`;
      } else if (reportType === 'department') {
        filename = `SnapAttend-DepartmentReport-${getISTDateString()}.csv`;
      }

      const response = await client.get(endpoint, { responseType: 'blob' });
      const downloadUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
      setSuccess(`Report successfully exported as ${filename}`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error(err);
      setActionError('Failed to export CSV report. Please try again.');
      setTimeout(() => setActionError(null), 4000);
    } finally {
      setExporting(false);
    }
  };

  const filteredData = reportData.filter((item) => {
    if (selectedDept !== 'all') {
      const deptName = item.department || '';
      if (deptName.toLowerCase() !== selectedDept.toLowerCase()) return false;
    }

    if (reportType === 'department') {
      if (!searchQuery) return true;
      return item.department?.toLowerCase().includes(searchQuery.toLowerCase());
    }

    const query = searchQuery.toLowerCase();
    return (
      item.name?.toLowerCase().includes(query) ||
      item.rollNo?.toLowerCase().includes(query) ||
      item.department?.toLowerCase().includes(query)
    );
  });

  const totalRecords = filteredData.length;
  const summary = {
    present: 0,
    absent: 0,
    rate: 0,
    eligible: 0,
    atRisk: 0
  };

  if (reportType === 'daily') {
    summary.present = filteredData.filter((d) => d.status === 'Present').length;
    summary.absent = totalRecords - summary.present;
    summary.rate = totalRecords > 0 ? Math.round((summary.present / totalRecords) * 100) : 0;
  } else if (reportType === 'weekly' || reportType === 'monthly') {
    summary.eligible = filteredData.filter((d) => d.attendancePercentage >= 75).length;
    summary.atRisk = totalRecords - summary.eligible;
    const avgRate =
      totalRecords > 0
        ? Math.round(filteredData.reduce((acc, curr) => acc + (curr.attendancePercentage || 0), 0) / totalRecords)
        : 0;
    summary.rate = avgRate;
  } else if (reportType === 'department') {
    summary.present = filteredData.reduce((acc, curr) => acc + (curr.presentToday || 0), 0);
    summary.absent = filteredData.reduce((acc, curr) => acc + (curr.absentToday || 0), 0);
    const totalEnrolled = filteredData.reduce((acc, curr) => acc + (curr.studentCount || 0), 0);
    summary.rate = totalEnrolled > 0 ? Math.round((summary.present / totalEnrolled) * 100) : 0;
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header Bar */}
      <div className="sa-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-navy-900 dark:bg-lavender-600 text-white flex items-center justify-center shrink-0">
            <FileBarChart2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-navy-900 dark:text-white tracking-tight">
              Attendance Reports
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Audit rosters, verify daily and periodic check-ins, and export complete records to CSV.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchReport}
            disabled={loading}
            id="refresh-report-btn"
            title="Refresh report data"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-lavender-50 dark:bg-lavender-500/15 hover:bg-lavender-100 dark:hover:bg-lavender-500/25 text-navy-900 dark:text-lavender-200 rounded-xl text-xs font-semibold border border-lavender-200 dark:border-lavender-500/30 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            onClick={handleExportCSV}
            disabled={loading || exporting || reportData.length === 0}
            id="export-csv-btn"
            className="inline-flex items-center gap-2 bg-navy-900 hover:bg-navy-800 dark:bg-lavender-600 dark:hover:bg-lavender-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-sm active:scale-95 transition-all disabled:opacity-50"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {success && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-medium flex items-center justify-between gap-2 animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
          <button onClick={() => setSuccess(null)} className="p-1 hover:bg-black/5 rounded-lg">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-medium flex items-center justify-between gap-2 animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="p-1 hover:bg-black/5 rounded-lg">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {reportType === 'department' ? 'Total Departments' : 'Total Students'}
            </span>
            <p className="text-2xl font-bold font-display text-navy-900 dark:text-white mt-1 tabular-nums">{totalRecords}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-lavender-50 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {reportType === 'daily' ? (
          <>
            <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Present Today</span>
                <p className="text-2xl font-bold font-display text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                  {summary.present}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
            </div>
            <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Absent Today</span>
                <p className="text-2xl font-bold font-display text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
                  {summary.absent}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <UserX className="w-5 h-5" />
              </div>
            </div>
            <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Turnout Rate</span>
                <p className="text-2xl font-bold font-display text-lavender-600 dark:text-lavender-300 mt-1 tabular-nums">
                  {summary.rate}%
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-navy-900 dark:bg-navy-700 text-lavender-200 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
          </>
        ) : reportType === 'weekly' || reportType === 'monthly' ? (
          <>
            <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Eligible (≥75%)</span>
                <p className="text-2xl font-bold font-display text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                  {summary.eligible}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
            <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">At Risk (&lt;75%)</span>
                <p className="text-2xl font-bold font-display text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
                  {summary.atRisk}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Average Rate</span>
                <p className="text-2xl font-bold font-display text-lavender-600 dark:text-lavender-300 mt-1 tabular-nums">
                  {summary.rate}%
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-navy-900 dark:bg-navy-700 text-lavender-200 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Present Today</span>
                <p className="text-2xl font-bold font-display text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                  {summary.present}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
            </div>
            <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Absent Today</span>
                <p className="text-2xl font-bold font-display text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
                  {summary.absent}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <UserX className="w-5 h-5" />
              </div>
            </div>
            <div className="sa-card sa-card-hover p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Coverage</span>
                <p className="text-2xl font-bold font-display text-lavender-600 dark:text-lavender-300 mt-1 tabular-nums">
                  {summary.rate}%
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-navy-900 dark:bg-navy-700 text-lavender-200 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Report Switcher and Filters */}
      <div className="sa-card p-4 rounded-2xl flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
        <div className="flex p-1 bg-slate-100 dark:bg-slate-900/90 rounded-xl overflow-x-auto">
          {(['daily', 'weekly', 'monthly', 'department'] as const).map((type) => (
            <button
              key={type}
              id={`report-tab-${type}`}
              onClick={() => {
                setReportType(type);
                setSearchQuery('');
              }}
              className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-semibold rounded-lg capitalize whitespace-nowrap transition-all ${
                reportType === type
                  ? 'bg-navy-900 dark:bg-lavender-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white'
              }`}
            >
              {type} Report
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {reportType === 'daily' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">Date:</span>
              <input
                id="report-date-picker"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
              />
            </div>
          )}

          {reportType === 'monthly' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">Month:</span>
              <input
                id="report-month-picker"
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
              />
            </div>
          )}

          {reportType !== 'department' && departments.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">Dept:</span>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative flex-1 sm:w-56 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="report-search-input"
              type="text"
              placeholder="Search name, roll no..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8.5 pr-4 py-1.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-navy-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
            />
          </div>
        </div>
      </div>

      {/* Reports Data View Table */}
      {loading ? (
        <div className="sa-card flex flex-col items-center justify-center min-h-[35vh] gap-3 rounded-2xl p-8">
          <Loader2 className="w-7 h-7 text-lavender-500 animate-spin" />
          <p className="text-xs font-mono text-slate-400 uppercase tracking-widest">Compiling attendance database...</p>
        </div>
      ) : error ? (
        <div className="sa-card p-8 text-center rounded-2xl max-w-md mx-auto">
          <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-rose-500" />
          <p className="text-sm font-semibold text-navy-900 dark:text-white">{error}</p>
          <button
            onClick={fetchReport}
            className="mt-4 px-4 py-2 bg-navy-900 dark:bg-lavender-600 text-white rounded-xl text-xs font-semibold transition-all"
          >
            Retry Fetch
          </button>
        </div>
      ) : (
        <div className="sa-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            {/* 1. DAILY REPORT TABLE */}
            {reportType === 'daily' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800">
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Roll Number
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Student Name
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Department
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Check-in Time
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Match Score
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Semester Avg
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Status
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredData.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-10 text-center text-xs text-slate-400">
                        No records found for date {selectedDate}.
                      </td>
                    </tr>
                  ) : (
                    filteredData.map((row) => (
                      <tr key={row.studentId} className="hover:bg-lavender-50/40 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-4 font-mono text-xs font-bold text-lavender-600 dark:text-lavender-300 tabular-nums">
                          {row.rollNo}
                        </td>
                        <td className="p-4 font-semibold text-xs sm:text-sm text-navy-900 dark:text-white">{row.name}</td>
                        <td className="p-4 text-xs text-slate-600 dark:text-slate-400">{row.department}</td>
                        <td className="p-4 font-mono text-xs text-navy-900 dark:text-slate-300 tabular-nums">{row.time}</td>
                        <td className="p-4 font-mono text-xs text-lavender-600 dark:text-lavender-300 font-semibold tabular-nums">
                          {row.confidence ? `${row.confidence}%` : '-'}
                        </td>
                        <td className="p-4 font-mono text-xs font-bold text-navy-900 dark:text-slate-200 tabular-nums">
                          {row.attendancePercentage}%
                        </td>
                        <td className="p-4">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                              row.status === 'Present'
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/50'
                                : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-900/50'
                            }`}
                          >
                            {row.status === 'Present' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                            <span>{row.status}</span>
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          {row.status === 'Present' && row.attendanceId ? (
                            <button
                              onClick={() => handleDeleteAttendance(row.attendanceId, row.name)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                              title="Delete attendance check-in"
                            >
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {/* 2. WEEKLY REPORT TABLE */}
            {reportType === 'weekly' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800">
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Roll Number
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Student Name
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Department
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-center">
                      Days Present (Last 7 Days)
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-center">
                      Week Rate %
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredData.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-10 text-center text-xs text-slate-400">
                        No students found.
                      </td>
                    </tr>
                  ) : (
                    filteredData.map((row) => {
                      const isGood = row.attendancePercentage >= 75;
                      return (
                        <tr key={row.studentId} className="hover:bg-lavender-50/40 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="p-4 font-mono text-xs font-bold text-lavender-600 dark:text-lavender-300 tabular-nums">
                            {row.rollNo}
                          </td>
                          <td className="p-4 font-semibold text-xs sm:text-sm text-navy-900 dark:text-white">{row.name}</td>
                          <td className="p-4 text-xs text-slate-600 dark:text-slate-400">{row.department}</td>
                          <td className="p-4 font-mono text-xs text-navy-900 dark:text-slate-300 text-center font-bold tabular-nums">
                            {row.presentCount} / 7 days
                          </td>
                          <td className="p-4 text-center">
                            <span
                              className={`font-mono text-xs font-bold tabular-nums ${
                                isGood ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {row.attendancePercentage}%
                            </span>
                          </td>
                          <td className="p-4">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                                isGood
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70'
                                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200/70'
                              }`}
                            >
                              {isGood ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                              <span>{isGood ? 'Good Standing' : 'Below 75%'}</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {/* 3. MONTHLY REPORT TABLE */}
            {reportType === 'monthly' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800">
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Roll Number
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Student Name
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Department
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-center">
                      Attended / Active Days
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-center">
                      Monthly Avg
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredData.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-10 text-center text-xs text-slate-400">
                        No records found for month {selectedMonth}.
                      </td>
                    </tr>
                  ) : (
                    filteredData.map((row) => {
                      const suffice = row.attendancePercentage >= 75;
                      return (
                        <tr key={row.studentId} className="hover:bg-lavender-50/40 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="p-4 font-mono text-xs font-bold text-lavender-600 dark:text-lavender-300 tabular-nums">
                            {row.rollNo}
                          </td>
                          <td className="p-4 font-semibold text-xs sm:text-sm text-navy-900 dark:text-white">{row.name}</td>
                          <td className="p-4 text-xs text-slate-600 dark:text-slate-400">{row.department}</td>
                          <td className="p-4 font-mono text-xs text-navy-900 dark:text-slate-300 text-center font-bold tabular-nums">
                            {row.presentDays} / {row.totalDays} days
                          </td>
                          <td className="p-4 font-mono text-xs text-center font-bold text-navy-900 dark:text-white tabular-nums">
                            {row.attendancePercentage}%
                          </td>
                          <td className="p-4">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                                suffice
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70'
                                  : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200/70'
                              }`}
                            >
                              {suffice ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                              <span>{suffice ? 'Regular' : 'Low Attendance'}</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {/* 4. DEPARTMENT REPORT TABLE */}
            {reportType === 'department' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800">
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                      Department Name
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-center">
                      Enrolled Students
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-center">
                      Present Today
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-center">
                      Absent Today
                    </th>
                    <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-center">
                      Coverage Rate %
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredData.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-10 text-center text-xs text-slate-400">
                        No departments found.
                      </td>
                    </tr>
                  ) : (
                    filteredData.map((row, index) => (
                      <tr key={index} className="hover:bg-lavender-50/40 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-4 font-semibold text-xs sm:text-sm text-navy-900 dark:text-white">{row.department}</td>
                        <td className="p-4 font-mono text-xs text-center text-navy-900 dark:text-slate-200 tabular-nums">
                          {row.studentCount} students
                        </td>
                        <td className="p-4 font-mono text-xs text-center text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                          {row.presentToday}
                        </td>
                        <td className="p-4 font-mono text-xs text-center text-rose-600 dark:text-rose-400 font-bold tabular-nums">
                          {row.absentToday}
                        </td>
                        <td className="p-4 text-center">
                          <span className="font-mono text-xs font-bold text-lavender-600 dark:text-lavender-300 tabular-nums">
                            {row.averageAttendanceRate}%
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {recordToDelete && (
        <div className="fixed inset-0 bg-navy-950/65 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="sa-card rounded-2xl p-6 max-w-sm w-full space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2.5 bg-rose-50 dark:bg-rose-950/30 rounded-xl">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">Delete Attendance Record</h3>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Are you sure you want to delete the daily attendance check-in record for{' '}
              <strong className="text-navy-900 dark:text-white font-semibold">{recordToDelete.studentName}</strong>? This action
              cannot be undone.
            </p>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRecordToDelete(null)}
                className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteRecord}
                className="flex-1 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
