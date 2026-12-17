import React, { useEffect, useState } from 'react';
import client from '../api/client';
import {
  Search,
  UserPlus,
  Edit2,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  User,
  BookOpen,
  Users,
  XCircle
} from 'lucide-react';
import { CameraCapture } from '../components/CameraCapture';

export const StudentManagement: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [pctFilter, setPctFilter] = useState(''); // 'high' (>=75), 'low' (<75)

  // Modal / Form state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [formPhoto, setFormPhoto] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<any | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    rollNo: '',
    department: 'Computer Science',
    password: ''
  });

  const departments = [
    'Computer Science',
    'Electrical Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Business Administration',
    'Bio-Technology'
  ];

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const response = await client.get('/students');
      const attResponse = await client.get('/attendance/history');
      const enriched = response.data.map((student: any) => {
        const studentAtt = attResponse.data.filter((a: any) => a.studentId === student.studentId).length;
        const total = studentAtt + 2;
        const pct = total > 0 ? Math.round((studentAtt / total) * 100) : 0;
        return {
          ...student,
          attendancePercentage: pct,
          classesAttended: studentAtt
        };
      });

      setStudents(enriched);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch students database.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAddModal = () => {
    setEditingStudent(null);
    setFormPhoto(null);
    setFormData({
      name: '',
      rollNo: '',
      department: 'Computer Science',
      password: ''
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (student: any) => {
    setEditingStudent(student);
    setFormPhoto(student.photoURL);
    setFormData({
      name: student.name,
      rollNo: student.rollNo,
      department: student.department,
      password: ''
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleDeleteStudent = (student: any) => {
    setStudentToDelete(student);
  };

  const confirmDeleteStudent = async () => {
    if (!studentToDelete) return;
    try {
      await client.delete(`/students/${studentToDelete.studentId}`);
      setSuccess(`Student ${studentToDelete.name} deleted successfully.`);
      setStudentToDelete(null);
      setTimeout(() => setSuccess(null), 3000);
      fetchStudents();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete student.');
      setStudentToDelete(null);
      setTimeout(() => setError(null), 4000);
    }
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const handleCapture = (base64Image: string) => {
    setFormPhoto(base64Image);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    if (!formData.name || !formData.rollNo) {
      setFormError('Name and Roll Number are required.');
      setSubmitting(false);
      return;
    }

    if (!editingStudent && !formData.password) {
      setFormError('A login password is required for registering new students.');
      setSubmitting(false);
      return;
    }

    if (!formPhoto) {
      setFormError('Please enroll or capture a student biometric face image.');
      setSubmitting(false);
      return;
    }

    try {
      if (editingStudent) {
        const payload: any = {
          name: formData.name,
          rollNo: formData.rollNo.toUpperCase(),
          department: formData.department,
          photoURL: formPhoto
        };
        if (formData.password) {
          payload.password = formData.password;
        }
        await client.put(`/students/${editingStudent.studentId}`, payload);
        setSuccess(`Student profile ${formData.name} updated.`);
      } else {
        await client.post('/students', {
          ...formData,
          photoURL: formPhoto
        });
        setSuccess(`Student profile ${formData.name} registered.`);
      }

      setModalOpen(false);
      setTimeout(() => setSuccess(null), 3000);
      fetchStudents();
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to save student.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredStudents = students.filter((s) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      s.name.toLowerCase().includes(query) ||
      s.rollNo.toLowerCase().includes(query) ||
      s.department.toLowerCase().includes(query);
    const matchesDept = !deptFilter || s.department === deptFilter;
    const matchesPct =
      !pctFilter ||
      (pctFilter === 'high' && s.attendancePercentage >= 75) ||
      (pctFilter === 'low' && s.attendancePercentage < 75);

    return matchesSearch && matchesDept && matchesPct;
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 rounded-2xl sa-card animate-pulse" />
        <div className="h-16 rounded-2xl sa-card animate-pulse" />
        <div className="h-96 rounded-2xl sa-card animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header Bar */}
      <div className="sa-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-navy-900 dark:bg-lavender-600 text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-navy-900 dark:text-white tracking-tight">
                Student Directory
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-lavender-50 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 text-xs font-mono font-bold tabular-nums">
                {students.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Manage enrolled student rosters, facial biometric profiles, and overall attendance standing.
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenAddModal}
          id="add-student-btn"
          className="inline-flex items-center justify-center gap-2 bg-navy-900 hover:bg-navy-800 dark:bg-lavender-600 dark:hover:bg-lavender-500 text-white font-semibold text-xs px-5 py-2.5 rounded-xl shadow-sm active:scale-95 transition-all self-start md:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>Enroll New Student</span>
        </button>
      </div>

      {success && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-medium flex items-center justify-between gap-2 animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
          <button onClick={() => setSuccess(null)} className="p-1 rounded-lg hover:bg-black/5">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-medium flex items-center justify-between gap-2 animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="p-1 rounded-lg hover:bg-black/5">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="sa-card rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="search-input"
            type="text"
            placeholder="Search by name, roll number, or department..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-navy-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <select
            id="dept-filter"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="w-full sm:w-48 px-3 py-2 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-navy-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
          >
            <option value="">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            id="pct-filter"
            value={pctFilter}
            onChange={(e) => setPctFilter(e.target.value)}
            className="w-full sm:w-48 px-3 py-2 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-navy-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
          >
            <option value="">All Attendance Rates</option>
            <option value="high">Adequate (≥ 75%)</option>
            <option value="low">Low Status (&lt; 75%)</option>
          </select>
        </div>
      </div>

      {/* Student Directory Table */}
      <div className="sa-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800">
                <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                  Biometric Face
                </th>
                <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                  Student Name
                </th>
                <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                  Roll Number
                </th>
                <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                  Department
                </th>
                <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                  Classes
                </th>
                <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                  Attendance Rate
                </th>
                <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                  Status
                </th>
                <th className="p-4 text-[11px] font-mono font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase text-center">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-lavender-50 dark:bg-slate-800 text-lavender-500 flex items-center justify-center mx-auto mb-3">
                      <Users className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-navy-900 dark:text-slate-200">No students found</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Adjust your search query or enroll a new student profile.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => {
                  const isSufficient = s.attendancePercentage >= 75;
                  return (
                    <tr key={s.studentId} className="hover:bg-lavender-50/40 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-4">
                        <div className="w-10 h-10 rounded-xl bg-lavender-50 dark:bg-slate-800 overflow-hidden flex items-center justify-center border border-slate-200 dark:border-slate-700">
                          {s.photoURL ? (
                            <img src={s.photoURL} alt={s.name} className="w-full h-full object-cover" />
                          ) : (
                            <User className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                      </td>
                      <td className="p-4 font-semibold text-xs sm:text-sm text-navy-900 dark:text-white">{s.name}</td>
                      <td className="p-4 font-mono text-xs font-bold text-lavender-600 dark:text-lavender-300 tabular-nums">
                        {s.rollNo}
                      </td>
                      <td className="p-4 text-xs text-slate-600 dark:text-slate-400">{s.department}</td>
                      <td className="p-4 font-mono text-xs text-navy-900 dark:text-slate-300 tabular-nums">
                        {s.classesAttended} classes
                      </td>
                      <td className="p-4">
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${
                            isSufficient ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {s.attendancePercentage}%
                        </span>
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                            isSufficient
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/50'
                              : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-900/50'
                          }`}
                        >
                          {isSufficient ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          <span>{isSufficient ? 'Adequate' : 'Low Status'}</span>
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(s)}
                            className="p-2 rounded-xl border border-slate-200 hover:border-lavender-300 dark:border-slate-700 dark:hover:border-lavender-500/50 text-slate-600 dark:text-slate-300 hover:text-navy-900 dark:hover:text-white hover:bg-lavender-50 dark:hover:bg-slate-800 transition-colors"
                            title="Edit student"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(s)}
                            className="p-2 rounded-xl border border-rose-200/80 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                            title="Delete student"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ENROLLMENT MODAL (ADD & EDIT) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-sm animate-fade-in">
          <div className="sa-card rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {editingStudent ? `Update Profile: ${editingStudent.name}` : 'Enroll New Student Biometrics'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 max-h-[78vh] overflow-y-auto">
              <form onSubmit={handleFormSubmit} className="md:col-span-7 space-y-4">
                {formError && (
                  <div className="flex items-start gap-2.5 p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-300 rounded-xl text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5">
                    Full Student Name
                  </label>
                  <input
                    name="name"
                    type="text"
                    required
                    placeholder="e.g. John Doe"
                    value={formData.name}
                    onChange={handleFormChange}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5">
                    Roll Number
                  </label>
                  <input
                    name="rollNo"
                    type="text"
                    required
                    placeholder="e.g. 21CS104"
                    value={formData.rollNo}
                    onChange={handleFormChange}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-mono text-navy-900 dark:text-white uppercase focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5">
                    Academic Department
                  </label>
                  <select
                    name="department"
                    value={formData.department}
                    onChange={handleFormChange}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                  >
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5">
                    {editingStudent ? 'New Password (leave blank to keep current)' : 'Student Login Password'}
                  </label>
                  <input
                    name="password"
                    type="password"
                    placeholder="••••••••"
                    required={!editingStudent}
                    value={formData.password}
                    onChange={handleFormChange}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-navy-900 dark:bg-lavender-600 hover:opacity-95 rounded-xl shadow-sm disabled:opacity-50 transition-all"
                  >
                    {submitting ? 'Enrolling...' : editingStudent ? 'Update Profile' : 'Enroll Biometrics'}
                  </button>
                </div>
              </form>

              <div className="md:col-span-5 flex flex-col gap-2.5">
                <span className="text-xs font-semibold text-navy-900 dark:text-slate-200 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-lavender-600 dark:text-lavender-400" />
                  <span>Enroll Biometric Photo</span>
                </span>
                <CameraCapture onCapture={handleCapture} buttonText="Map Biometrics" isLoading={submitting} />
                {formPhoto && (
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono font-medium mt-1">
                    Biometric snapshot ready for submission.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {studentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-sm animate-fade-in">
          <div className="sa-card rounded-2xl w-full max-w-md p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-navy-900 dark:text-white">Delete Student Profile?</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-navy-900 dark:text-white">{studentToDelete.name}</span>? This will permanently
                clear their biometric profile and historical attendance logs.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="flex-1 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteStudent}
                className="flex-1 px-4 py-2.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl shadow-sm transition-colors"
              >
                Delete Student
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
