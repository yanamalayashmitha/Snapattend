import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface Admin {
  uid: string;
  email: string;
  name: string;
  role: 'Admin';
  passwordHash: string;
}

export interface Teacher {
  teacherId: string;
  name: string;
  email: string;
  phone?: string;
  department: string;
  designation?: string;
  assignedClass?: string; // e.g. "Computer Science and Engineering - Semester 4 - Section A"
  assignedClassDept?: string;
  assignedClassSemester?: string;
  assignedClassSection?: string;
  assignedSubjects: string[]; // Subject names or codes
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  studentId: string;
  name: string;
  rollNo: string;
  email?: string;
  department: string;
  semester: string;
  section: string;
  passwordHash: string;
  photoURL: string;
  embedding: number[];
  createdAt: string;
  updatedAt: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  department: string;
  semester: string;
  section: string;
  teacherId?: string; // Unique assigned class teacher ID (1-to-1)
  teacherName?: string;
  academicYear?: string;
  createdAt: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
}

export interface Semester {
  id: string;
  name: string;
  number: number;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  department: string;
  semester: string;
}

export interface Session {
  sessionId: string;
  teacherId: string;
  teacherName: string;
  department: string;
  semester: string;
  subject: string;
  section: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM:SS
  endTime?: string;
  status: 'active' | 'completed';
  createdAt: string;
}

export interface Attendance {
  attendanceId: string;
  sessionId?: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  subject?: string;
  department: string;
  semester: string;
  section?: string;
  class?: string;
  teacherId?: string;
  teacherName?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  status: 'Present' | 'Absent';
  confidence: number;
  verifiedBy?: 'face_recognition' | 'manual_override' | 'teacher_sheet';
  createdAt: string;
}

export interface Settings {
  recognitionThreshold: number;
  workingHoursStart: string; // HH:MM
  workingHoursEnd: string; // HH:MM
  minAttendancePercent: number;
  attendanceStart?: string;
  attendanceEnd?: string;
  academicYear?: string;
}

export interface AuthSession {
  sessionId: string;
  tokenHash: string;
  role: 'Admin' | 'Teacher' | 'Student';
  subjectId: string;
  expiresAt: string;
  createdAt: string;
}

export interface DBStore {
  admins: Admin[];
  teachers: Teacher[];
  students: Student[];
  classes: ClassRoom[];
  departments: Department[];
  semesters: Semester[];
  subjects: Subject[];
  sessions: Session[];
  attendance: Attendance[];
  settings: Settings;
  authSessions?: AuthSession[];
}

const STORE_PATH = path.join(process.cwd(), 'db_store.json');

// Default initial seeds
const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'yanamalayashmitha8@gmail.com';
const DEFAULT_PASSWORD_HASH = crypto.createHash('sha256').update('admin123').digest('hex'); // Default: admin123
const DEFAULT_TEACHER_HASH = crypto.createHash('sha256').update('teacher123').digest('hex'); // Default: teacher123
const DEFAULT_STUDENT_HASH = crypto.createHash('sha256').update('student123').digest('hex'); // Default: student123

const DEFAULT_CLASSES: ClassRoom[] = [
  {
    id: 'cls_cse_4a',
    name: 'Computer Science and Engineering - Semester 4 - Section A',
    department: 'Computer Science and Engineering',
    semester: 'Semester 4',
    section: 'A',
    academicYear: '2026-2027',
    createdAt: new Date(Date.now() - 60 * 86400000).toISOString()
  },
  {
    id: 'cls_it_4a',
    name: 'Information Technology - Semester 4 - Section A',
    department: 'Information Technology',
    semester: 'Semester 4',
    section: 'A',
    academicYear: '2026-2027',
    createdAt: new Date(Date.now() - 60 * 86400000).toISOString()
  },
  {
    id: 'cls_ece_4a',
    name: 'Electronics and Communication - Semester 4 - Section A',
    department: 'Electronics and Communication',
    semester: 'Semester 4',
    section: 'A',
    academicYear: '2026-2027',
    createdAt: new Date(Date.now() - 60 * 86400000).toISOString()
  },
  {
    id: 'cls_me_4a',
    name: 'Mechanical Engineering - Semester 4 - Section A',
    department: 'Mechanical Engineering',
    semester: 'Semester 4',
    section: 'A',
    academicYear: '2026-2027',
    createdAt: new Date(Date.now() - 60 * 86400000).toISOString()
  }
];

const DEFAULT_SETTINGS: Settings = {
  recognitionThreshold: 0.75,
  workingHoursStart: '08:00',
  workingHoursEnd: '18:00',
  minAttendancePercent: 75,
  attendanceStart: '08:00',
  attendanceEnd: '18:00',
  academicYear: '2026-2027'
};

const DEFAULT_DEPARTMENTS: Department[] = [
  { id: 'dept_cse', name: 'Computer Science and Engineering', code: 'CSE' },
  { id: 'dept_it', name: 'Information Technology', code: 'IT' },
  { id: 'dept_ece', name: 'Electronics and Communication', code: 'ECE' },
  { id: 'dept_me', name: 'Mechanical Engineering', code: 'ME' }
];

const DEFAULT_SEMESTERS: Semester[] = [
  { id: 'sem_1', name: 'Semester 1', number: 1 },
  { id: 'sem_2', name: 'Semester 2', number: 2 },
  { id: 'sem_3', name: 'Semester 3', number: 3 },
  { id: 'sem_4', name: 'Semester 4', number: 4 },
  { id: 'sem_5', name: 'Semester 5', number: 5 },
  { id: 'sem_6', name: 'Semester 6', number: 6 },
  { id: 'sem_7', name: 'Semester 7', number: 7 },
  { id: 'sem_8', name: 'Semester 8', number: 8 }
];

const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'sub_1', name: 'Data Structures', code: 'CS201', department: 'Computer Science and Engineering', semester: 'Semester 4' },
  { id: 'sub_2', name: 'Operating Systems', code: 'CS202', department: 'Computer Science and Engineering', semester: 'Semester 4' },
  { id: 'sub_3', name: 'Machine Learning', code: 'CS301', department: 'Computer Science and Engineering', semester: 'Semester 6' },
  { id: 'sub_4', name: 'Software Engineering', code: 'CS302', department: 'Computer Science and Engineering', semester: 'Semester 4' },
  { id: 'sub_5', name: 'Database Management Systems', code: 'IT201', department: 'Information Technology', semester: 'Semester 4' },
  { id: 'sub_6', name: 'Computer Networks', code: 'IT202', department: 'Information Technology', semester: 'Semester 4' },
  { id: 'sub_7', name: 'Digital Electronics', code: 'EC201', department: 'Electronics and Communication', semester: 'Semester 4' }
];

const DEFAULT_TEACHERS: Teacher[] = [];

function initDB(): DBStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const data = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(data) as DBStore;
      
      // Ensure all collections exist
      let modified = false;
      if (!parsed.admins || parsed.admins.length === 0) {
        parsed.admins = [{
          uid: 'admin_default',
          email: DEFAULT_ADMIN_EMAIL,
          name: 'System Admin',
          role: 'Admin',
          passwordHash: DEFAULT_PASSWORD_HASH
        }];
        modified = true;
      } else {
        const defaultAdmin = parsed.admins.find(a => a.uid === 'admin_default');
        if (defaultAdmin && defaultAdmin.email.toLowerCase() === 'ahadabdul22338@gmail.com') {
          defaultAdmin.email = DEFAULT_ADMIN_EMAIL;
          modified = true;
        }
      }
      if (!parsed.classes || parsed.classes.length === 0) {
        parsed.classes = DEFAULT_CLASSES;
        modified = true;
      }
      if (!parsed.teachers) {
        parsed.teachers = [];
        modified = true;
      } else {
        // Ensure teachers have assignedClass metadata
        parsed.teachers.forEach(t => {
          if (!t.designation) {
            t.designation = 'Assistant Professor';
            modified = true;
          }
          if ('photoURL' in t) {
            delete (t as any).photoURL;
            modified = true;
          }
          if ('embedding' in t) {
            delete (t as any).embedding;
            modified = true;
          }
        });
      }
      if (!parsed.departments || parsed.departments.length === 0) {
        parsed.departments = DEFAULT_DEPARTMENTS;
        modified = true;
      }
      if (!parsed.semesters || parsed.semesters.length === 0) {
        parsed.semesters = DEFAULT_SEMESTERS;
        modified = true;
      }
      if (!parsed.subjects || parsed.subjects.length === 0) {
        parsed.subjects = DEFAULT_SUBJECTS;
        modified = true;
      }
      if (!parsed.sessions) {
        parsed.sessions = [];
        modified = true;
      }
      if (!parsed.students) {
        parsed.students = [];
        modified = true;
      }
      if (!parsed.attendance) {
        parsed.attendance = [];
        modified = true;
      }
      if (!parsed.settings) {
        parsed.settings = DEFAULT_SETTINGS;
        modified = true;
      }
      if (!parsed.authSessions) {
        parsed.authSessions = [];
        modified = true;
      }

      // Check if student records have semester/section fields
      parsed.students.forEach(s => {
        if (!s.semester) {
          s.semester = 'Semester 4';
          modified = true;
        }
        if (!s.section) {
          s.section = 'A';
          modified = true;
        }
      });

      if (modified) {
        fs.writeFileSync(STORE_PATH, JSON.stringify(parsed, null, 2));
      }
      return parsed;
    }
  } catch (error) {
    console.error('Failed to parse db_store.json, creating a new one.', error);
  }

  // Create new seeded DB
  const initialDB: DBStore = {
    admins: [{
      uid: 'admin_default',
      email: DEFAULT_ADMIN_EMAIL,
      name: 'System Admin',
      role: 'Admin',
      passwordHash: DEFAULT_PASSWORD_HASH
    }],
    teachers: DEFAULT_TEACHERS,
    students: [],
    classes: DEFAULT_CLASSES,
    departments: DEFAULT_DEPARTMENTS,
    semesters: DEFAULT_SEMESTERS,
    subjects: DEFAULT_SUBJECTS,
    sessions: [],
    attendance: [],
    settings: DEFAULT_SETTINGS,
    authSessions: []
  };

  fs.writeFileSync(STORE_PATH, JSON.stringify(initialDB, null, 2));
  return initialDB;
}

let dbCache: DBStore = initDB();

function saveDB() {
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(dbCache, null, 2));
  } catch (error) {
    console.error('Failed to write to db_store.json:', error);
  }
}

export const dbStore = {
  // Database backup & restore
  getRawData: () => dbCache,
  restoreRawData: (newData: DBStore) => {
    dbCache = {
      admins: newData.admins || [],
      teachers: newData.teachers || [],
      students: newData.students || [],
      classes: newData.classes || DEFAULT_CLASSES,
      departments: newData.departments || DEFAULT_DEPARTMENTS,
      semesters: newData.semesters || DEFAULT_SEMESTERS,
      subjects: newData.subjects || DEFAULT_SUBJECTS,
      sessions: newData.sessions || [],
      attendance: newData.attendance || [],
      settings: { ...DEFAULT_SETTINGS, ...newData.settings },
      authSessions: newData.authSessions || []
    };
    saveDB();
    return dbCache;
  },

  // Persistent Auth Refresh Sessions (hashed refresh tokens only)
  createAuthSession: (session: AuthSession) => {
    const now = Date.now();
    dbCache.authSessions = (dbCache.authSessions || []).filter(
      (s) => new Date(s.expiresAt).getTime() > now
    );
    dbCache.authSessions.push(session);
    saveDB();
    return session;
  },
  findAuthSessionById: (sessionId: string): AuthSession | null => {
    const now = Date.now();
    const list = dbCache.authSessions || [];
    const active = list.filter((s) => new Date(s.expiresAt).getTime() > now);
    if (active.length !== list.length) {
      dbCache.authSessions = active;
      saveDB();
    }
    return active.find((s) => s.sessionId === sessionId) || null;
  },
  findAuthSessionByTokenHash: (tokenHash: string): AuthSession | null => {
    const now = Date.now();
    const list = dbCache.authSessions || [];
    const active = list.filter((s) => new Date(s.expiresAt).getTime() > now);
    if (active.length !== list.length) {
      dbCache.authSessions = active;
      saveDB();
    }
    return active.find((s) => s.tokenHash === tokenHash) || null;
  },
  rotateAuthSessionToken: (oldTokenHash: string, newTokenHash: string, newExpiresAt: string): AuthSession | null => {
    const list = dbCache.authSessions || [];
    const idx = list.findIndex((s) => s.tokenHash === oldTokenHash);
    if (idx === -1) return null;
    list[idx] = {
      ...list[idx],
      tokenHash: newTokenHash,
      expiresAt: newExpiresAt,
    };
    saveDB();
    return list[idx];
  },
  deleteAuthSessionByTokenHash: (tokenHash: string) => {
    const list = dbCache.authSessions || [];
    const filtered = list.filter((s) => s.tokenHash !== tokenHash);
    if (filtered.length !== list.length) {
      dbCache.authSessions = filtered;
      saveDB();
      return true;
    }
    return false;
  },
  deleteAuthSessionsForSubject: (role: 'Admin' | 'Teacher' | 'Student', subjectId: string) => {
    const list = dbCache.authSessions || [];
    const filtered = list.filter((s) => !(s.role === role && s.subjectId === subjectId));
    if (filtered.length !== list.length) {
      dbCache.authSessions = filtered;
      saveDB();
    }
  },

  // Admins
  getAdmins: () => dbCache.admins,
  getAdminById: (uid: string) => dbCache.admins.find(a => a.uid === uid),
  getAdminByEmail: (email: string) => dbCache.admins.find(a => a.email.toLowerCase() === email.toLowerCase()),
  addAdmin: (admin: Admin) => {
    dbCache.admins.push(admin);
    saveDB();
  },

  // Teachers
  getTeachers: () => dbCache.teachers,
  getTeacherById: (teacherId: string) => dbCache.teachers.find(t => t.teacherId.toUpperCase() === teacherId.toUpperCase()),
  getTeacherByEmail: (email: string) => dbCache.teachers.find(t => t.email.toLowerCase() === email.toLowerCase()),
  addTeacher: (teacher: Teacher) => {
    dbCache.teachers.push(teacher);
    saveDB();
    return teacher;
  },
  updateTeacher: (teacherId: string, updates: Partial<Omit<Teacher, 'teacherId' | 'createdAt'>>) => {
    const idx = dbCache.teachers.findIndex(t => t.teacherId.toUpperCase() === teacherId.toUpperCase());
    if (idx !== -1) {
      dbCache.teachers[idx] = {
        ...dbCache.teachers[idx],
        ...updates,
        updatedAt: new Date().toISOString()
      };
      saveDB();
      return dbCache.teachers[idx];
    }
    return null;
  },
  deleteTeacher: (teacherId: string) => {
    const cleanId = teacherId.toUpperCase();
    const lenBefore = dbCache.teachers.length;
    dbCache.teachers = dbCache.teachers.filter(t => t.teacherId.toUpperCase() !== cleanId);
    
    // Also unassign teacher from any class
    dbCache.classes.forEach(c => {
      if (c.teacherId && c.teacherId.toUpperCase() === cleanId) {
        c.teacherId = undefined;
        c.teacherName = undefined;
      }
    });

    if (dbCache.teachers.length !== lenBefore) {
      saveDB();
      return true;
    }
    return false;
  },

  // Classes Management (1 Class Teacher per Class Rule)
  getClasses: () => dbCache.classes,
  getClassById: (id: string) => dbCache.classes.find(c => c.id === id),
  getClassByDetails: (department: string, semester: string, section: string) => {
    return dbCache.classes.find(c =>
      c.department.toLowerCase() === department.toLowerCase() &&
      c.semester.toLowerCase() === semester.toLowerCase() &&
      c.section.toUpperCase() === section.toUpperCase()
    );
  },
  getTeacherForClass: (department: string, semester: string, section: string) => {
    const cls = dbCache.classes.find(c =>
      c.department.toLowerCase() === department.toLowerCase() &&
      c.semester.toLowerCase() === semester.toLowerCase() &&
      c.section.toUpperCase() === section.toUpperCase()
    );
    if (cls && cls.teacherId) {
      return dbCache.teachers.find(t => t.teacherId.toUpperCase() === cls.teacherId?.toUpperCase()) || null;
    }
    // Fallback: check teacher assignedClass
    return dbCache.teachers.find(t => 
      t.assignedClassDept?.toLowerCase() === department.toLowerCase() &&
      t.assignedClassSemester?.toLowerCase() === semester.toLowerCase() &&
      t.assignedClassSection?.toUpperCase() === section.toUpperCase()
    ) || null;
  },
  addClass: (cls: ClassRoom) => {
    dbCache.classes.push(cls);
    saveDB();
    return cls;
  },
  updateClass: (id: string, updates: Partial<ClassRoom>) => {
    const idx = dbCache.classes.findIndex(c => c.id === id);
    if (idx !== -1) {
      dbCache.classes[idx] = { ...dbCache.classes[idx], ...updates };
      saveDB();
      return dbCache.classes[idx];
    }
    return null;
  },
  deleteClass: (id: string) => {
    const lenBefore = dbCache.classes.length;
    const cls = dbCache.classes.find(c => c.id === id);
    if (cls && cls.teacherId) {
      // Clear teacher's assigned class
      const teacher = dbCache.teachers.find(t => t.teacherId.toUpperCase() === cls.teacherId?.toUpperCase());
      if (teacher) {
        teacher.assignedClass = undefined;
        teacher.assignedClassDept = undefined;
        teacher.assignedClassSemester = undefined;
        teacher.assignedClassSection = undefined;
      }
    }
    dbCache.classes = dbCache.classes.filter(c => c.id !== id);
    if (dbCache.classes.length !== lenBefore) {
      saveDB();
      return true;
    }
    return false;
  },
  assignClassTeacher: (classId: string, teacherId: string | null) => {
    const clsIdx = dbCache.classes.findIndex(c => c.id === classId);
    if (clsIdx === -1) return null;

    const targetClass = dbCache.classes[clsIdx];

    // If unassigning
    if (!teacherId) {
      if (targetClass.teacherId) {
        const oldTeacher = dbCache.teachers.find(t => t.teacherId.toUpperCase() === targetClass.teacherId?.toUpperCase());
        if (oldTeacher) {
          oldTeacher.assignedClass = undefined;
          oldTeacher.assignedClassDept = undefined;
          oldTeacher.assignedClassSemester = undefined;
          oldTeacher.assignedClassSection = undefined;
        }
      }
      targetClass.teacherId = undefined;
      targetClass.teacherName = undefined;
      saveDB();
      return targetClass;
    }

    const teacher = dbCache.teachers.find(t => t.teacherId.toUpperCase() === teacherId.toUpperCase());
    if (!teacher) return null;

    // Rule: Each class has only one teacher. If this teacher was assigned elsewhere, clear previous class
    dbCache.classes.forEach(c => {
      if (c.id !== classId && c.teacherId && c.teacherId.toUpperCase() === teacher.teacherId.toUpperCase()) {
        c.teacherId = undefined;
        c.teacherName = undefined;
      }
    });

    // If this class had a previous teacher, clear that teacher's assignment
    if (targetClass.teacherId && targetClass.teacherId.toUpperCase() !== teacher.teacherId.toUpperCase()) {
      const prevTeacher = dbCache.teachers.find(t => t.teacherId.toUpperCase() === targetClass.teacherId?.toUpperCase());
      if (prevTeacher) {
        prevTeacher.assignedClass = undefined;
        prevTeacher.assignedClassDept = undefined;
        prevTeacher.assignedClassSemester = undefined;
        prevTeacher.assignedClassSection = undefined;
      }
    }

    targetClass.teacherId = teacher.teacherId;
    targetClass.teacherName = teacher.name;

    teacher.assignedClass = targetClass.name;
    teacher.assignedClassDept = targetClass.department;
    teacher.assignedClassSemester = targetClass.semester;
    teacher.assignedClassSection = targetClass.section;

    saveDB();
    return targetClass;
  },

  // Students
  getStudents: () => dbCache.students,
  getStudentById: (studentId: string) => dbCache.students.find(s => s.studentId === studentId),
  getStudentByRollNo: (rollNo: string) => dbCache.students.find(s => s.rollNo.toUpperCase() === rollNo.toUpperCase()),
  getStudentsForTeacher: (teacherId: string) => {
    const teacher = dbCache.teachers.find(t => t.teacherId.toUpperCase() === teacherId.toUpperCase());
    if (!teacher) return [];

    // First check class allocation
    if (teacher.assignedClassDept && teacher.assignedClassSemester && teacher.assignedClassSection) {
      const matched = dbCache.students.filter(s =>
        s.department.toLowerCase() === teacher.assignedClassDept!.toLowerCase() &&
        s.semester.toLowerCase() === teacher.assignedClassSemester!.toLowerCase() &&
        s.section.toUpperCase() === teacher.assignedClassSection!.toUpperCase()
      );
      if (matched.length > 0) return matched;
    }

    // Fallback: match by teacher's department
    return dbCache.students.filter(s => s.department.toLowerCase() === teacher.department.toLowerCase());
  },
  addStudent: (student: Student) => {
    dbCache.students.push(student);
    saveDB();
    return student;
  },
  updateStudent: (studentId: string, updates: Partial<Omit<Student, 'studentId' | 'createdAt'>>) => {
    const idx = dbCache.students.findIndex(s => s.studentId === studentId);
    if (idx !== -1) {
      dbCache.students[idx] = {
        ...dbCache.students[idx],
        ...updates,
        updatedAt: new Date().toISOString()
      };
      saveDB();
      return dbCache.students[idx];
    }
    return null;
  },
  deleteStudent: (studentId: string) => {
    const lengthBefore = dbCache.students.length;
    dbCache.students = dbCache.students.filter(s => s.studentId !== studentId);
    // Also clear attendance for this student
    dbCache.attendance = dbCache.attendance.filter(a => a.studentId !== studentId);
    if (dbCache.students.length !== lengthBefore) {
      saveDB();
      return true;
    }
    return false;
  },
  clearAllStudents: () => {
    dbCache.students = [];
    dbCache.attendance = [];
    saveDB();
  },

  // Departments
  getDepartments: () => dbCache.departments,
  addDepartment: (dept: Department) => {
    dbCache.departments.push(dept);
    saveDB();
    return dept;
  },
  deleteDepartment: (id: string) => {
    dbCache.departments = dbCache.departments.filter(d => d.id !== id);
    saveDB();
    return true;
  },

  // Semesters
  getSemesters: () => dbCache.semesters,
  addSemester: (sem: Semester) => {
    dbCache.semesters.push(sem);
    saveDB();
    return sem;
  },
  deleteSemester: (id: string) => {
    dbCache.semesters = dbCache.semesters.filter(s => s.id !== id);
    saveDB();
    return true;
  },

  // Subjects
  getSubjects: () => dbCache.subjects,
  addSubject: (sub: Subject) => {
    dbCache.subjects.push(sub);
    saveDB();
    return sub;
  },
  updateSubject: (id: string, updates: Partial<Subject>) => {
    const idx = dbCache.subjects.findIndex(s => s.id === id);
    if (idx !== -1) {
      dbCache.subjects[idx] = { ...dbCache.subjects[idx], ...updates };
      saveDB();
      return dbCache.subjects[idx];
    }
    return null;
  },
  deleteSubject: (id: string) => {
    dbCache.subjects = dbCache.subjects.filter(s => s.id !== id);
    saveDB();
    return true;
  },

  // Sessions
  getSessions: () => dbCache.sessions,
  getSessionById: (sessionId: string) => dbCache.sessions.find(s => s.sessionId === sessionId),
  getActiveSessionForTeacher: (teacherId: string) => dbCache.sessions.find(s => s.teacherId === teacherId && s.status === 'active'),
  getActiveSessionForClass: (department: string, semester: string, subject: string) => {
    return dbCache.sessions.find(s => 
      s.status === 'active' &&
      s.department.toLowerCase() === department.toLowerCase() &&
      s.semester.toLowerCase() === semester.toLowerCase() &&
      s.subject.toLowerCase() === subject.toLowerCase()
    );
  },
  addSession: (session: Session) => {
    dbCache.sessions.push(session);
    saveDB();
    return session;
  },
  endSession: (sessionId: string, endTimeStr: string) => {
    const session = dbCache.sessions.find(s => s.sessionId === sessionId);
    if (session) {
      session.status = 'completed';
      session.endTime = endTimeStr;
      saveDB();
      return session;
    }
    return null;
  },

  // Attendance (Day-to-day & Sessions)
  getAttendance: () => dbCache.attendance,
  getAttendanceById: (attendanceId: string) => dbCache.attendance.find(a => a.attendanceId === attendanceId),
  getAttendanceForStudent: (studentId: string) => dbCache.attendance.filter(a => a.studentId === studentId),
  getAttendanceForStudentAndDate: (studentId: string, date: string) => {
    return dbCache.attendance.find(a => a.studentId === studentId && a.date === date);
  },
  getAttendanceForSession: (sessionId: string) => dbCache.attendance.filter(a => a.sessionId === sessionId),
  addAttendance: (attendance: Attendance) => {
    // Check if duplicate on same student and same date
    const existsIdx = dbCache.attendance.findIndex(a => 
      a.studentId === attendance.studentId && a.date === attendance.date
    );
    if (existsIdx !== -1) {
      // Update existing
      dbCache.attendance[existsIdx] = {
        ...dbCache.attendance[existsIdx],
        ...attendance,
        attendanceId: dbCache.attendance[existsIdx].attendanceId
      };
      saveDB();
      return dbCache.attendance[existsIdx];
    }
    dbCache.attendance.push(attendance);
    saveDB();
    return attendance;
  },
  addOrUpdateDailyAttendance: (record: Attendance) => {
    const idx = dbCache.attendance.findIndex(a => 
      a.studentId === record.studentId && a.date === record.date
    );
    if (idx !== -1) {
      dbCache.attendance[idx] = {
        ...dbCache.attendance[idx],
        ...record,
        attendanceId: dbCache.attendance[idx].attendanceId
      };
      saveDB();
      return dbCache.attendance[idx];
    } else {
      dbCache.attendance.push(record);
      saveDB();
      return record;
    }
  },
  updateAttendance: (attendanceId: string, updates: Partial<Attendance>) => {
    const idx = dbCache.attendance.findIndex(a => a.attendanceId === attendanceId);
    if (idx !== -1) {
      dbCache.attendance[idx] = {
        ...dbCache.attendance[idx],
        ...updates
      };
      saveDB();
      return dbCache.attendance[idx];
    }
    return null;
  },
  deleteAttendance: (attendanceId: string) => {
    const lengthBefore = dbCache.attendance.length;
    dbCache.attendance = dbCache.attendance.filter(a => a.attendanceId !== attendanceId);
    if (dbCache.attendance.length !== lengthBefore) {
      saveDB();
      return true;
    }
    return false;
  },
  clearAttendance: () => {
    dbCache.attendance = [];
    saveDB();
  },

  // Settings
  getSettings: () => dbCache.settings,
  updateSettings: (updates: Partial<Settings>) => {
    dbCache.settings = {
      ...dbCache.settings,
      ...updates
    };
    saveDB();
    return dbCache.settings;
  }
};

