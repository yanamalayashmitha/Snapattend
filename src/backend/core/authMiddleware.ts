import { Request, Response, NextFunction } from 'express';
import {
  ACCESS_COOKIE_NAME,
  parseCookies,
  verifyCsrfForCookieMutation,
  verifyJWT,
} from './security';
import { dbStore } from './db';

export interface AuthenticatedRequest extends Request {
  admin?: {
    uid: string;
    email: string;
    name: string;
    role: 'Admin';
  };
  teacher?: {
    teacherId: string;
    name: string;
    email: string;
    department: string;
    assignedSubjects: string[];
    role: 'Teacher';
  };
  student?: {
    studentId: string;
    name: string;
    rollNo: string;
    department: string;
    semester: string;
    role: 'Student';
  };
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function extractAccessToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }

  const cookies = parseCookies(req.headers.cookie);
  if (cookies[ACCESS_COOKIE_NAME]) {
    return { token: cookies[ACCESS_COOKIE_NAME], viaCookie: true };
  }

  if (typeof req.query.token === 'string' && req.query.token.trim()) {
    return { token: req.query.token.trim(), viaCookie: false };
  }

  return { token: null, viaCookie: false };
}

function enforceCookieCsrf(req: Request, res: Response, viaCookie: boolean): boolean {
  if (viaCookie && MUTATION_METHODS.has(req.method.toUpperCase())) {
    if (!verifyCsrfForCookieMutation(req)) {
      res.status(403).json({ error: 'Cross-site request validation failed.' });
      return false;
    }
  }
  return true;
}

export function authenticateAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractAccessToken(req);
  if (!enforceCookieCsrf(req, res, viaCookie)) return;

  if (!token) {
    return res.status(401).json({ error: 'Access denied. Authorization token missing.' });
  }

  const payload = verifyJWT(token);
  if (!payload || (payload.sid && !dbStore.findAuthSessionById(payload.sid))) {
    return res.status(401).json({ error: 'Access denied. Invalid or expired Admin token.' });
  }

  if (payload.role !== 'Admin') {
    return res.status(403).json({ error: 'Access denied. Admin privileges required.' });
  }

  const admin = dbStore.getAdminById(payload.uid);
  if (!admin) {
    return res.status(401).json({ error: 'Admin account not found.' });
  }

  req.admin = {
    uid: admin.uid,
    email: admin.email,
    name: admin.name,
    role: admin.role
  };
  next();
}

export function authenticateTeacher(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractAccessToken(req);
  if (!enforceCookieCsrf(req, res, viaCookie)) return;

  if (!token) {
    return res.status(401).json({ error: 'Access denied. Authorization token missing.' });
  }

  const payload = verifyJWT(token);
  if (!payload || (payload.sid && !dbStore.findAuthSessionById(payload.sid))) {
    return res.status(401).json({ error: 'Access denied. Invalid or expired Teacher token.' });
  }

  if (payload.role !== 'Teacher' || !payload.teacherId) {
    return res.status(403).json({ error: 'Access denied. Teacher privileges required.' });
  }

  const teacher = dbStore.getTeacherById(payload.teacherId);
  if (!teacher) {
    return res.status(401).json({ error: 'Teacher account not found.' });
  }

  req.teacher = {
    teacherId: teacher.teacherId,
    name: teacher.name,
    email: teacher.email,
    department: teacher.department,
    assignedSubjects: teacher.assignedSubjects || [],
    role: 'Teacher'
  };
  next();
}

export function authenticateStudent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractAccessToken(req);
  if (!enforceCookieCsrf(req, res, viaCookie)) return;

  if (!token) {
    return res.status(401).json({ error: 'Access denied. Authorization token missing.' });
  }

  const payload = verifyJWT(token);
  if (!payload || (payload.sid && !dbStore.findAuthSessionById(payload.sid))) {
    return res.status(401).json({ error: 'Access denied. Invalid or expired Student token.' });
  }

  if (!payload.studentId) {
    return res.status(403).json({ error: 'Access denied. Student privileges required.' });
  }

  const student = dbStore.getStudentById(payload.studentId);
  if (!student) {
    return res.status(401).json({ error: 'Student profile not found.' });
  }

  req.student = {
    studentId: student.studentId,
    name: student.name,
    rollNo: student.rollNo,
    department: student.department,
    semester: student.semester || 'Semester 4',
    role: 'Student'
  };
  next();
}

export function authenticateAny(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractAccessToken(req);
  if (!enforceCookieCsrf(req, res, viaCookie)) return;

  if (!token) {
    return res.status(401).json({ error: 'Access denied. Authorization token missing.' });
  }

  const payload = verifyJWT(token);
  if (!payload || (payload.sid && !dbStore.findAuthSessionById(payload.sid))) {
    return res.status(401).json({ error: 'Access denied. Invalid or expired token.' });
  }

  if (payload.role === 'Admin') {
    const admin = dbStore.getAdminById(payload.uid);
    if (!admin) return res.status(401).json({ error: 'Admin account not found.' });
    req.admin = { uid: admin.uid, email: admin.email, name: admin.name, role: admin.role };
    return next();
  } else if (payload.role === 'Teacher' && payload.teacherId) {
    const teacher = dbStore.getTeacherById(payload.teacherId);
    if (!teacher) return res.status(401).json({ error: 'Teacher account not found.' });
    req.teacher = {
      teacherId: teacher.teacherId,
      name: teacher.name,
      email: teacher.email,
      department: teacher.department,
      assignedSubjects: teacher.assignedSubjects || [],
      role: 'Teacher'
    };
    return next();
  } else if (payload.studentId) {
    const student = dbStore.getStudentById(payload.studentId);
    if (!student) return res.status(401).json({ error: 'Student profile not found.' });
    req.student = {
      studentId: student.studentId,
      name: student.name,
      rollNo: student.rollNo,
      department: student.department,
      semester: student.semester || 'Semester 4',
      role: 'Student'
    };
    return next();
  }

  res.status(403).json({ error: 'Access denied. Invalid credentials.' });
}
