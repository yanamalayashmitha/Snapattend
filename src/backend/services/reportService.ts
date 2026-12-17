import { dbStore, Attendance, Student } from '../core/db';
import { getISTDateString } from '../../utils/dateUtils';

function escapeCSV(val: any): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

export const reportService = {
  /**
   * Get Daily Attendance Report Data (JSON)
   */
  getDailyReportData(date?: string) {
    const targetDate = date || getISTDateString();
    const students = dbStore.getStudents();
    const attendance = dbStore.getAttendance().filter(a => a.date === targetDate);
    const allAttendance = dbStore.getAttendance();
    const allSessions = dbStore.getSessions();

    return students.map(student => {
      const todayRecord = attendance.find(a => a.studentId === student.studentId && a.status === 'Present');
      
      // Calculate overall semester average
      const studentHistory = allAttendance.filter(a => a.studentId === student.studentId);
      const presentRecords = studentHistory.filter(a => a.status === 'Present');
      const deptSessions = allSessions.filter(s => s.department.toLowerCase() === student.department.toLowerCase());
      const totalConducted = Math.max(deptSessions.length, studentHistory.length, presentRecords.length, 1);
      const attendancePercentage = Math.min(100, Math.round((presentRecords.length / totalConducted) * 100));

      return {
        studentId: student.studentId,
        rollNo: student.rollNo,
        name: student.name,
        department: student.department,
        semester: student.semester || 'Semester 4',
        section: student.section || 'A',
        time: todayRecord ? todayRecord.time : '-',
        confidence: todayRecord?.confidence || null,
        attendancePercentage,
        status: todayRecord ? 'Present' : 'Absent',
        attendanceId: todayRecord?.attendanceId
      };
    });
  },

  /**
   * Get Weekly Attendance Report Data (JSON)
   */
  getWeeklyReportData() {
    const students = dbStore.getStudents();
    const allAttendance = dbStore.getAttendance();
    
    // Last 7 days in IST
    const dates: string[] = [];
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      dates.push(getISTDateString(d));
    }

    return students.map(student => {
      const studentWeeklyAtt = allAttendance.filter(a => 
        a.studentId === student.studentId && 
        dates.includes(a.date) && 
        a.status === 'Present'
      );
      const uniqueDaysPresent = new Set(studentWeeklyAtt.map(a => a.date)).size;
      const attendancePercentage = Math.min(100, Math.round((uniqueDaysPresent / 7) * 100));

      return {
        studentId: student.studentId,
        rollNo: student.rollNo,
        name: student.name,
        department: student.department,
        semester: student.semester || 'Semester 4',
        presentCount: uniqueDaysPresent,
        attendancePercentage
      };
    });
  },

  /**
   * Get Monthly Attendance Report Data (JSON)
   */
  getMonthlyReportData(yearMonth?: string) {
    const prefix = yearMonth || getISTDateString().substring(0, 7); // e.g. "2026-08"
    const [yearStr, mStr] = prefix.split('-');
    const yearNum = parseInt(yearStr, 10);
    const monthNum = parseInt(mStr, 10);
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate();

    let computedWorkingDays = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const dayDate = new Date(yearNum, monthNum - 1, day);
      const dayOfWeek = dayDate.getDay();
      const isSunday = dayOfWeek === 0;
      const isSecondOrFourthSat = (dayOfWeek === 6 && (Math.ceil(day / 7) === 2 || Math.ceil(day / 7) === 4));
      if (!isSunday && !isSecondOrFourthSat) {
        computedWorkingDays++;
      }
    }

    const students = dbStore.getStudents();
    const allAttendance = dbStore.getAttendance();
    const allSessions = dbStore.getSessions();

    const monthAttendance = allAttendance.filter(a => a.date.startsWith(prefix));
    const monthSessions = allSessions.filter(s => s.date.startsWith(prefix));
    const distinctDates = new Set([
      ...monthAttendance.map(a => a.date),
      ...monthSessions.map(s => s.date)
    ]);

    const totalDays = Math.max(computedWorkingDays || 24, distinctDates.size, 24);

    return students.map(student => {
      const studentMonthAtt = monthAttendance.filter(a => 
        a.studentId === student.studentId && 
        a.status === 'Present'
      );
      const presentDays = new Set(studentMonthAtt.map(a => a.date)).size;
      const attendancePercentage = Math.min(100, Math.round((presentDays / totalDays) * 100));

      return {
        studentId: student.studentId,
        rollNo: student.rollNo,
        name: student.name,
        department: student.department,
        semester: student.semester || 'Semester 4',
        presentDays,
        totalDays,
        attendancePercentage
      };
    });
  },

  /**
   * Get Department-wise Summary Report Data (JSON)
   */
  getDepartmentReportData() {
    const departments = dbStore.getDepartments();
    const students = dbStore.getStudents();
    const allAttendance = dbStore.getAttendance();
    const todayStr = getISTDateString();
    const todayAtt = allAttendance.filter(a => a.date === todayStr && a.status === 'Present');

    const allDeptNames = Array.from(new Set([
      ...departments.map(d => d.name),
      ...students.map(s => s.department)
    ])).filter(Boolean);

    return allDeptNames.map(deptName => {
      const deptStudents = students.filter(s => s.department.toLowerCase() === deptName.toLowerCase());
      const studentCount = deptStudents.length;
      const presentStudentIds = new Set(
        todayAtt
          .filter(a => deptStudents.some(s => s.studentId === a.studentId))
          .map(a => a.studentId)
      );
      const presentToday = presentStudentIds.size;
      const absentToday = Math.max(0, studentCount - presentToday);

      let totalRate = 0;
      if (studentCount > 0) {
        deptStudents.forEach(student => {
          const sHistory = allAttendance.filter(a => a.studentId === student.studentId);
          const sPresent = sHistory.filter(a => a.status === 'Present');
          const sTotal = Math.max(sHistory.length, sPresent.length, 1);
          totalRate += (sPresent.length / sTotal) * 100;
        });
      }
      const averageAttendanceRate = studentCount > 0 ? Math.min(100, Math.round(totalRate / studentCount)) : 0;

      return {
        department: deptName,
        studentCount,
        presentToday,
        absentToday,
        averageAttendanceRate
      };
    });
  },

  /**
   * Generate Daily Attendance CSV Report
   */
  generateDailyReport(date?: string): string {
    const targetDate = date || getISTDateString();
    const records = dbStore.getAttendance().filter(a => a.date === targetDate);
    const students = dbStore.getStudents();

    const headers = [
      'Roll Number',
      'Student Name',
      'Department',
      'Semester',
      'Subject',
      'Date (IST)',
      'Time (IST)',
      'Status',
      'Confidence (%)',
      'Verification Mode'
    ];

    const rows = records.map(r => {
      const s = students.find(stud => stud.studentId === r.studentId);
      return [
        escapeCSV(s ? s.rollNo : r.rollNo),
        escapeCSV(s ? s.name : r.studentName),
        escapeCSV(s ? s.department : r.department),
        escapeCSV(r.semester || s?.semester || 'Semester 4'),
        escapeCSV(r.subject || 'General Class'),
        escapeCSV(r.date),
        escapeCSV(r.time),
        escapeCSV(r.status),
        escapeCSV(r.confidence),
        escapeCSV(r.verifiedBy || 'face_recognition')
      ].join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  },

  /**
   * Generate Weekly Attendance CSV Report
   */
  generateWeeklyReport(startDate?: string, endDate?: string): string {
    const end = endDate || getISTDateString();
    const startObj = new Date();
    startObj.setDate(startObj.getDate() - 7);
    const start = startDate || getISTDateString(startObj);

    const records = dbStore.getAttendance().filter(a => a.date >= start && a.date <= end);
    const students = dbStore.getStudents();

    const headers = [
      'Date (IST)',
      'Time (IST)',
      'Roll Number',
      'Student Name',
      'Department',
      'Semester',
      'Subject',
      'Status',
      'Confidence (%)',
      'Verification Mode'
    ];

    const rows = records.map(r => {
      const s = students.find(stud => stud.studentId === r.studentId);
      return [
        escapeCSV(r.date),
        escapeCSV(r.time),
        escapeCSV(s ? s.rollNo : r.rollNo),
        escapeCSV(s ? s.name : r.studentName),
        escapeCSV(s ? s.department : r.department),
        escapeCSV(r.semester || s?.semester || 'Semester 4'),
        escapeCSV(r.subject || 'General Class'),
        escapeCSV(r.status),
        escapeCSV(r.confidence),
        escapeCSV(r.verifiedBy || 'face_recognition')
      ].join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  },

  /**
   * Generate Monthly Attendance CSV Report
   */
  generateMonthlyReport(yearMonth?: string): string {
    const prefix = yearMonth || getISTDateString().substring(0, 7); // e.g. 2026-08
    const records = dbStore.getAttendance().filter(a => a.date.startsWith(prefix));
    const students = dbStore.getStudents();

    const headers = [
      'Date (IST)',
      'Roll Number',
      'Student Name',
      'Department',
      'Semester',
      'Subject',
      'Time (IST)',
      'Status',
      'Confidence (%)'
    ];

    const rows = records.map(r => {
      const s = students.find(stud => stud.studentId === r.studentId);
      return [
        escapeCSV(r.date),
        escapeCSV(s ? s.rollNo : r.rollNo),
        escapeCSV(s ? s.name : r.studentName),
        escapeCSV(s ? s.department : r.department),
        escapeCSV(r.semester || s?.semester || 'Semester 4'),
        escapeCSV(r.subject || 'General Class'),
        escapeCSV(r.time),
        escapeCSV(r.status),
        escapeCSV(r.confidence)
      ].join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  },

  /**
   * Generate Department-wise Summary CSV Report
   */
  generateDepartmentReport(department?: string): string {
    const students = department 
      ? dbStore.getStudents().filter(s => s.department.toLowerCase() === department.toLowerCase())
      : dbStore.getStudents();
    const attendance = dbStore.getAttendance();
    const sessions = dbStore.getSessions();

    const headers = [
      'Department',
      'Roll Number',
      'Student Name',
      'Semester',
      'Section',
      'Total Conducted',
      'Classes Attended',
      'Attendance Percentage (%)',
      'Eligibility (>=75%)'
    ];

    const rows = students.map(s => {
      const sAtt = attendance.filter(a => a.studentId === s.studentId && a.status === 'Present').length;
      const sConducted = Math.max(1, sessions.filter(sess => sess.department.toLowerCase() === s.department.toLowerCase()).length || sAtt || 1);
      const pct = Math.min(100, Math.round((sAtt / sConducted) * 100));
      const eligible = pct >= 75 ? 'ELIGIBLE' : 'DEBARRED (<75%)';

      return [
        escapeCSV(s.department),
        escapeCSV(s.rollNo),
        escapeCSV(s.name),
        escapeCSV(s.semester || 'Semester 4'),
        escapeCSV(s.section || 'A'),
        escapeCSV(sConducted),
        escapeCSV(sAtt),
        escapeCSV(`${pct}%`),
        escapeCSV(eligible)
      ].join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  },

  /**
   * Generate Individual Student CSV
   */
  generateStudentReport(studentId: string): string {
    const student = dbStore.getStudentById(studentId);
    if (!student) return '';

    const records = dbStore.getAttendanceForStudent(studentId);
    const headers = [
      'Date (IST)',
      'Time (IST)',
      'Subject',
      'Status',
      'Confidence (%)',
      'Verification Method'
    ];

    const rows = records.map(r => [
      escapeCSV(r.date),
      escapeCSV(r.time),
      escapeCSV(r.subject || 'General Class'),
      escapeCSV(r.status),
      escapeCSV(r.confidence),
      escapeCSV(r.verifiedBy || 'face_recognition')
    ].join(','));

    const meta = [
      `"Student Name:",${escapeCSV(student.name)}`,
      `"Roll Number:",${escapeCSV(student.rollNo)}`,
      `"Department:",${escapeCSV(student.department)}`,
      `"Semester:",${escapeCSV(student.semester || 'Semester 4')}`,
      `"Total Classes Attended:",${escapeCSV(records.filter(r => r.status === 'Present').length)}`,
      ''
    ].join('\n');

    return `${meta}\n${headers.join(',')}\n${rows.join('\n')}`;
  },

  /**
   * Generate Teacher Class Session CSV
   */
  generateSessionReport(sessionId: string): string {
    const session = dbStore.getSessionById(sessionId);
    if (!session) return '';

    const records = dbStore.getAttendanceForSession(sessionId);
    const students = dbStore.getStudents().filter(s => 
      s.department.toLowerCase() === session.department.toLowerCase() &&
      s.semester.toLowerCase() === session.semester.toLowerCase()
    );

    const headers = [
      'Roll Number',
      'Student Name',
      'Department',
      'Semester',
      'Subject',
      'Time Marked (IST)',
      'Status',
      'Confidence (%)',
      'Verification'
    ];

    const rows = students.map(s => {
      const rec = records.find(r => r.studentId === s.studentId);
      return [
        escapeCSV(s.rollNo),
        escapeCSV(s.name),
        escapeCSV(s.department),
        escapeCSV(s.semester),
        escapeCSV(session.subject),
        escapeCSV(rec ? rec.time : '-'),
        escapeCSV(rec ? rec.status : 'Absent'),
        escapeCSV(rec ? rec.confidence : '-'),
        escapeCSV(rec ? (rec.verifiedBy || 'face_recognition') : '-')
      ].join(',');
    });

    const meta = [
      `"Class Subject:",${escapeCSV(session.subject)}`,
      `"Teacher:",${escapeCSV(session.teacherName)}`,
      `"Department:",${escapeCSV(session.department)}`,
      `"Semester:",${escapeCSV(session.semester)}`,
      `"Date:",${escapeCSV(session.date)}`,
      `"Start Time:",${escapeCSV(session.startTime)}`,
      `"End Time:",${escapeCSV(session.endTime || 'Active')}`,
      `"Total Present:",${escapeCSV(records.filter(r => r.status === 'Present').length)}`,
      `"Total Enrolled:",${escapeCSV(students.length)}`,
      ''
    ].join('\n');

    return `${meta}\n${headers.join(',')}\n${rows.join('\n')}`;
  }
};
