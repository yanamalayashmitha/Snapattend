import { dbStore, Attendance, Student, Session } from '../core/db';
import { getISTDateString, getISTTimeString } from '../../utils/dateUtils';

export const attendanceService = {
  /**
   * Mark attendance for a student (via biometric face scan or manual entry)
   */
  async markAttendance(
    studentId: string,
    confidence: number,
    options?: {
      sessionId?: string;
      subject?: string;
      verifiedBy?: 'face_recognition' | 'manual_override';
      teacherId?: string;
    }
  ): Promise<{ success: boolean; data?: Attendance; message: string }> {
    const student = dbStore.getStudentById(studentId);
    if (!student) {
      return { success: false, message: 'Student profile not found in system.' };
    }

    const now = new Date();
    const dateStr = getISTDateString(now);
    const timeStr = getISTTimeString(now);

    // 1. Session check: Ensure attendance is marked within an active session
    let activeSession: Session | undefined;
    if (options?.sessionId) {
      activeSession = dbStore.getSessionById(options.sessionId);
      if (!activeSession || activeSession.status !== 'active') {
        return { success: false, message: 'This class session is closed or inactive. Attendance cannot be recorded.' };
      }
    } else {
      // Look for active session matching the student's department & semester
      const allSessions = dbStore.getSessions();
      activeSession = allSessions.find(s => 
        s.status === 'active' && 
        s.department.toLowerCase() === student.department.toLowerCase() &&
        s.semester.toLowerCase() === (student.semester || '').toLowerCase()
      );
    }

    // Determine subject, semester, teacher
    const subjectName = options?.subject || activeSession?.subject || 'General Class';
    const teacherId = options?.teacherId || activeSession?.teacherId || 'TCH_GENERAL';
    const semester = activeSession?.semester || student.semester || 'Semester 4';
    const section = activeSession?.section || student.section || 'A';

    // 2. Prevent duplicate attendance on the same session or subject on the same day
    const allAttendance = dbStore.getAttendance();
    const duplicate = allAttendance.find(a => 
      a.studentId === studentId &&
      a.date === dateStr &&
      (activeSession ? a.sessionId === activeSession.sessionId : (a.subject || '').toLowerCase() === subjectName.toLowerCase())
    );

    if (duplicate) {
      return {
        success: false,
        message: 'Attendance is already marked.',
        data: duplicate
      };
    }

    // 3. Create verified attendance record
    const newRecord: Attendance = {
      attendanceId: `ATT_${Math.random().toString(36).substring(2, 9).toUpperCase()}`,
      sessionId: activeSession?.sessionId,
      studentId,
      studentName: student.name,
      rollNo: student.rollNo,
      subject: subjectName,
      department: student.department,
      semester,
      section,
      teacherId,
      date: dateStr,
      time: timeStr,
      status: 'Present',
      confidence: Math.round(confidence * 100),
      verifiedBy: options?.verifiedBy || 'face_recognition',
      createdAt: now.toISOString()
    };

    const added = dbStore.addAttendance(newRecord);
    if (!added) {
      return { success: false, message: 'Duplicate attendance record detected.' };
    }

    return {
      success: true,
      message: `Attendance marked successfully for ${student.name} (${student.rollNo}).`,
      data: newRecord
    };
  },

  /**
   * Manual attendance toggle / override (for teachers / admins)
   */
  async manualAttendanceOverride(data: {
    studentId: string;
    sessionId?: string;
    subject: string;
    status: 'Present' | 'Absent';
    date?: string;
    teacherId?: string;
  }): Promise<{ success: boolean; data?: Attendance; message: string }> {
    const student = dbStore.getStudentById(data.studentId);
    if (!student) {
      return { success: false, message: 'Student not found.' };
    }

    const dateStr = data.date || getISTDateString();
    const timeStr = getISTTimeString();

    // Check if record already exists for this session/subject on that date
    const existing = dbStore.getAttendance().find(a => 
      a.studentId === data.studentId &&
      a.date === dateStr &&
      (data.sessionId ? a.sessionId === data.sessionId : (a.subject || '').toLowerCase() === data.subject.toLowerCase())
    );

    if (existing) {
      const updated = dbStore.updateAttendance(existing.attendanceId, {
        status: data.status,
        verifiedBy: 'manual_override',
        time: timeStr
      });
      return {
        success: true,
        message: `Attendance status updated to ${data.status} for ${student.name}.`,
        data: updated || undefined
      };
    }

    // Create new manual attendance entry
    const newRecord: Attendance = {
      attendanceId: `ATT_${Math.random().toString(36).substring(2, 9).toUpperCase()}`,
      sessionId: data.sessionId,
      studentId: student.studentId,
      studentName: student.name,
      rollNo: student.rollNo,
      subject: data.subject,
      department: student.department,
      semester: student.semester || 'Semester 4',
      section: student.section || 'A',
      teacherId: data.teacherId,
      date: dateStr,
      time: timeStr,
      status: data.status,
      confidence: 100,
      verifiedBy: 'manual_override',
      createdAt: new Date().toISOString()
    };

    dbStore.addAttendance(newRecord);
    return {
      success: true,
      message: `Manual attendance recorded as ${data.status} for ${student.name}.`,
      data: newRecord
    };
  },

  getTodayAttendance(filter?: { department?: string; subject?: string; sessionId?: string; teacherId?: string }) {
    const dateStr = getISTDateString();
    let records = dbStore.getAttendance().filter(a => a.date === dateStr);
    
    if (filter?.sessionId) {
      records = records.filter(a => a.sessionId === filter.sessionId);
    }
    if (filter?.subject) {
      records = records.filter(a => (a.subject || '').toLowerCase() === filter.subject?.toLowerCase());
    }
    if (filter?.department) {
      records = records.filter(a => a.department.toLowerCase() === filter.department?.toLowerCase());
    }
    if (filter?.teacherId) {
      records = records.filter(a => a.teacherId === filter.teacherId);
    }

    const students = dbStore.getStudents();
    return records.map(record => {
      const student = students.find(s => s.studentId === record.studentId);
      return {
        ...record,
        studentName: student ? student.name : record.studentName,
        rollNo: student ? student.rollNo : record.rollNo,
        department: student ? student.department : record.department,
        photoURL: student ? student.photoURL : ''
      };
    });
  },

  getAttendanceHistory(filter?: { studentId?: string; teacherId?: string; subject?: string; department?: string }) {
    let records = dbStore.getAttendance();
    if (filter?.studentId) {
      records = records.filter(a => a.studentId === filter.studentId);
    }
    if (filter?.teacherId) {
      records = records.filter(a => a.teacherId === filter.teacherId);
    }
    if (filter?.subject) {
      records = records.filter(a => (a.subject || '').toLowerCase() === filter.subject?.toLowerCase());
    }
    if (filter?.department) {
      records = records.filter(a => a.department.toLowerCase() === filter.department?.toLowerCase());
    }

    const students = dbStore.getStudents();
    return records.map(record => {
      const student = students.find(s => s.studentId === record.studentId);
      return {
        ...record,
        studentName: student ? student.name : record.studentName,
        rollNo: student ? student.rollNo : record.rollNo,
        department: student ? student.department : record.department,
        photoURL: student ? student.photoURL : ''
      };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  deleteAttendance(attendanceId: string) {
    return dbStore.deleteAttendance(attendanceId);
  },

  clearAllAttendance() {
    dbStore.clearAttendance();
    return true;
  }
};

