import { Router, Request, Response } from 'express';
import { dbStore, Attendance } from '../core/db';
import { getISTDateString, getISTTimeString } from '../../utils/dateUtils';
import {
  hashPassword,
  verifyPassword,
  generateJWT,
  verifyJWT,
  generateRefreshToken,
  hashRefreshToken,
  setAuthCookies,
  clearAuthCookies,
  parseCookies,
  verifyCsrfForCookieMutation,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  REFRESH_COOKIE_NAME,
} from '../core/security';
import {
  authenticateAdmin,
  authenticateTeacher,
  authenticateStudent,
  authenticateAny,
  extractAccessToken,
  AuthenticatedRequest
} from '../core/authMiddleware';
import { studentService } from '../services/studentService';
import { attendanceService } from '../services/attendanceService';
import { dashboardService } from '../services/dashboardService';
import { reportService } from '../services/reportService';
import { recognizeStudent, extractFaceEmbedding } from '../recognition/recognitionService';
import chatbotRoutes from './chatbotRoutes';

const router = Router();

// ==========================================
// 1. AUTHENTICATION & PROFILE APIs
// ==========================================

/**
 * POST /teacher/register & /teachers/register
 * Public Faculty / Teacher Account Self-Registration
 */
const handleTeacherRegister = async (req: any, res: Response) => {
  const { 
    name, 
    teacherId, 
    email, 
    phone, 
    phoneNumber, 
    department, 
    designation, 
    assignedSubjects, 
    password, 
    confirmPassword 
  } = req.body;

  if (!name || !teacherId || !email || !department || !password) {
    return res.status(400).json({ error: 'Full Name, Teacher ID, Email, Department, and Password are required.' });
  }

  if (confirmPassword && password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const cleanTeacherId = teacherId.toUpperCase().trim();
  const cleanEmail = email.toLowerCase().trim();

  const existing = dbStore.getTeacherById(cleanTeacherId) || dbStore.getTeacherByEmail(cleanEmail);
  if (existing) {
    return res.status(400).json({ error: `A teacher with ID "${cleanTeacherId}" or Email "${cleanEmail}" is already registered.` });
  }

  const subjectsList = Array.isArray(assignedSubjects)
    ? assignedSubjects
    : (typeof assignedSubjects === 'string' ? assignedSubjects.split(',').map((s: string) => s.trim()).filter(Boolean) : []);

  const newTeacher = dbStore.addTeacher({
    teacherId: cleanTeacherId,
    name: name.trim(),
    email: cleanEmail,
    phone: (phone || phoneNumber || '').trim(),
    department: department.trim(),
    designation: (designation || 'Assistant Professor').trim(),
    assignedSubjects: subjectsList,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });

  const { passwordHash, ...safeTeacher } = newTeacher;
  res.status(201).json({ message: 'Teacher registered successfully', teacher: safeTeacher });
};

router.post('/teacher/register', handleTeacherRegister);
router.post('/teachers/register', handleTeacherRegister);

/**
 * POST /students/register
 */
router.post('/students/register', async (req, res) => {
  const { name, rollNo, email, department, semester, section, password, confirmPassword, photoURL } = req.body;

  if (!name || !rollNo || !department || !photoURL) {
    return res.status(400).json({ error: 'Name, Roll Number, Department, and Photo are required.' });
  }

  if (password && confirmPassword && password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const result = await studentService.registerStudent({
    name,
    rollNo,
    email,
    department,
    semester: semester || 'Semester 4',
    section: section || 'A',
    password: password || 'student123',
    photoURL
  });

  if ('error' in result) {
    return res.status(400).json({ error: result.error });
  }

  res.status(201).json({ message: 'Student registered successfully', student: result });
});

function buildAuthSubjectData(role: 'Admin' | 'Teacher' | 'Student', subjectId: string) {
  if (role === 'Admin') {
    const admin = dbStore.getAdminById(subjectId);
    if (!admin) return null;
    return {
      jwtPayload: { uid: admin.uid, email: admin.email, name: admin.name, role: 'Admin' as const },
      user: { uid: admin.uid, email: admin.email, name: admin.name, role: 'Admin' as const }
    };
  }
  if (role === 'Teacher') {
    const teacher = dbStore.getTeacherById(subjectId);
    if (!teacher) return null;
    return {
      jwtPayload: {
        teacherId: teacher.teacherId,
        name: teacher.name,
        email: teacher.email,
        role: 'Teacher' as const
      },
      user: {
        teacherId: teacher.teacherId,
        name: teacher.name,
        email: teacher.email,
        phone: teacher.phone,
        department: teacher.department,
        designation: teacher.designation,
        assignedSubjects: teacher.assignedSubjects || [],
        role: 'Teacher' as const
      }
    };
  }
  const student = dbStore.getStudentById(subjectId);
  if (!student) return null;
  return {
    jwtPayload: {
      studentId: student.studentId,
      name: student.name,
      rollNo: student.rollNo,
      role: 'Student' as const
    },
    user: {
      studentId: student.studentId,
      name: student.name,
      rollNo: student.rollNo,
      department: student.department,
      semester: student.semester || 'Semester 4',
      section: student.section || 'A',
      email: student.email || `${student.rollNo.toLowerCase()}@student.university.edu`,
      photoURL: student.photoURL,
      role: 'Student' as const
    }
  };
}

function issueSessionForSubject(
  req: Request,
  res: Response,
  role: 'Admin' | 'Teacher' | 'Student',
  subjectId: string,
  rotateFromTokenHash?: string
) {
  const subjectData = buildAuthSubjectData(role, subjectId);
  if (!subjectData) return null;

  const refreshToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(refreshToken);
  const now = Date.now();
  const expiresAt = new Date(now + REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString();

  let sessionId = `SES_${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
  if (rotateFromTokenHash) {
    const rotated = dbStore.rotateAuthSessionToken(rotateFromTokenHash, newTokenHash, expiresAt);
    if (rotated) {
      sessionId = rotated.sessionId;
    } else {
      dbStore.createAuthSession({
        sessionId,
        tokenHash: newTokenHash,
        role,
        subjectId,
        createdAt: new Date(now).toISOString(),
        expiresAt
      });
    }
  } else {
    dbStore.createAuthSession({
      sessionId,
      tokenHash: newTokenHash,
      role,
      subjectId,
      createdAt: new Date(now).toISOString(),
      expiresAt
    });
  }

  const accessToken = generateJWT({ ...subjectData.jwtPayload, sid: sessionId }, ACCESS_TOKEN_TTL_SECONDS);
  setAuthCookies(req, res, accessToken, refreshToken);
  return { token: accessToken, user: subjectData.user };
}

/**
 * POST /students/login
 */
router.post('/students/login', (req, res) => {
  const { rollNo, password } = req.body;

  if (!rollNo || !password) {
    return res.status(400).json({ error: 'Roll number and password are required.' });
  }

  const student = dbStore.getStudentByRollNo(rollNo);
  if (!student || !verifyPassword(password, student.passwordHash)) {
    return res.status(401).json({ error: 'Invalid Roll Number or Password.' });
  }

  const session = issueSessionForSubject(req, res, 'Student', student.studentId);
  if (!session) {
    return res.status(500).json({ error: 'Failed to create session.' });
  }
  res.json(session);
});

/**
 * POST /teacher/login
 * Sign in using Teacher ID and Password directly. No biometrics.
 */
router.post('/teacher/login', (req, res) => {
  const { teacherId, password } = req.body;

  if (!teacherId || !password) {
    return res.status(400).json({ error: 'Teacher ID / Email and password are required.' });
  }

  const teacher = dbStore.getTeacherById(teacherId) || dbStore.getTeacherByEmail(teacherId);
  if (!teacher || !verifyPassword(password, teacher.passwordHash)) {
    return res.status(401).json({ error: 'Invalid Teacher ID or Password.' });
  }

  const session = issueSessionForSubject(req, res, 'Teacher', teacher.teacherId);
  if (!session) {
    return res.status(500).json({ error: 'Failed to create session.' });
  }
  res.json(session);
});

/**
 * POST /teacher/verify-credentials (alias for login)
 */
router.post('/teacher/verify-credentials', (req, res) => {
  const { teacherId, password } = req.body;

  if (!teacherId || !password) {
    return res.status(400).json({ error: 'Teacher ID / Email and password are required.' });
  }

  const teacher = dbStore.getTeacherById(teacherId) || dbStore.getTeacherByEmail(teacherId);
  if (!teacher || !verifyPassword(password, teacher.passwordHash)) {
    return res.status(401).json({ error: 'Invalid Teacher ID or Password.' });
  }

  const session = issueSessionForSubject(req, res, 'Teacher', teacher.teacherId);
  if (!session) {
    return res.status(500).json({ error: 'Failed to create session.' });
  }

  res.json({
    success: true,
    ...session
  });
});

/**
 * POST /admin/login
 */
router.post('/admin/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const admin = dbStore.getAdminByEmail(email);
  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return res.status(401).json({ error: 'Invalid Admin Email or Password.' });
  }

  const session = issueSessionForSubject(req, res, 'Admin', admin.uid);
  if (!session) {
    return res.status(500).json({ error: 'Failed to create session.' });
  }
  res.json(session);
});

/**
 * GET /auth/session
 * Validates active access cookie/token or automatically restores session from HttpOnly refresh cookie
 */
router.get('/auth/session', (req, res) => {
  const { token: accessToken } = extractAccessToken(req);
  if (accessToken) {
    const payload = verifyJWT(accessToken);
    const sessionStillActive = !payload?.sid || Boolean(dbStore.findAuthSessionById(payload.sid));
    if (payload && sessionStillActive) {
      const role: 'Admin' | 'Teacher' | 'Student' | null =
        payload.role === 'Admin' && payload.uid
          ? 'Admin'
          : payload.role === 'Teacher' && payload.teacherId
          ? 'Teacher'
          : payload.studentId
          ? 'Student'
          : null;
      const subjectId =
        role === 'Admin'
          ? payload.uid
          : role === 'Teacher'
          ? payload.teacherId
          : payload.studentId;

      if (role && subjectId) {
        const subjectData = buildAuthSubjectData(role, subjectId);
        if (subjectData) {
          return res.json({
            authenticated: true,
            token: accessToken,
            user: subjectData.user
          });
        }
      }
    }
  }

  const cookies = parseCookies(req.headers.cookie);
  const rawRefresh = cookies[REFRESH_COOKIE_NAME];
  if (rawRefresh) {
    const tokenHash = hashRefreshToken(rawRefresh);
    const savedSession = dbStore.findAuthSessionByTokenHash(tokenHash);
    if (savedSession) {
      const rotated = issueSessionForSubject(req, res, savedSession.role, savedSession.subjectId, tokenHash);
      if (rotated) {
        return res.json({
          authenticated: true,
          ...rotated
        });
      }
      dbStore.deleteAuthSessionByTokenHash(tokenHash);
    }
  }

  if (req.headers.cookie) {
    clearAuthCookies(req, res);
  }
  return res.status(401).json({ authenticated: false, error: 'No active authenticated session.' });
});

/**
 * POST /auth/refresh
 * Rotates HttpOnly refresh token cookie and issues a new short-lived access JWT
 */
router.post('/auth/refresh', (req, res) => {
  if (!verifyCsrfForCookieMutation(req)) {
    return res.status(403).json({ error: 'Cross-site request validation failed.' });
  }

  const cookies = parseCookies(req.headers.cookie);
  const rawRefresh = cookies[REFRESH_COOKIE_NAME];
  if (!rawRefresh) {
    clearAuthCookies(req, res);
    return res.status(401).json({ error: 'Refresh token missing. Please sign in again.' });
  }

  const tokenHash = hashRefreshToken(rawRefresh);
  const savedSession = dbStore.findAuthSessionByTokenHash(tokenHash);
  if (!savedSession) {
    clearAuthCookies(req, res);
    return res.status(401).json({ error: 'Refresh session invalid or expired. Please sign in again.' });
  }

  const rotated = issueSessionForSubject(req, res, savedSession.role, savedSession.subjectId, tokenHash);
  if (!rotated) {
    dbStore.deleteAuthSessionByTokenHash(tokenHash);
    clearAuthCookies(req, res);
    return res.status(401).json({ error: 'User account no longer exists.' });
  }

  return res.json(rotated);
});

/**
 * POST /auth/logout
 * Revokes refresh session and clears HttpOnly auth cookies
 */
router.post('/auth/logout', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  if (Object.keys(cookies).length > 0 && !verifyCsrfForCookieMutation(req)) {
    return res.status(403).json({ error: 'Cross-site request validation failed.' });
  }

  const rawRefresh = cookies[REFRESH_COOKIE_NAME];
  if (rawRefresh) {
    dbStore.deleteAuthSessionByTokenHash(hashRefreshToken(rawRefresh));
  }

  clearAuthCookies(req, res);
  return res.json({ success: true, message: 'Logged out successfully.' });
});

/**
 * Profile retrieval routes
 */
router.get('/student/me', authenticateStudent, (req: AuthenticatedRequest, res) => {
  if (!req.student) return res.status(401).json({ error: 'Unauthorized' });
  const profile = dbStore.getStudentById(req.student.studentId);
  if (!profile) return res.status(404).json({ error: 'Profile not found' });
  const { passwordHash, embedding, ...rest } = profile;
  res.json(rest);
});

router.get('/teacher/me', authenticateTeacher, (req: AuthenticatedRequest, res) => {
  if (!req.teacher) return res.status(401).json({ error: 'Unauthorized' });
  const teacher = dbStore.getTeacherById(req.teacher.teacherId);
  if (!teacher) return res.status(404).json({ error: 'Teacher not found' });
  const { passwordHash, ...rest } = teacher;
  res.json(rest);
});

router.get('/admin/me', authenticateAdmin, (req: AuthenticatedRequest, res) => {
  if (!req.admin) return res.status(401).json({ error: 'Unauthorized' });
  res.json(req.admin);
});

/**
 * Password change routes
 */
router.put('/student/password', authenticateStudent, (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'New password and confirm password do not match.' });
  }

  const student = dbStore.getStudentById(req.student!.studentId);
  if (!student || !verifyPassword(currentPassword, student.passwordHash)) {
    return res.status(401).json({ error: 'Incorrect current password.' });
  }

  dbStore.updateStudent(student.studentId, { passwordHash: hashPassword(newPassword) });
  res.json({ message: 'Password changed successfully.' });
});

router.put('/teacher/password', authenticateTeacher, (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current and new passwords are required.' });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  const teacher = dbStore.getTeacherById(req.teacher!.teacherId);
  if (!teacher || !verifyPassword(currentPassword, teacher.passwordHash)) {
    return res.status(401).json({ error: 'Incorrect current password.' });
  }

  dbStore.updateTeacher(teacher.teacherId, { passwordHash: hashPassword(newPassword) });
  res.json({ message: 'Teacher password updated successfully.' });
});

// ==========================================
// 2. TEACHER CLASS & SESSION APIs
// ==========================================

/**
 * GET /teacher/class-students
 * Retrieve all students belonging to the teacher's assigned class with their today / specific date attendance status
 */
router.get('/teacher/class-students', authenticateTeacher, (req: AuthenticatedRequest, res) => {
  const teacherId = req.teacher!.teacherId;
  const targetDate = (req.query.date as string) || getISTDateString();
  const students = dbStore.getStudentsForTeacher(teacherId);
  const allAttendance = dbStore.getAttendance();

  const studentsWithStatus = students.map(student => {
    const attRecord = allAttendance.find(a => a.studentId === student.studentId && a.date === targetDate);
    const totalStudentAttendance = allAttendance.filter(a => a.studentId === student.studentId && a.status === 'Present').length;
    const distinctDates = new Set(allAttendance.map(a => a.date)).size || 1;
    const attendancePct = Math.min(100, Math.round((totalStudentAttendance / distinctDates) * 100));

    return {
      studentId: student.studentId,
      name: student.name,
      rollNo: student.rollNo,
      department: student.department,
      semester: student.semester || 'Semester 4',
      section: student.section || 'A',
      email: student.email,
      photoURL: student.photoURL,
      status: attRecord ? attRecord.status : 'Not Marked',
      time: attRecord ? attRecord.time : null,
      confidence: attRecord ? attRecord.confidence : null,
      verifiedBy: attRecord ? attRecord.verifiedBy : null,
      overallPercentage: attendancePct,
      classesAttended: totalStudentAttendance
    };
  });

  res.json({
    date: targetDate,
    totalStudents: students.length,
    students: studentsWithStatus
  });
});

/**
 * POST /teacher/attendance/save-daily-sheet
 * Save/Update attendance records for the class sheet on a specific date (one record per student per day)
 */
router.post('/teacher/attendance/save-daily-sheet', authenticateTeacher, (req: AuthenticatedRequest, res) => {
  const { date, records } = req.body;
  const teacher = dbStore.getTeacherById(req.teacher!.teacherId);
  if (!teacher) return res.status(404).json({ error: 'Teacher profile not found.' });

  const targetDate = date || getISTDateString();
  const timeStr = getISTTimeString();

  if (!records || !Array.isArray(records)) {
    return res.status(400).json({ error: 'Records array is required.' });
  }

  let savedCount = 0;
  for (const item of records) {
    if (!item.studentId || !item.status) continue;
    const student = dbStore.getStudentById(item.studentId);
    if (!student) continue;

    const attRecord: Attendance = {
      attendanceId: `ATT_${Math.random().toString(36).substring(2, 9).toUpperCase()}`,
      studentId: student.studentId,
      studentName: student.name,
      rollNo: student.rollNo,
      subject: teacher.assignedSubjects?.[0] || 'Daily Attendance',
      department: student.department,
      semester: student.semester || 'Semester 4',
      section: student.section || 'A',
      teacherId: teacher.teacherId,
      teacherName: teacher.name,
      class: teacher.assignedClass || `${student.department} - ${student.semester || 'Semester 4'} (${student.section || 'A'})`,
      date: targetDate,
      time: item.time || timeStr,
      status: item.status === 'Present' ? 'Present' : 'Absent',
      confidence: item.status === 'Present' ? 100 : 0,
      verifiedBy: item.verifiedBy || 'teacher_sheet',
      createdAt: new Date().toISOString()
    };

    dbStore.addOrUpdateDailyAttendance(attRecord);
    savedCount++;
  }

  res.json({
    success: true,
    message: `Attendance sheet for ${targetDate} saved successfully (${savedCount} students updated).`,
    date: targetDate,
    savedCount
  });
});

/**
 * POST /teacher/session/create
 * Start a new class attendance session
 */
router.post('/teacher/session/create', authenticateTeacher, (req: AuthenticatedRequest, res) => {
  const { department, semester, subject, section } = req.body;

  if (!department || !semester || !subject) {
    return res.status(400).json({ error: 'Department, Semester, and Subject are required to start a session.' });
  }

  const teacher = req.teacher!;
  const teacherRec = dbStore.getTeacherById(teacher.teacherId) || teacher;

  // Access Rule: Teachers can only access their assigned department and subjects
  if (teacherRec.department && department.trim().toLowerCase() !== teacherRec.department.trim().toLowerCase()) {
    return res.status(403).json({
      error: `Access Denied: You are restricted to your assigned department (${teacherRec.department}).`
    });
  }

  if (teacherRec.assignedSubjects && teacherRec.assignedSubjects.length > 0) {
    const isAssigned = teacherRec.assignedSubjects.some(
      (s: string) => s.trim().toLowerCase() === subject.trim().toLowerCase()
    );
    if (!isAssigned) {
      return res.status(403).json({
        error: `Access Denied: Subject "${subject}" is not in your assigned curriculum (${teacherRec.assignedSubjects.join(', ')}).`
      });
    }
  }

  // End any currently active session for this teacher
  const existingActive = dbStore.getActiveSessionForTeacher(teacher.teacherId);
  if (existingActive) {
    dbStore.endSession(existingActive.sessionId, getISTTimeString());
  }

  const now = new Date();
  const sessionId = `SESS_${Math.random().toString(36).substring(2, 9).toUpperCase()}`;

  const session = dbStore.addSession({
    sessionId,
    teacherId: teacher.teacherId,
    teacherName: teacher.name,
    department,
    semester,
    subject,
    section: section || 'A',
    date: getISTDateString(now),
    startTime: getISTTimeString(now),
    status: 'active',
    createdAt: now.toISOString()
  });

  res.status(201).json({
    message: `Attendance session opened for ${subject} (${department}, ${semester}).`,
    session
  });
});

/**
 * POST /teacher/session/end
 * Close an active attendance session
 */
router.post('/teacher/session/end', authenticateTeacher, (req: AuthenticatedRequest, res) => {
  const { sessionId } = req.body;
  const teacherId = req.teacher!.teacherId;

  const session = sessionId 
    ? dbStore.getSessionById(sessionId)
    : dbStore.getActiveSessionForTeacher(teacherId);

  if (!session) {
    return res.status(404).json({ error: 'No active session found to terminate.' });
  }

  const ended = dbStore.endSession(session.sessionId, getISTTimeString());
  res.json({
    message: `Class session for ${session.subject} closed. Final attendance records locked.`,
    session: ended
  });
});

/**
 * GET /teacher/session/active
 */
router.get('/teacher/session/active', authenticateTeacher, (req: AuthenticatedRequest, res) => {
  const teacherId = req.teacher!.teacherId;
  const activeSession = dbStore.getActiveSessionForTeacher(teacherId);
  res.json({ activeSession: activeSession || null });
});

/**
 * GET /teacher/dashboard
 */
router.get('/teacher/dashboard', authenticateTeacher, (req: AuthenticatedRequest, res) => {
  const data = dashboardService.getTeacherDashboard(req.teacher!.teacherId);
  res.json(data);
});

// ==========================================
// 3. BIOMETRIC & MANUAL ATTENDANCE APIs
// ==========================================

let globalScannerActive = true;

router.post('/attendance/start', authenticateAny, (req, res) => {
  globalScannerActive = true;
  res.json({ status: 'active', message: 'Biometric Attendance Scanning window opened.' });
});

router.post('/attendance/stop', authenticateAny, (req, res) => {
  globalScannerActive = false;
  res.json({ status: 'inactive', message: 'Biometric Attendance Scanning window paused.' });
});

router.get('/attendance/scanner-status', (req, res) => {
  res.json({ active: globalScannerActive });
});

/**
 * POST /attendance/scan
 * Real-time biometric face match & record attendance
 */
router.post('/attendance/scan', async (req, res) => {
  if (!globalScannerActive) {
    return res.status(400).json({ error: 'The biometric scanner is currently paused.' });
  }

  const { photo, sessionId, department, semester, subject } = req.body;
  if (!photo) {
    return res.status(400).json({ error: 'No camera capture frame provided for biometric analysis.' });
  }

  // 1. Filter candidates by active session if provided
  let filter: any = {};
  if (sessionId) {
    const session = dbStore.getSessionById(sessionId);
    if (session) {
      filter.department = session.department;
      filter.semester = session.semester;
    }
  } else if (department || semester) {
    filter.department = department;
    filter.semester = semester;
  }

  // 2. Perform Biometric Feature Matching
  const matchResult = await recognizeStudent(photo, filter);
  if (!matchResult.studentId) {
    return res.status(400).json({
      error: 'Student not registered.',
      confidence: matchResult.confidence,
      reason: 'Student not registered. Biometric landmarks do not match any enrolled student in this class session. Please register first.'
    });
  }

  // 3. Verify confidence threshold
  const settings = dbStore.getSettings();
  const minThreshold = settings.recognitionThreshold || 0.65;
  if (matchResult.confidence < minThreshold) {
    return res.status(400).json({
      error: 'Student not registered.',
      confidence: matchResult.confidence,
      reason: 'Student not registered. The image provided does not match any registered student profile.'
    });
  }

  // 4. Mark Attendance
  const markRes = await attendanceService.markAttendance(matchResult.studentId, matchResult.confidence, {
    sessionId,
    subject,
    verifiedBy: 'face_recognition'
  });

  const student = dbStore.getStudentById(matchResult.studentId);

  // If already marked, return 200 with alreadyMarked flag and student info so the user sees the recognized face
  if (!markRes.success) {
    return res.json({
      message: 'Attendance is already marked.',
      alreadyMarked: true,
      student: {
        studentId: student?.studentId,
        name: student?.name,
        rollNo: student?.rollNo,
        department: student?.department,
        semester: student?.semester,
        section: student?.section,
        photoURL: student?.photoURL
      },
      confidence: matchResult.confidence,
      time: markRes.data?.time || getISTTimeString(),
      date: markRes.data?.date || getISTDateString(),
      subject: markRes.data?.subject || subject || 'General Class',
      reason: matchResult.reason,
      source: matchResult.source
    });
  }

  res.json({
    message: markRes.message,
    alreadyMarked: false,
    student: {
      studentId: student?.studentId,
      name: student?.name,
      rollNo: student?.rollNo,
      department: student?.department,
      semester: student?.semester,
      section: student?.section,
      photoURL: student?.photoURL
    },
    confidence: matchResult.confidence,
    time: markRes.data?.time,
    date: markRes.data?.date,
    subject: markRes.data?.subject,
    reason: matchResult.reason,
    source: matchResult.source
  });
});

/**
 * POST /attendance/manual
 * Manual attendance override (by Teacher or Admin)
 */
router.post('/attendance/manual', authenticateAny, async (req: AuthenticatedRequest, res) => {
  const { studentId, sessionId, subject, status, date } = req.body;

  if (!studentId || !status) {
    return res.status(400).json({ error: 'Student ID and attendance status (Present/Absent) are required.' });
  }

  const teacherId = req.teacher?.teacherId;
  const result = await attendanceService.manualAttendanceOverride({
    studentId,
    sessionId,
    subject: subject || 'General Class',
    status,
    date,
    teacherId
  });

  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  res.json(result);
});

router.get('/attendance/today', authenticateAny, (req, res) => {
  const { department, subject, sessionId } = req.query as any;
  const records = attendanceService.getTodayAttendance({ department, subject, sessionId });
  res.json(records);
});

router.get('/attendance/history', authenticateAny, (req, res) => {
  const { studentId, teacherId, subject, department } = req.query as any;
  const records = attendanceService.getAttendanceHistory({ studentId, teacherId, subject, department });
  res.json(records);
});

router.delete('/attendance/clear', authenticateAdmin, (req, res) => {
  attendanceService.clearAllAttendance();
  res.json({ message: 'All attendance logs cleared successfully.' });
});

router.delete('/attendance/:id', authenticateAny, (req, res) => {
  const success = attendanceService.deleteAttendance(req.params.id);
  if (!success) return res.status(404).json({ error: 'Attendance record not found.' });
  res.json({ message: 'Attendance record deleted.' });
});

// ==========================================
// 4. STUDENT & ADMIN DASHBOARD APIs
// ==========================================

router.get('/student/dashboard', authenticateStudent, (req: AuthenticatedRequest, res) => {
  if (!req.student) return res.status(401).json({ error: 'Unauthorized' });
  const month = req.query.month as string | undefined;
  const data = dashboardService.getStudentDashboard(req.student.studentId, month);
  res.json(data);
});

router.get('/admin/dashboard', authenticateAdmin, (req, res) => {
  const data = dashboardService.getAdminDashboard();
  res.json(data);
});

// ==========================================
// 5. CSV EXPORT & REPORTING APIs
// ==========================================

/**
 * GET /reports/daily
 * Daily Attendance records across all students for a selected date
 */
router.get('/reports/daily', authenticateAny, (req, res) => {
  const date = (req.query.date as string) || getISTDateString();
  const data = reportService.getDailyReportData(date);
  res.json(data);
});

/**
 * GET /reports/weekly
 * Weekly Attendance summary over the last 7 days
 */
router.get('/reports/weekly', authenticateAny, (req, res) => {
  const data = reportService.getWeeklyReportData();
  res.json(data);
});

/**
 * GET /reports/monthly
 * Monthly Attendance summary for a selected YYYY-MM
 */
router.get('/reports/monthly', authenticateAny, (req, res) => {
  const month = (req.query.month as string) || getISTDateString().substring(0, 7);
  const data = reportService.getMonthlyReportData(month);
  res.json(data);
});

/**
 * GET /reports/department
 * Department-wise overall attendance statistics
 */
router.get('/reports/department', authenticateAny, (req, res) => {
  const data = reportService.getDepartmentReportData();
  res.json(data);
});

/**
 * GET /student/export-attendance
 * Student personal attendance CSV
 */
router.get('/student/export-attendance', authenticateStudent, (req: AuthenticatedRequest, res) => {
  const studentId = req.student!.studentId;
  const csv = reportService.generateStudentReport(studentId);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="personal-attendance-${req.student!.rollNo}-${getISTDateString()}.csv"`);
  res.status(200).send(csv);
});

/**
 * GET /reports/export
 * Admin / Teacher multi-format CSV exports
 */
router.get('/reports/export', authenticateAny, (req, res) => {
  const type = (req.query.type as string) || 'daily';
  const targetDate = req.query.date as string;
  const month = req.query.month as string;
  const department = req.query.department as string;
  const sessionId = req.query.sessionId as string;

  let csvContent = '';
  let filename = `attendance-report-${type}-${getISTDateString()}.csv`;

  if (type === 'daily') {
    csvContent = reportService.generateDailyReport(targetDate);
    if (targetDate) filename = `attendance-report-daily-${targetDate}.csv`;
  } else if (type === 'weekly') {
    csvContent = reportService.generateWeeklyReport();
    filename = `attendance-report-weekly-${getISTDateString()}.csv`;
  } else if (type === 'monthly') {
    csvContent = reportService.generateMonthlyReport(month);
    if (month) filename = `attendance-report-monthly-${month}.csv`;
  } else if (type === 'department') {
    csvContent = reportService.generateDepartmentReport(department);
    filename = `attendance-report-department-${getISTDateString()}.csv`;
  } else if (type === 'session' && sessionId) {
    csvContent = reportService.generateSessionReport(sessionId);
    filename = `session-attendance-${sessionId}-${getISTDateString()}.csv`;
  } else {
    csvContent = reportService.generateDailyReport();
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csvContent);
});

// ==========================================
// 6. METADATA & MANAGEMENT APIs
// ==========================================

// Students
router.get('/students', authenticateAny, (req, res) => {
  const { department, semester } = req.query as any;
  const list = studentService.getAllStudents({ department, semester });
  res.json(list);
});

router.post('/students', authenticateAdmin, async (req, res) => {
  const result = await studentService.registerStudent(req.body);
  if ('error' in result) return res.status(400).json({ error: result.error });
  res.status(201).json(result);
});

router.put('/students/:id', authenticateAdmin, (req, res) => {
  const updated = studentService.updateStudent(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Student not found.' });
  const { passwordHash, embedding, ...rest } = updated;
  res.json(rest);
});

router.delete('/students/:id', authenticateAdmin, (req, res) => {
  const ok = studentService.deleteStudent(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Student not found.' });
  res.json({ message: 'Student and attendance records deleted.' });
});

// Teachers (Faculty Management - Admin Only)
router.get('/teachers', authenticateAdmin, (req, res) => {
  const list = dbStore.getTeachers().map(({ passwordHash, ...rest }) => rest);
  res.json(list);
});

router.post('/teachers', authenticateAdmin, (req, res) => {
  const { teacherId, name, email, phone, phoneNumber, department, designation, assignedSubjects, password } = req.body;
  if (!teacherId || !name || !email || !department) {
    return res.status(400).json({ error: 'Teacher ID, Name, Email, and Department are required.' });
  }

  const existing = dbStore.getTeacherById(teacherId) || dbStore.getTeacherByEmail(email);
  if (existing) {
    return res.status(400).json({ error: `Teacher with ID ${teacherId} or email ${email} already exists.` });
  }

  const subjectsList = Array.isArray(assignedSubjects) 
    ? assignedSubjects 
    : (typeof assignedSubjects === 'string' ? assignedSubjects.split(',').map((s: string) => s.trim()).filter(Boolean) : []);

  const newTeacher = dbStore.addTeacher({
    teacherId: teacherId.toUpperCase().trim(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: (phone || phoneNumber || '').trim(),
    department: department.trim(),
    designation: (designation || 'Assistant Professor').trim(),
    assignedSubjects: subjectsList,
    passwordHash: hashPassword(password || 'teacher123'),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });

  const { passwordHash, ...rest } = newTeacher;
  res.status(201).json(rest);
});

router.put('/teachers/:id', authenticateAdmin, (req, res) => {
  const { password, assignedSubjects, phone, phoneNumber, designation, ...rest } = req.body;
  const updates: any = { ...rest };
  
  if (password) {
    updates.passwordHash = hashPassword(password);
  }

  if (phone !== undefined || phoneNumber !== undefined) {
    updates.phone = (phone || phoneNumber || '').trim();
  }

  if (designation !== undefined) {
    updates.designation = designation.trim();
  }

  if (assignedSubjects !== undefined) {
    updates.assignedSubjects = Array.isArray(assignedSubjects)
      ? assignedSubjects
      : (typeof assignedSubjects === 'string' ? assignedSubjects.split(',').map((s: string) => s.trim()).filter(Boolean) : []);
  }

  const updated = dbStore.updateTeacher(req.params.id, updates);
  if (!updated) return res.status(404).json({ error: 'Teacher not found.' });
  const { passwordHash, ...safe } = updated;
  res.json(safe);
});

router.delete('/teachers/:id', authenticateAdmin, (req, res) => {
  const ok = dbStore.deleteTeacher(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Teacher not found.' });
  res.json({ message: 'Teacher removed successfully.' });
});

// Departments, Semesters, Subjects & Classes
router.get('/classes', authenticateAny, (req, res) => {
  const classes = dbStore.getClasses();
  const students = dbStore.getStudents();
  const teachers = dbStore.getTeachers();

  const formatted = classes.map(c => {
    const studentCount = students.filter(s => 
      s.department.toLowerCase() === c.department.toLowerCase() &&
      s.semester.toLowerCase() === c.semester.toLowerCase() &&
      s.section.toUpperCase() === c.section.toUpperCase()
    ).length;
    const teacher = c.teacherId ? teachers.find(t => t.teacherId === c.teacherId) : null;
    return {
      ...c,
      studentCount,
      teacherName: teacher ? teacher.name : (c.teacherName || 'Not Assigned'),
      teacherEmail: teacher ? teacher.email : undefined
    };
  });

  res.json(formatted);
});

router.post('/classes', authenticateAdmin, (req, res) => {
  const { name, department, semester, section, teacherId } = req.body;
  if (!department || !semester || !section) {
    return res.status(400).json({ error: 'Department, semester, and section are required.' });
  }

  const className = name || `${department} - ${semester} (${section})`;
  const newClass = dbStore.addClass({
    id: `cls_${Math.random().toString(36).substring(2, 7)}`,
    name: className,
    department: department.trim(),
    semester: semester.trim(),
    section: section.trim().toUpperCase(),
    teacherId: teacherId || undefined,
    teacherName: teacherId ? dbStore.getTeacherById(teacherId)?.name : undefined,
    createdAt: new Date().toISOString()
  });

  if (teacherId) {
    dbStore.assignClassTeacher(newClass.id, teacherId);
  }

  res.status(201).json(newClass);
});

router.put('/classes/:id/assign-teacher', authenticateAdmin, (req, res) => {
  const { teacherId } = req.body;
  if (!teacherId) {
    return res.status(400).json({ error: 'teacherId is required to assign teacher.' });
  }

  const updated = dbStore.assignClassTeacher(req.params.id, teacherId);
  if (!updated) {
    return res.status(404).json({ error: 'Class or teacher not found.' });
  }

  res.json({ message: 'Class teacher assigned successfully.', class: updated });
});

router.delete('/classes/:id', authenticateAdmin, (req, res) => {
  const ok = dbStore.deleteClass(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Class not found.' });
  res.json({ message: 'Class deleted successfully.' });
});

router.get('/departments', (req, res) => {
  res.json(dbStore.getDepartments());
});

router.post('/departments', authenticateAdmin, (req, res) => {
  const { name, code } = req.body;
  if (!name || !code) return res.status(400).json({ error: 'Department name and code are required.' });
  const dept = dbStore.addDepartment({
    id: `dept_${Math.random().toString(36).substring(2, 7)}`,
    name: name.trim(),
    code: code.trim().toUpperCase()
  });
  res.status(201).json(dept);
});

router.delete('/departments/:id', authenticateAdmin, (req, res) => {
  dbStore.deleteDepartment(req.params.id);
  res.json({ message: 'Department removed.' });
});

router.get('/semesters', (req, res) => {
  res.json(dbStore.getSemesters());
});

router.get('/subjects', (req, res) => {
  res.json(dbStore.getSubjects());
});

router.post('/subjects', authenticateAdmin, (req, res) => {
  const { name, code, department, semester } = req.body;
  if (!name || !code || !department) return res.status(400).json({ error: 'Name, code, and department required.' });
  const sub = dbStore.addSubject({
    id: `sub_${Math.random().toString(36).substring(2, 7)}`,
    name: name.trim(),
    code: code.trim().toUpperCase(),
    department: department.trim(),
    semester: semester || 'Semester 4'
  });
  res.status(201).json(sub);
});

router.delete('/subjects/:id', authenticateAdmin, (req, res) => {
  dbStore.deleteSubject(req.params.id);
  res.json({ message: 'Subject removed.' });
});

// ==========================================
// 7. SYSTEM DATA MANAGEMENT (Admin Only)
// ==========================================

router.post('/admin/reset-logs', authenticateAdmin, (req, res) => {
  attendanceService.clearAllAttendance();
  res.json({ message: 'All attendance logs have been reset successfully.' });
});

router.post('/admin/purge-students', authenticateAdmin, (req, res) => {
  dbStore.clearAllStudents();
  res.json({ message: 'Student directory and biometric records purged successfully.' });
});

router.post('/admin/wipe-all', authenticateAdmin, (req, res) => {
  dbStore.clearAllStudents();
  dbStore.clearAttendance();
  res.json({ message: 'Factory reset completed. System restored to clean initial state.' });
});

router.get('/admin/backup', authenticateAdmin, (req, res) => {
  const rawData = dbStore.getRawData();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="smart_attendance_backup_${getISTDateString()}.json"`);
  res.send(JSON.stringify(rawData, null, 2));
});

router.post('/admin/restore', authenticateAdmin, (req, res) => {
  const { database } = req.body;
  if (!database || typeof database !== 'object') {
    return res.status(400).json({ error: 'Invalid database JSON payload provided.' });
  }
  const restored = dbStore.restoreRawData(database);
  res.json({ message: 'Database state restored successfully from backup.', restoredSummary: {
    students: restored.students.length,
    teachers: restored.teachers.length,
    attendance: restored.attendance.length,
    sessions: restored.sessions.length
  }});
});

// Settings
router.get('/settings', (req, res) => {
  res.json(dbStore.getSettings());
});

router.put('/settings', authenticateAdmin, (req, res) => {
  const { recognitionThreshold, workingHoursStart, workingHoursEnd, minAttendancePercent } = req.body;
  const updated = dbStore.updateSettings({
    recognitionThreshold: recognitionThreshold !== undefined ? parseFloat(recognitionThreshold) : undefined,
    workingHoursStart,
    workingHoursEnd,
    minAttendancePercent: minAttendancePercent !== undefined ? parseInt(minAttendancePercent, 10) : undefined
  });
  res.json(updated);
});

// SnapBot AI Assistant Routes
router.use('/chatbot', chatbotRoutes);

export default router;
