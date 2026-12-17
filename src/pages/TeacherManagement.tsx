import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  Search,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  X,
  Mail,
  Briefcase,
  RefreshCw,
  Plus,
  Layers,
  UserCheck
} from 'lucide-react';
import client from '../api/client';

interface Teacher {
  teacherId: string;
  name: string;
  email: string;
  phone?: string;
  department: string;
  designation?: string;
  assignedSubjects: string[];
  createdAt: string;
}

interface ClassRoom {
  id: string;
  classId?: string;
  name: string;
  department: string;
  semester: string;
  section: string;
  teacherId?: string;
  teacherName?: string;
  teacherEmail?: string;
  studentCount?: number;
}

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
}

const DESIGNATION_OPTIONS = [
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Senior Lecturer',
  'Lecturer',
  'Head of Department (HOD)',
  'Visiting Faculty'
];

export const TeacherManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'teachers' | 'classes'>('teachers');
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('All');

  // Teacher Modals
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [isDeletingTeacher, setIsDeletingTeacher] = useState<Teacher | null>(null);

  // Class Modal State
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [classToDelete, setClassToDelete] = useState<{ id: string; name: string } | null>(null);
  const [newClassDept, setNewClassDept] = useState('Computer Science and Engineering');
  const [newClassSemester, setNewClassSemester] = useState('Semester 4');
  const [newClassSection, setNewClassSection] = useState('A');
  const [newClassTeacherId, setNewClassTeacherId] = useState('');

  // Assigning Teacher to Class
  const [assigningClass, setAssigningClass] = useState<ClassRoom | null>(null);
  const [selectedTeacherForClass, setSelectedTeacherForClass] = useState<string>('');

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    teacherId: '',
    email: '',
    phone: '',
    department: '',
    designation: 'Assistant Professor',
    assignedSubjects: [] as string[],
    password: ''
  });

  const [subjectInput, setSubjectInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const showError = (msg: string) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(null), 4000);
  };

  const showSuccess = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 3500);
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [tRes, dRes, sRes, cRes] = await Promise.all([
        client.get('/teachers'),
        client.get('/departments'),
        client.get('/subjects'),
        client.get('/classes')
      ]);
      setTeachers(tRes.data || []);
      setDepartments(dRes.data || []);
      setSubjects(sRes.data || []);
      setClasses(cRes.data || []);

      if (dRes.data.length > 0 && !formData.department) {
        setFormData((prev) => ({ ...prev, department: dRes.data[0].name }));
      }
    } catch (err: any) {
      console.error('Failed to load faculty & class data:', err);
      showError('Failed to load faculty & classroom records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openRegisterModal = () => {
    setFormData({
      name: '',
      teacherId: '',
      email: '',
      phone: '',
      department: departments[0]?.name || 'Computer Science and Engineering',
      designation: 'Assistant Professor',
      assignedSubjects: [],
      password: ''
    });
    setSubjectInput('');
    setFormError(null);
    setEditingTeacher(null);
    setIsRegisterModalOpen(true);
  };

  const openEditModal = (t: Teacher) => {
    setEditingTeacher(t);
    setFormData({
      name: t.name,
      teacherId: t.teacherId,
      email: t.email,
      phone: t.phone || '',
      department: t.department,
      designation: t.designation || 'Assistant Professor',
      assignedSubjects: t.assignedSubjects || [],
      password: ''
    });
    setSubjectInput('');
    setFormError(null);
    setIsRegisterModalOpen(true);
  };

  const handleAddSubject = (subjectName: string) => {
    const trimmed = subjectName.trim();
    if (trimmed && !formData.assignedSubjects.includes(trimmed)) {
      setFormData((prev) => ({
        ...prev,
        assignedSubjects: [...prev.assignedSubjects, trimmed]
      }));
      setSubjectInput('');
    }
  };

  const handleRemoveSubject = (subjectName: string) => {
    setFormData((prev) => ({
      ...prev,
      assignedSubjects: prev.assignedSubjects.filter((s) => s !== subjectName)
    }));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name.trim() || !formData.teacherId.trim() || !formData.email.trim() || !formData.department.trim()) {
      setFormError('Please fill in all required fields (Name, Teacher ID, Email, Department).');
      return;
    }

    if (!editingTeacher && !formData.password.trim()) {
      setFormError('Password is required for new teacher registration.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingTeacher) {
        await client.put(`/teachers/${editingTeacher.teacherId}`, formData);
        showSuccess(`Teacher ${formData.name} updated successfully!`);
      } else {
        await client.post('/teachers', formData);
        showSuccess(`Teacher ${formData.name} registered successfully!`);
      }
      setIsRegisterModalOpen(false);
      fetchData();
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to save teacher record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTeacher = async () => {
    if (!isDeletingTeacher) return;
    try {
      await client.delete(`/teachers/${isDeletingTeacher.teacherId}`);
      showSuccess(`Teacher ${isDeletingTeacher.name} removed.`);
      setIsDeletingTeacher(null);
      fetchData();
    } catch (err: any) {
      setIsDeletingTeacher(null);
      showError(err.response?.data?.error || 'Failed to delete teacher.');
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await client.post('/classes', {
        department: newClassDept,
        semester: newClassSemester,
        section: newClassSection,
        teacherId: newClassTeacherId || undefined
      });
      showSuccess(`Class ${newClassDept} - ${newClassSemester} (${newClassSection}) created successfully!`);
      setIsClassModalOpen(false);
      fetchData();
    } catch (err: any) {
      showError(err.response?.data?.error || 'Failed to create classroom.');
    }
  };

  const handleAssignTeacher = async () => {
    if (!assigningClass || !selectedTeacherForClass) return;
    const classId = assigningClass.id || assigningClass.classId;
    if (!classId) return;
    try {
      await client.put(`/classes/${classId}/assign-teacher`, {
        teacherId: selectedTeacherForClass
      });
      showSuccess('Class teacher assigned successfully (1-to-1 teacher assigned).');
      setAssigningClass(null);
      setSelectedTeacherForClass('');
      fetchData();
    } catch (err: any) {
      showError(err.response?.data?.error || 'Failed to assign class teacher.');
    }
  };

  const confirmDeleteClass = async () => {
    if (!classToDelete) return;
    try {
      await client.delete(`/classes/${classToDelete.id}`);
      showSuccess(`Class ${classToDelete.name} removed successfully.`);
      setClassToDelete(null);
      fetchData();
    } catch (err: any) {
      setClassToDelete(null);
      showError(err.response?.data?.error || 'Failed to delete class.');
    }
  };

  const filteredTeachers = teachers.filter((t) => {
    const matchesSearch =
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.teacherId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.phone && t.phone.includes(searchQuery)) ||
      (t.designation && t.designation.toLowerCase().includes(searchQuery.toLowerCase())) ||
      t.department.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesDept = selectedDeptFilter === 'All' || t.department.toLowerCase() === selectedDeptFilter.toLowerCase();
    return matchesSearch && matchesDept;
  });

  return (
    <div className="space-y-6 pb-8">
      {/* Toast Notifications */}
      {successToast && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-xl flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast(null)} className="p-1 hover:bg-black/5 rounded-lg">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorToast && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 rounded-xl flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorToast}</span>
          </div>
          <button onClick={() => setErrorToast(null)} className="p-1 hover:bg-black/5 rounded-lg">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header & Actions */}
      <div className="sa-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-navy-900 dark:bg-lavender-600 text-white flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-navy-900 dark:text-white tracking-tight">
              Teacher & Class Management
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Manage faculty profiles, assigned subjects, and 1-to-1 classroom designations.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIsClassModalOpen(true)}
            id="add-class-btn"
            className="inline-flex items-center gap-1.5 bg-lavender-50 dark:bg-lavender-500/15 hover:bg-lavender-100 dark:hover:bg-lavender-500/25 text-navy-900 dark:text-lavender-200 font-semibold text-xs px-4 py-2.5 rounded-xl border border-lavender-200 dark:border-lavender-500/30 transition-colors"
          >
            <Layers className="w-4 h-4 text-lavender-600 dark:text-lavender-300" />
            <span>Create Class</span>
          </button>

          <button
            onClick={openRegisterModal}
            id="register-teacher-btn"
            className="inline-flex items-center gap-1.5 bg-navy-900 hover:bg-navy-800 dark:bg-lavender-600 dark:hover:bg-lavender-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-sm active:scale-95 transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>Register Teacher</span>
          </button>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 p-1.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
        <button
          onClick={() => setActiveTab('teachers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'teachers'
              ? 'bg-navy-900 dark:bg-lavender-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white hover:bg-lavender-50 dark:hover:bg-slate-800'
          }`}
        >
          Teacher Directory ({teachers.length})
        </button>
        <button
          onClick={() => setActiveTab('classes')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'classes'
              ? 'bg-navy-900 dark:bg-lavender-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white hover:bg-lavender-50 dark:hover:bg-slate-800'
          }`}
        >
          Classroom Assignments ({classes.length})
        </button>
      </div>

      {/* TAB 1: TEACHERS DIRECTORY */}
      {activeTab === 'teachers' && (
        <div className="space-y-6">
          <div className="sa-card p-4 rounded-2xl flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name, ID, phone, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-navy-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
              />
            </div>

            <div className="flex items-center gap-2.5 w-full md:w-auto">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">Department:</label>
              <select
                value={selectedDeptFilter}
                onChange={(e) => setSelectedDeptFilter(e.target.value)}
                className="flex-1 md:flex-initial px-3 py-2 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
              >
                <option value="All">All Departments ({teachers.length})</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>

              <button
                onClick={fetchData}
                title="Refresh List"
                className="p-2 text-slate-500 hover:text-navy-900 dark:text-slate-400 dark:hover:text-white hover:bg-lavender-50 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-56 rounded-2xl sa-card animate-pulse" />
              ))}
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className="sa-card py-16 text-center rounded-2xl p-8">
              <div className="w-12 h-12 rounded-2xl bg-lavender-50 dark:bg-slate-800 text-lavender-500 flex items-center justify-center mx-auto mb-3">
                <Briefcase className="w-6 h-6" />
              </div>
              <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">No teachers found</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {searchQuery
                  ? 'Try adjusting your search query or department filter.'
                  : 'Register a faculty account to assign classes and attendance management.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredTeachers.map((t) => (
                <div
                  key={t.teacherId}
                  id={`teacher-card-${t.teacherId}`}
                  className="sa-card sa-card-hover rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-navy-900 to-lavender-500 flex items-center justify-center text-white font-display font-bold text-base shadow-sm shrink-0">
                        <span>{t.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}</span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-lavender-50 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 tabular-nums">
                            {t.teacherId}
                          </span>
                          {t.designation && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {t.designation}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-base font-bold text-navy-900 dark:text-white mt-1.5 truncate">
                          {t.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                          <Mail className="w-3 h-3 text-lavender-500 shrink-0" />
                          <span className="truncate">{t.email}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-1">
                        Department
                      </span>
                      <p className="text-xs font-semibold text-navy-900 dark:text-slate-200 truncate">{t.department}</p>
                    </div>

                    <div className="mt-3">
                      <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-1.5">
                        Assigned Subjects ({t.assignedSubjects?.length || 0})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {t.assignedSubjects && t.assignedSubjects.length > 0 ? (
                          t.assignedSubjects.map((sub, idx) => (
                            <span
                              key={idx}
                              className="text-[11px] font-medium px-2.5 py-0.5 rounded-lg bg-lavender-50 dark:bg-lavender-500/15 text-navy-900 dark:text-lavender-200"
                            >
                              {sub}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400 italic">No assigned subjects</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                    <button
                      onClick={() => openEditModal(t)}
                      className="p-2 text-slate-600 hover:text-lavender-600 dark:text-slate-400 dark:hover:text-lavender-300 hover:bg-lavender-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
                      title="Edit Teacher"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setIsDeletingTeacher(t)}
                      className="p-2 text-slate-600 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-colors"
                      title="Delete Teacher"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CLASSROOM ASSIGNMENTS */}
      {activeTab === 'classes' && (
        <div className="sa-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-navy-900 dark:text-white">
                Classrooms & Assigned Class Teachers
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Enforces 1 Teacher per Class (1-to-1 classroom ownership).
              </p>
            </div>

            <button
              onClick={() => setIsClassModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-navy-900 dark:bg-lavender-600 hover:opacity-95 text-white text-xs font-semibold shadow-xs transition-all flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Class</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((cls) => {
              const cId = cls.id || cls.classId || '';
              return (
                <div key={cId} className="p-5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-lavender-600 dark:text-lavender-300 bg-lavender-100/80 dark:bg-lavender-500/15 px-2.5 py-0.5 rounded-lg">
                        {cls.semester} • Sec {cls.section}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                        {cls.studentCount || 0} Students
                      </span>
                    </div>

                    <h4 className="font-display text-base font-bold text-navy-900 dark:text-white mt-2.5">{cls.department}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{cls.name}</p>

                    <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-1.5">
                        Assigned Class Teacher
                      </span>
                      {cls.teacherId ? (
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <UserCheck className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-navy-900 dark:text-slate-200">{cls.teacherName}</p>
                            <p className="text-[10px] text-slate-400 font-mono tabular-nums">ID: {cls.teacherId}</p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>No teacher assigned</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 dark:border-slate-800">
                    <button
                      onClick={() => {
                        setAssigningClass(cls);
                        setSelectedTeacherForClass(cls.teacherId || teachers[0]?.teacherId || '');
                      }}
                      className="text-xs font-semibold text-lavender-600 dark:text-lavender-300 hover:underline flex items-center gap-1.5"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{cls.teacherId ? 'Reassign Teacher' : 'Assign Teacher'}</span>
                    </button>

                    <button
                      onClick={() => setClassToDelete({ id: cId, name: cls.name })}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      title="Delete Class"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Assign Class Teacher Modal */}
      {assigningClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-sm animate-fade-in">
          <div className="sa-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">Assign Class Teacher</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select faculty member for{' '}
              <b className="text-navy-900 dark:text-white">
                {assigningClass.department} - {assigningClass.semester} ({assigningClass.section})
              </b>
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1.5">
                  Select Teacher
                </label>
                <select
                  value={selectedTeacherForClass}
                  onChange={(e) => setSelectedTeacherForClass(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                >
                  <option value="">-- Choose Faculty --</option>
                  {teachers.map((t) => (
                    <option key={t.teacherId} value={t.teacherId}>
                      {t.name} ({t.teacherId}) - {t.department}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sa-lavender-panel p-3 rounded-xl text-xs text-navy-900 dark:text-lavender-200">
                Enforces 1 Teacher per Class. If this teacher is currently assigned to another class, they will be transferred.
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAssigningClass(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAssignTeacher}
                  disabled={!selectedTeacherForClass}
                  className="px-5 py-2 bg-navy-900 dark:bg-lavender-600 hover:opacity-95 text-white text-xs font-semibold rounded-xl shadow-sm disabled:opacity-50"
                >
                  Assign Teacher
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Class Modal */}
      {isClassModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-sm animate-fade-in">
          <div className="sa-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">Create New Classroom</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Add a department semester section and optionally assign a class teacher.
              </p>
            </div>

            <form onSubmit={handleCreateClass} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Department</label>
                <select
                  value={newClassDept}
                  onChange={(e) => setNewClassDept(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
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
                  <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Semester</label>
                  <select
                    value={newClassSemester}
                    onChange={(e) => setNewClassSemester(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                  >
                    {Array.from({ length: 8 }, (_, i) => `Semester ${i + 1}`).map((sem) => (
                      <option key={sem} value={sem}>
                        {sem}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Section</label>
                  <select
                    value={newClassSection}
                    onChange={(e) => setNewClassSection(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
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
                <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">
                  Class Teacher (Optional)
                </label>
                <select
                  value={newClassTeacherId}
                  onChange={(e) => setNewClassTeacherId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                >
                  <option value="">-- Assign Later --</option>
                  {teachers.map((t) => (
                    <option key={t.teacherId} value={t.teacherId}>
                      {t.name} ({t.teacherId})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsClassModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-navy-900 dark:bg-lavender-600 hover:opacity-95 text-white text-xs font-semibold rounded-xl shadow-sm"
                >
                  Save Classroom
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register / Edit Teacher Modal */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-sm overflow-y-auto animate-fade-in">
          <div className="sa-card relative w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl my-8 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 bg-navy-900 text-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-lavender-500/20 text-lavender-200 border border-lavender-400/30">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white">
                    {editingTeacher ? `Edit Teacher: ${editingTeacher.name}` : 'Register Faculty / Teacher'}
                  </h2>
                  <p className="text-xs text-slate-300">
                    Assign teaching departments, designation, and curriculum subjects.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsRegisterModalOpen(false)}
                className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              {formError && (
                <div className="mb-4 p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dr. Robert Harris"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">
                      Teacher ID (Unique) *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!!editingTeacher}
                      placeholder="e.g. TCH101"
                      value={formData.teacherId}
                      onChange={(e) => setFormData({ ...formData, teacherId: e.target.value.toUpperCase() })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30 disabled:opacity-60 font-mono uppercase"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="faculty@institution.edu"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      placeholder="+1 555-0199 or 9876543210"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Department *</label>
                    <select
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Designation</label>
                    <select
                      value={formData.designation}
                      onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                    >
                      {DESIGNATION_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">
                    Account Password {editingTeacher ? '(Leave blank to retain current password)' : '*'}
                  </label>
                  <input
                    type="password"
                    placeholder={editingTeacher ? '••••••••' : 'Enter login password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy-900 dark:text-slate-300 mb-1">Assigned Subjects</label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      placeholder="Add subject (e.g. Data Structures, Operating Systems)..."
                      value={subjectInput}
                      onChange={(e) => setSubjectInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSubject(subjectInput);
                        }
                      }}
                      className="flex-1 px-3.5 py-2 bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-navy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-lavender-500/30"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddSubject(subjectInput)}
                      className="px-4 py-2 bg-lavender-50 dark:bg-lavender-500/15 hover:bg-lavender-100 text-navy-900 dark:text-lavender-200 text-xs font-semibold rounded-xl transition-colors"
                    >
                      Add
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 items-center">
                    <span className="text-[10px] text-slate-400 font-mono">Department Subjects:</span>
                    {subjects
                      .filter((s) => s.department === formData.department)
                      .map((sub) => (
                        <button
                          type="button"
                          key={sub.id}
                          onClick={() => handleAddSubject(sub.name)}
                          className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-lavender-50 dark:bg-lavender-500/15 text-lavender-600 dark:text-lavender-300 hover:bg-lavender-100 border border-lavender-200 dark:border-lavender-500/30 transition-colors"
                        >
                          + {sub.name}
                        </button>
                      ))}
                  </div>

                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {formData.assignedSubjects.map((sub, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-lavender-100 dark:bg-lavender-500/20 text-navy-900 dark:text-lavender-200"
                      >
                        {sub}
                        <button
                          type="button"
                          onClick={() => handleRemoveSubject(sub)}
                          className="p-0.5 hover:bg-lavender-200 dark:hover:bg-lavender-500/30 rounded"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsRegisterModalOpen(false)}
                    className="px-5 py-2.5 text-xs font-semibold text-slate-600 hover:text-navy-900 dark:text-slate-300 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 bg-navy-900 dark:bg-lavender-600 hover:opacity-95 text-white text-xs font-semibold rounded-xl shadow-sm active:scale-95 disabled:opacity-50 transition-all flex items-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving Teacher...</span>
                      </>
                    ) : (
                      <span>{editingTeacher ? 'Update Teacher Record' : 'Register Teacher'}</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Teacher Confirmation Modal */}
      {isDeletingTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-sm animate-fade-in">
          <div className="sa-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl w-fit">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">Delete Teacher Record?</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                Are you sure you want to remove <b className="text-navy-900 dark:text-white">{isDeletingTeacher.name}</b> (
                {isDeletingTeacher.teacherId}) from the system?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setIsDeletingTeacher(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteTeacher}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shadow-sm"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Class Confirmation Modal */}
      {classToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/65 backdrop-blur-sm animate-fade-in">
          <div className="sa-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl w-fit">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-navy-900 dark:text-white">Remove Classroom?</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                Are you sure you want to remove <b className="text-navy-900 dark:text-white">{classToDelete.name}</b>?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setClassToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteClass}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shadow-sm"
              >
                Remove Class
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
