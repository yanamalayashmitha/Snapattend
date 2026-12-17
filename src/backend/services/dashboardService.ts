import { dbStore, Attendance, Student, Session, Teacher, ClassRoom } from '../core/db';
import { getISTDateString, getISTMonthString } from '../../utils/dateUtils';

export const dashboardService = {
  /**
   * Student Dashboard calculations
   * Monthly Attendance Formula: Attendance % = (Present Days in Month / Total Working Days in Month) * 100
   * Example: 12 days present out of 24 working days = 50%
   */
  getStudentDashboard(studentId: string, monthQuery?: string) {
    const student = dbStore.getStudentById(studentId);
    if (!student) return { error: 'Student not found' };

    const allAttendance = dbStore.getAttendance();
    const studentRecords = allAttendance.filter(a => a.studentId === studentId);
    const presentRecords = studentRecords.filter(a => a.status === 'Present');
    const absentRecords = studentRecords.filter(a => a.status === 'Absent');
    const todayStr = getISTDateString();
    const todayRecord = studentRecords.find(a => a.date === todayStr);

    // Target month (e.g. "2026-08")
    const targetMonth = monthQuery || getISTMonthString();
    const [yearStr, mStr] = targetMonth.split('-');
    const yearNum = parseInt(yearStr, 10);
    const monthNum = parseInt(mStr, 10); // 1-12

    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const monthName = monthNames[monthNum - 1] || 'Month';

    // 1. Calculate standard academic working days for the target month
    // Excludes Sundays (and 2nd/4th Saturdays) - yields ~24 working days in a standard academic month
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

    // Find assigned class teacher
    const assignedTeacher = dbStore.getTeacherForClass(
      student.department,
      student.semester || 'Semester 4',
      student.section || 'A'
    );

    // Distinct class attendance dates conducted for this student's class in this target month
    const distinctMonthClassDates = new Set(
      allAttendance
        .filter(a => 
          a.date.startsWith(targetMonth) &&
          a.department.toLowerCase() === student.department.toLowerCase() &&
          (!student.section || !a.section || a.section.toUpperCase() === student.section.toUpperCase())
        )
        .map(a => a.date)
    );

    // Monthly attendance records for this student
    const monthStudentRecords = studentRecords.filter(a => a.date.startsWith(targetMonth));
    const monthPresentRecords = monthStudentRecords.filter(a => a.status === 'Present');
    const monthAbsentRecords = monthStudentRecords.filter(a => a.status === 'Absent');

    // Number of days student was present in this month
    const presentDaysInMonth = new Set(monthPresentRecords.map(a => a.date)).size;

    // Total working days in this month:
    // Standard academic month defaults to 24 working days (or computed calendar working days / distinct conducted dates)
    const totalWorkingDaysInMonth = Math.max(
      computedWorkingDays || 24,
      distinctMonthClassDates.size,
      presentDaysInMonth > 0 ? presentDaysInMonth : 24
    );

    // Monthly absent days
    const absentDaysInMonth = Math.max(0, totalWorkingDaysInMonth - presentDaysInMonth);

    // Monthly Attendance % = (Present Days / Total Working Days) * 100
    // e.g. 12 present days / 24 working days = 50%
    const monthlyAttendancePercentage = totalWorkingDaysInMonth > 0
      ? Math.min(100, Math.round((presentDaysInMonth / totalWorkingDaysInMonth) * 100))
      : 100;

    const minAttendanceReq = dbStore.getSettings().minAttendancePercent || 75;
    const isEligible = monthlyAttendancePercentage >= minAttendanceReq;

    // Overall Semester Cumulative Stats (for reference/comparison)
    const distinctAllDates = new Set(
      allAttendance
        .filter(a => 
          a.department.toLowerCase() === student.department.toLowerCase() &&
          (!student.section || !a.section || a.section.toUpperCase() === student.section.toUpperCase())
        )
        .map(a => a.date)
    );
    const overallTotalDays = Math.max(distinctAllDates.size, studentRecords.length, 1);
    const overallPresentDays = new Set(presentRecords.map(a => a.date)).size;
    const overallPercentage = overallTotalDays > 0
      ? Math.min(100, Math.round((overallPresentDays / overallTotalDays) * 100))
      : 100;

    // Subject-wise attendance calculation for the target month
    const subjects = dbStore.getSubjects().filter(sub => 
      sub.department.toLowerCase() === student.department.toLowerCase()
    );

    const subjectList = subjects.length > 0 ? subjects.map(s => s.name) : ['Data Structures', 'Operating Systems', 'Machine Learning', 'Software Engineering'];
    const subjectWiseStats = subjectList.map(subj => {
      const subjPresentInMonth = monthPresentRecords.filter(a => (a.subject || '').toLowerCase() === subj.toLowerCase()).length;
      const distinctSubjDays = new Set(
        allAttendance
          .filter(a => a.date.startsWith(targetMonth) && a.department.toLowerCase() === student.department.toLowerCase() && (a.subject || '').toLowerCase() === subj.toLowerCase())
          .map(a => a.date)
      ).size;

      // Subject lecture quota for month (default 6 lectures per subject per month if 4 subjects x 6 = 24 working days)
      const conducted = Math.max(distinctSubjDays, subjPresentInMonth, 6);
      const pct = conducted > 0 ? Math.min(100, Math.round((subjPresentInMonth / conducted) * 100)) : 100;

      return {
        subject: subj,
        conducted,
        present: subjPresentInMonth,
        absent: Math.max(0, conducted - subjPresentInMonth),
        percentage: pct,
        isEligible: pct >= 75
      };
    });

    // Monthly attendance calendar for current or specified month (e.g. "2026-08")
    const calendarDays: Array<{
      date: string;
      day: number;
      dayOfWeek: number; // 0=Sun, 6=Sat
      status: 'Present' | 'Absent' | 'Not Marked';
      time?: string;
      isWeekend: boolean;
      verifiedBy?: string;
    }> = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const dayDate = new Date(yearNum, monthNum - 1, day);
      const dateStr = `${yearStr}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayOfWeek = dayDate.getDay();
      const isWeekend = dayOfWeek === 0 || (dayOfWeek === 6 && (Math.ceil(day / 7) === 2 || Math.ceil(day / 7) === 4));

      const record = monthStudentRecords.find(a => a.date === dateStr);
      let status: 'Present' | 'Absent' | 'Not Marked' = 'Not Marked';
      if (record) {
        status = record.status;
      }

      calendarDays.push({
        date: dateStr,
        day,
        dayOfWeek,
        status,
        time: record?.time,
        isWeekend,
        verifiedBy: record?.verifiedBy
      });
    }

    // Monthly attendance chart (Last 6 months) calculated on a monthly working days basis
    const monthlyStats: { name: string; rate: number; present: number; total: number; monthKey: string }[] = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthPrefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthLabel = monthNames[d.getMonth()].slice(0, 3);
      const histYear = d.getFullYear();
      const histMonth = d.getMonth() + 1;
      const histDays = new Date(histYear, histMonth, 0).getDate();

      let histWorkDays = 0;
      for (let day = 1; day <= histDays; day++) {
        const dayDate = new Date(histYear, histMonth - 1, day);
        const dayOfWeek = dayDate.getDay();
        if (dayOfWeek !== 0 && !(dayOfWeek === 6 && (Math.ceil(day / 7) === 2 || Math.ceil(day / 7) === 4))) {
          histWorkDays++;
        }
      }
      const histTotalWorkingDays = Math.max(histWorkDays || 24, 24);
      const histPresentDays = new Set(presentRecords.filter(a => a.date.startsWith(monthPrefix)).map(a => a.date)).size;
      const histPct = histTotalWorkingDays > 0 ? Math.min(100, Math.round((histPresentDays / histTotalWorkingDays) * 100)) : 0;

      monthlyStats.push({
        name: monthLabel,
        monthKey: monthPrefix,
        rate: histPct,
        present: histPresentDays,
        total: histTotalWorkingDays
      });
    }

    const history = studentRecords.map(a => ({
      attendanceId: a.attendanceId,
      date: a.date,
      time: a.time,
      subject: a.subject || 'Daily Class Attendance',
      status: a.status,
      confidence: a.confidence,
      verifiedBy: a.verifiedBy || 'face_recognition',
      teacherName: a.teacherName || assignedTeacher?.name || 'Class Teacher'
    })).sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''));

    return {
      student: {
        studentId: student.studentId,
        name: student.name,
        rollNo: student.rollNo,
        email: student.email || `${student.rollNo.toLowerCase()}@student.university.edu`,
        department: student.department,
        semester: student.semester || 'Semester 4',
        section: student.section || 'A',
        photoURL: student.photoURL,
        assignedClassTeacher: assignedTeacher ? `${assignedTeacher.name} (${assignedTeacher.designation || 'Faculty'})` : 'Prof. Unassigned',
        assignedTeacherEmail: assignedTeacher?.email,
        assignedTeacherPhone: assignedTeacher?.phone,
        createdAt: student.createdAt
      },
      stats: {
        // Monthly Attendance stats (Primary)
        attendancePercentage: monthlyAttendancePercentage,
        classesAttended: presentDaysInMonth,
        classesAbsent: absentDaysInMonth,
        presentDays: presentDaysInMonth,
        absentDays: absentDaysInMonth,
        totalWorkingDays: totalWorkingDaysInMonth,
        totalClasses: totalWorkingDaysInMonth,
        monthName,
        targetMonth,
        formula: `(${presentDaysInMonth} Present Days / ${totalWorkingDaysInMonth} Working Days) × 100 = ${monthlyAttendancePercentage}%`,
        isEligible,
        todayStatus: todayRecord ? todayRecord.status : 'Not Marked',
        todayTime: todayRecord ? todayRecord.time : null,

        // Overall Semester Cumulative stats
        overall: {
          presentDays: overallPresentDays,
          absentDays: Math.max(0, overallTotalDays - overallPresentDays),
          totalWorkingDays: overallTotalDays,
          attendancePercentage: overallPercentage,
          isEligible: overallPercentage >= minAttendanceReq
        }
      },
      calendar: {
        month: targetMonth,
        monthName,
        year: yearNum,
        workingDays: totalWorkingDaysInMonth,
        presentDays: presentDaysInMonth,
        absentDays: absentDaysInMonth,
        percentage: monthlyAttendancePercentage,
        days: calendarDays
      },
      subjectWiseStats,
      monthlyStats,
      history,
      trend: monthlyStats
    };
  },

  /**
   * Teacher Dashboard calculations (Scoped strictly to Teacher's Assigned Class)
   */
  getTeacherDashboard(teacherId: string) {
    const teacher = dbStore.getTeacherById(teacherId);
    if (!teacher) return { error: 'Teacher not found' };

    const todayStr = getISTDateString();
    const classStudents = dbStore.getStudentsForTeacher(teacherId);
    const assignedClass = teacher.assignedClass || (teacher.assignedClassDept ? `${teacher.assignedClassDept} - ${teacher.assignedClassSemester || 'Semester 4'} - Section ${teacher.assignedClassSection || 'A'}` : `${teacher.department} - Class 1A`);

    // All attendance for students in this teacher's class
    const studentIds = new Set(classStudents.map(s => s.studentId));
    const allAttendance = dbStore.getAttendance();
    const classAttendance = allAttendance.filter(a => studentIds.has(a.studentId) || a.teacherId === teacherId);

    const todayRecords = classAttendance.filter(a => a.date === todayStr);
    const presentToday = todayRecords.filter(a => a.status === 'Present').length;
    const absentToday = Math.max(0, classStudents.length - presentToday);
    const overallPercentage = classStudents.length > 0
      ? Math.round((presentToday / classStudents.length) * 100)
      : 0;

    const recentLogs = todayRecords.map(a => {
      const s = classStudents.find(stud => stud.studentId === a.studentId);
      return {
        attendanceId: a.attendanceId,
        studentId: a.studentId,
        studentName: s ? s.name : a.studentName,
        rollNo: s ? s.rollNo : a.rollNo,
        department: s ? s.department : a.department,
        semester: s ? s.semester : a.semester,
        section: s ? s.section : a.section,
        time: a.time,
        date: a.date,
        status: a.status,
        confidence: a.confidence,
        verifiedBy: a.verifiedBy || 'teacher_sheet'
      };
    }).sort((a, b) => (b.time || '').localeCompare(a.time || ''));

    return {
      teacher: {
        teacherId: teacher.teacherId,
        name: teacher.name,
        email: teacher.email,
        phone: teacher.phone,
        department: teacher.department,
        designation: teacher.designation,
        assignedClass,
        assignedClassDept: teacher.assignedClassDept || teacher.department,
        assignedClassSemester: teacher.assignedClassSemester || 'Semester 4',
        assignedClassSection: teacher.assignedClassSection || 'A',
        assignedSubjects: teacher.assignedSubjects
      },
      stats: {
        totalStudents: classStudents.length,
        presentToday,
        absentToday,
        attendancePercentage: overallPercentage,
        todayDate: todayStr,
        assignedClass
      },
      students: classStudents.map(s => {
        const sAtt = classAttendance.filter(a => a.studentId === s.studentId && a.status === 'Present').length;
        const distinctDates = new Set(classAttendance.map(a => a.date)).size || 1;
        const pct = Math.min(100, Math.round((sAtt / distinctDates) * 100));
        const todayAtt = todayRecords.find(a => a.studentId === s.studentId);
        return {
          studentId: s.studentId,
          name: s.name,
          rollNo: s.rollNo,
          email: s.email,
          department: s.department,
          semester: s.semester,
          section: s.section,
          photoURL: s.photoURL,
          attendancePercentage: pct,
          classesAttended: sAtt,
          todayStatus: todayAtt ? todayAtt.status : 'Not Marked',
          todayTime: todayAtt ? todayAtt.time : null
        };
      }),
      todayAttendance: recentLogs
    };
  },

  /**
   * Admin Dashboard overview calculations
   */
  getAdminDashboard() {
    const students = dbStore.getStudents();
    const teachers = dbStore.getTeachers();
    const classes = dbStore.getClasses();
    const attendance = dbStore.getAttendance();
    const todayStr = getISTDateString();

    const totalStudents = students.length;
    const totalTeachers = teachers.length;
    const totalClasses = classes.length;

    const todayAttendance = attendance.filter(a => a.date === todayStr);
    const presentToday = todayAttendance.filter(a => a.status === 'Present').length;
    const absentToday = Math.max(0, totalStudents - presentToday);

    // Calculate real average attendance across all students
    let totalPercentageSum = 0;
    const distinctDates = new Set(attendance.map(a => a.date)).size || 1;

    students.forEach(student => {
      const studentAtt = attendance.filter(a => a.studentId === student.studentId && a.status === 'Present').length;
      const pct = Math.min(100, Math.round((studentAtt / distinctDates) * 100));
      totalPercentageSum += pct;
    });
    const avgAttendance = totalStudents > 0 ? Math.round(totalPercentageSum / totalStudents) : 0;

    // Recent attendance logs
    const recentLogs = attendance.map(a => {
      const s = students.find(stud => stud.studentId === a.studentId);
      return {
        attendanceId: a.attendanceId,
        studentName: s ? s.name : a.studentName || 'Unknown Student',
        rollNo: s ? s.rollNo : a.rollNo || 'N/A',
        department: s ? s.department : a.department || 'N/A',
        semester: s ? s.semester : a.semester || 'N/A',
        section: s ? s.section : a.section || 'N/A',
        subject: a.subject || 'Daily Attendance',
        time: a.time,
        date: a.date,
        confidence: a.confidence,
        status: a.status,
        verifiedBy: a.verifiedBy
      };
    }).sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || '')).slice(0, 15);

    // Department-wise statistics
    const departments = dbStore.getDepartments();
    const departmentStats = departments.map(dept => {
      const deptStudents = students.filter(s => s.department.toLowerCase() === dept.name.toLowerCase());
      const deptCount = deptStudents.length;

      let deptPctSum = 0;
      deptStudents.forEach(s => {
        const sAtt = attendance.filter(a => a.studentId === s.studentId && a.status === 'Present').length;
        deptPctSum += Math.min(100, Math.round((sAtt / distinctDates) * 100));
      });
      const avgPct = deptCount > 0 ? Math.round(deptPctSum / deptCount) : 0;

      return {
        department: dept.name,
        code: dept.code,
        studentCount: deptCount,
        averageAttendance: avgPct || 0
      };
    });

    // 7-day attendance trend
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return getISTDateString(d);
    }).reverse();

    const attendanceTrend = last7Days.map(date => {
      const count = attendance.filter(a => a.date === date && a.status === 'Present').length;
      return {
        date: date.substring(5), // MM-DD format
        Present: count,
        Absent: Math.max(0, totalStudents - count)
      };
    });

    return {
      stats: {
        totalStudents,
        totalTeachers,
        totalClasses,
        presentToday,
        absentToday,
        averageAttendance: avgAttendance || 0
      },
      classes: classes.map(c => ({
        ...c,
        studentCount: students.filter(s => 
          s.department.toLowerCase() === c.department.toLowerCase() &&
          s.semester.toLowerCase() === c.semester.toLowerCase() &&
          s.section.toUpperCase() === c.section.toUpperCase()
        ).length
      })),
      recentLogs,
      departmentStats,
      attendanceTrend
    };
  }
};
