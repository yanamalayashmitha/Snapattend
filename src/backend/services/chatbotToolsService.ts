import { dbStore, Student, Attendance } from '../core/db';
import { dashboardService } from './dashboardService';
import { reportService } from './reportService';
import { getISTDateString, getISTMonthString } from '../../utils/dateUtils';

export interface ChatbotActor {
  role: 'Admin' | 'Teacher' | 'Student';
  uid?: string;
  teacherId?: string;
  studentId?: string;
  name: string;
  department?: string;
  assignedClass?: string;
  assignedClassDept?: string;
  assignedClassSemester?: string;
  assignedClassSection?: string;
  assignedSubjects?: string[];
}

export interface StructuredStudentRef {
  studentId: string;
  name: string;
  rollNo: string;
  department: string;
  semester?: string;
  section?: string;
  status?: string;
  percentage?: number;
}

export interface StructuredBlock {
  type: 'table' | 'stats' | 'student_card' | 'comparison';
  title: string;
  columns?: string[];
  rows?: Array<Record<string, string | number>>;
  summaryStats?: Array<{ label: string; value: string | number }>;
  students?: StructuredStudentRef[];
}

export interface ToolExecutionOutcome {
  authorized: boolean;
  data: Record<string, any>;
  structuredBlocks?: StructuredBlock[];
  reactionHint?: 'happy' | 'alert' | 'helpful' | 'celebrate';
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;

function normalizeDateInput(input?: string): string | null {
  if (!input) return getISTDateString();
  const trimmed = input.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'today') return getISTDateString();
  if (lower === 'yesterday') {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return getISTDateString(d);
  }
  if (DATE_REGEX.test(trimmed)) return trimmed;
  return null;
}

function getScopedContext(actor: ChatbotActor) {
  const allStudents = dbStore.getStudents();
  const allAttendance = dbStore.getAttendance();
  const allClasses = dbStore.getClasses();
  const allSubjects = dbStore.getSubjects();
  const allDepartments = dbStore.getDepartments();
  const minThreshold = dbStore.getSettings().minAttendancePercent || 75;

  if (actor.role === 'Student') {
    const me = actor.studentId ? dbStore.getStudentById(actor.studentId) : undefined;
    const myStudents = me ? [me] : [];
    const myAttendance = me ? allAttendance.filter((a) => a.studentId === me.studentId) : [];
    return {
      students: myStudents,
      attendance: myAttendance,
      classes: allClasses.filter(
        (c) =>
          me &&
          c.department.toLowerCase() === me.department.toLowerCase() &&
          c.semester.toLowerCase() === me.semester.toLowerCase() &&
          c.section.toUpperCase() === me.section.toUpperCase()
      ),
      subjects: allSubjects.filter((s) => me && s.department.toLowerCase() === me.department.toLowerCase()),
      departments: allDepartments.filter((d) => me && d.name.toLowerCase() === me.department.toLowerCase()),
      minThreshold,
      teacherRecord: undefined,
    };
  }

  if (actor.role === 'Teacher' && actor.teacherId) {
    const teacherRecord = dbStore.getTeacherById(actor.teacherId);
    const scopedStudents = dbStore.getStudentsForTeacher(actor.teacherId);
    const scopedIds = new Set(scopedStudents.map((s) => s.studentId));
    const scopedAttendance = allAttendance.filter(
      (a) => scopedIds.has(a.studentId) || a.teacherId === actor.teacherId
    );
    const authDept = (teacherRecord?.assignedClassDept || teacherRecord?.department || actor.department || '').toLowerCase();

    return {
      students: scopedStudents,
      attendance: scopedAttendance,
      classes: allClasses.filter(
        (c) =>
          c.teacherId?.toUpperCase() === actor.teacherId?.toUpperCase() ||
          (authDept &&
            c.department.toLowerCase() === authDept &&
            (!teacherRecord?.assignedClassSemester ||
              c.semester.toLowerCase() === teacherRecord.assignedClassSemester.toLowerCase()) &&
            (!teacherRecord?.assignedClassSection ||
              c.section.toUpperCase() === teacherRecord.assignedClassSection.toUpperCase()))
      ),
      subjects: allSubjects.filter((s) => s.department.toLowerCase() === authDept),
      departments: allDepartments.filter((d) => d.name.toLowerCase() === authDept),
      minThreshold,
      teacherRecord,
    };
  }

  return {
    students: allStudents,
    attendance: allAttendance,
    classes: allClasses,
    subjects: allSubjects,
    departments: allDepartments,
    minThreshold,
    teacherRecord: undefined,
  };
}

function validateTeacherFilterAccess(
  actor: ChatbotActor,
  teacherRecord: ReturnType<typeof dbStore.getTeacherById> | undefined,
  filters: { department?: string; classFilter?: string; subject?: string }
): string | null {
  if (actor.role !== 'Teacher') return null;

  const allowedDept = (teacherRecord?.assignedClassDept || teacherRecord?.department || actor.department || '').trim().toLowerCase();
  const allowedClass = (teacherRecord?.assignedClass || actor.assignedClass || '').trim().toLowerCase();
  const allowedSubjects = (teacherRecord?.assignedSubjects || actor.assignedSubjects || []).map((s) =>
    s.trim().toLowerCase()
  );

  if (filters.department) {
    const reqDept = filters.department.trim().toLowerCase();
    if (allowedDept && !allowedDept.includes(reqDept) && !reqDept.includes(allowedDept)) {
      return `Access restricted: You are only authorized for ${teacherRecord?.assignedClassDept || teacherRecord?.department || 'your assigned department'}, not "${filters.department}".`;
    }
  }

  if (filters.classFilter) {
    const reqClass = filters.classFilter.trim().toLowerCase();
    const sem = (teacherRecord?.assignedClassSemester || '').toLowerCase();
    const sec = (teacherRecord?.assignedClassSection || '').toLowerCase();
    const matchesAllowed =
      (allowedClass && (allowedClass.includes(reqClass) || reqClass.includes(allowedClass))) ||
      (allowedDept && reqClass.includes(allowedDept)) ||
      (sem && reqClass.includes(sem)) ||
      (sec && reqClass === sec);
    if (!matchesAllowed) {
      return `Access restricted: You can only query attendance for your assigned class (${teacherRecord?.assignedClass || allowedDept}).`;
    }
  }

  if (filters.subject && allowedSubjects.length > 0) {
    const reqSub = filters.subject.trim().toLowerCase();
    const generalAllowed = reqSub === 'daily attendance' || reqSub === 'general class';
    const matchesSubject = allowedSubjects.some((s) => s === reqSub || s.includes(reqSub) || reqSub.includes(s));
    if (!generalAllowed && !matchesSubject) {
      return `Access restricted: "${filters.subject}" is not among your assigned subjects (${(teacherRecord?.assignedSubjects || []).join(', ')}).`;
    }
  }

  return null;
}

function filterStudentsByClassOrDept(
  students: Student[],
  filters: { department?: string; classFilter?: string }
): Student[] {
  let result = students;
  if (filters.department) {
    const deptQ = filters.department.trim().toLowerCase();
    result = result.filter((s) => s.department.toLowerCase().includes(deptQ));
  }
  if (filters.classFilter) {
    const clsQ = filters.classFilter.trim().toLowerCase();
    result = result.filter((s) => {
      const fullLabel = `${s.department} - ${s.semester} - section ${s.section}`.toLowerCase();
      const shortLabel = `${s.department} ${s.semester} ${s.section}`.toLowerCase();
      return (
        fullLabel.includes(clsQ) ||
        shortLabel.includes(clsQ) ||
        s.semester.toLowerCase().includes(clsQ) ||
        `${s.semester} ${s.section}`.toLowerCase().includes(clsQ) ||
        `section ${s.section}`.toLowerCase() === clsQ
      );
    });
  }
  return result;
}

function computeStudentMetrics(student: Student, scopedAttendance: Attendance[], totalDistinctDates: number) {
  const sRecords = scopedAttendance.filter((a) => a.studentId === student.studentId);
  const presentCount = sRecords.filter((a) => a.status === 'Present').length;
  const explicitAbsentCount = sRecords.filter((a) => a.status === 'Absent').length;
  const denom = Math.max(totalDistinctDates, sRecords.length, 1);
  const percentage = totalDistinctDates === 0 && sRecords.length === 0 ? 0 : Math.min(100, Math.round((presentCount / denom) * 100));

  return {
    studentId: student.studentId,
    name: student.name,
    rollNo: student.rollNo,
    department: student.department,
    semester: student.semester || 'Semester 4',
    section: student.section || 'A',
    presentDays: presentCount,
    explicitAbsentDays: explicitAbsentCount,
    totalTrackedDays: totalDistinctDates === 0 && sRecords.length === 0 ? 0 : denom,
    attendancePercentage: percentage,
  };
}

export const chatbotToolsService = {
  getRoleToolDeclarations(role: ChatbotActor['role']) {
    const commonOverviewTool = {
      type: 'function' as const,
      name: 'get_overview_and_trends',
      description:
        role === 'Student'
          ? 'Get the signed-in student’s personal attendance overview, monthly percentage, today status, and 6-month trend.'
          : role === 'Teacher'
          ? 'Get the signed-in teacher’s assigned class summary (total students, present/absent today, percentage, active session, and recent attendance trend).'
          : 'Get institution-wide admin overview: total registered students, total teachers, classes, present/absent today, overall attendance percentage, department stats, and 7-day trend.',
      parameters: {
        type: 'object',
        properties: {
          includeTrend: {
            type: 'boolean',
            description: 'Whether to include multi-day or monthly trend series.',
          },
        },
        required: [],
      },
    };

    const studentDetailsTool = {
      type: 'function' as const,
      name: 'get_student_attendance_details',
      description:
        role === 'Student'
          ? 'Get the signed-in student’s own attendance percentage, today status, subject-wise breakdown, and attendance history.'
          : 'Find a student in your authorized scope by full/partial name or roll number and retrieve their attendance percentage, today status, and history.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Student name or roll number (ignored for Student role, which only returns own profile).',
          },
          month: {
            type: 'string',
            description: 'Optional YYYY-MM month filter for personal monthly breakdown.',
          },
        },
        required: [],
      },
    };

    const dateRangeTool = {
      type: 'function' as const,
      name: 'compare_dates_or_range_report',
      description:
        role === 'Student'
          ? 'Retrieve the signed-in student’s personal attendance records across a date range or compare two dates.'
          : 'Get attendance report for a date range (startDate to endDate) or compare attendance statistics between two specific dates within authorized scope.',
      parameters: {
        type: 'object',
        properties: {
          startDate: {
            type: 'string',
            description: 'Start date (or first date to compare) in YYYY-MM-DD format.',
          },
          endDate: {
            type: 'string',
            description: 'End date (or second date to compare) in YYYY-MM-DD format.',
          },
          compareMode: {
            type: 'string',
            enum: ['compare_two_dates', 'date_range_trend'],
            description: 'Use compare_two_dates when comparing two distinct dates, or date_range_trend for a multi-day report.',
          },
          department: {
            type: 'string',
            description: 'Optional department name filter (Admin or matching Teacher dept).',
          },
          subject: {
            type: 'string',
            description: 'Optional subject filter.',
          },
        },
        required: ['startDate', 'endDate'],
      },
    };

    if (role === 'Student') {
      // Students are strictly scoped to personal tools only
      return [commonOverviewTool, studentDetailsTool, dateRangeTool];
    }

    const summaryForDateTool = {
      type: 'function' as const,
      name: 'get_attendance_summary_for_date',
      description:
        'Retrieve who is present and who is absent (with counts and lists) for today or a specific date (YYYY-MM-DD), optionally filtered by class, department, or subject.',
      parameters: {
        type: 'object',
        properties: {
          date: {
            type: 'string',
            description: 'Date in YYYY-MM-DD format, or "today" / "yesterday". Defaults to today IST.',
          },
          statusFilter: {
            type: 'string',
            enum: ['all', 'present', 'absent'],
            description: 'Optional focus on present students, absent students, or all.',
          },
          classFilter: {
            type: 'string',
            description: 'Optional class/semester/section filter (e.g. "Semester 4", "Section A", "CSE").',
          },
          department: {
            type: 'string',
            description: 'Optional department filter.',
          },
          subject: {
            type: 'string',
            description: 'Optional subject filter.',
          },
        },
        required: [],
      },
    };

    const rankingsTool = {
      type: 'function' as const,
      name: 'get_attendance_rankings_and_threshold',
      description:
        'List students below an attendance threshold (default 75%), or rank students with the highest or lowest attendance percentages within authorized scope.',
      parameters: {
        type: 'object',
        properties: {
          mode: {
            type: 'string',
            enum: ['below_threshold', 'highest', 'lowest', 'all'],
            description: 'Query type: below_threshold (default <75%), highest, lowest, or all.',
          },
          threshold: {
            type: 'number',
            description: 'Attendance percentage threshold (defaults to institution setting, usually 75).',
          },
          limit: {
            type: 'number',
            description: 'Maximum number of ranked students to return (default 15).',
          },
          department: {
            type: 'string',
            description: 'Optional department filter.',
          },
          classFilter: {
            type: 'string',
            description: 'Optional class/semester/section filter.',
          },
        },
        required: ['mode'],
      },
    };

    const breakdownTool = {
      type: 'function' as const,
      name: 'get_subject_and_class_breakdown',
      description:
        'Retrieve attendance statistics grouped by subject, class, or department within authorized scope.',
      parameters: {
        type: 'object',
        properties: {
          groupBy: {
            type: 'string',
            enum: ['subject', 'class', 'department'],
            description: 'How to group statistics: subject, class, or department.',
          },
          department: {
            type: 'string',
            description: 'Optional department filter.',
          },
          subject: {
            type: 'string',
            description: 'Optional subject name to focus statistics on.',
          },
          date: {
            type: 'string',
            description: 'Optional date YYYY-MM-DD for daily breakdown.',
          },
        },
        required: ['groupBy'],
      },
    };

    const searchStudentsTool = {
      type: 'function' as const,
      name: 'search_students',
      description:
        'Search authorized students by name, roll number, or department to verify exact matches.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Name, partial name, or roll number to search.',
          },
        },
        required: ['query'],
      },
    };

    return [
      commonOverviewTool,
      summaryForDateTool,
      studentDetailsTool,
      rankingsTool,
      breakdownTool,
      dateRangeTool,
      searchStudentsTool,
    ];
  },

  async executeTool(
    actor: ChatbotActor,
    toolName: string,
    rawArgs: Record<string, any> = {}
  ): Promise<ToolExecutionOutcome> {
    const scope = getScopedContext(actor);

    switch (toolName) {
      case 'get_overview_and_trends': {
        if (actor.role === 'Student') {
          if (!actor.studentId) {
            return { authorized: false, data: { error: 'Student identity could not be verified.' }, reactionHint: 'alert' };
          }
          const dash = dashboardService.getStudentDashboard(actor.studentId);
          if ('error' in dash) {
            return { authorized: true, data: { error: dash.error }, reactionHint: 'alert' };
          }
          const stats = dash.stats;
          return {
            authorized: true,
            reactionHint: stats.isEligible ? 'happy' : 'alert',
            data: {
              student: {
                name: dash.student.name,
                rollNo: dash.student.rollNo,
                department: dash.student.department,
                semester: dash.student.semester,
                section: dash.student.section,
                assignedClassTeacher: dash.student.assignedClassTeacher,
              },
              todayStatus: stats.todayStatus,
              todayTime: stats.todayTime,
              monthlyAttendancePercentage: stats.attendancePercentage,
              presentDaysThisMonth: stats.presentDays,
              absentDaysThisMonth: stats.absentDays,
              totalWorkingDaysThisMonth: stats.totalWorkingDays,
              overallAttendancePercentage: stats.overall.attendancePercentage,
              overallPresentDays: stats.overall.presentDays,
              isEligible75: stats.isEligible,
              subjectWiseStats: dash.subjectWiseStats,
              monthlyTrend: dash.monthlyStats,
            },
            structuredBlocks: [
              {
                type: 'stats',
                title: `${dash.student.name} · Attendance Snapshot`,
                summaryStats: [
                  { label: 'Today Status', value: stats.todayStatus },
                  { label: 'Monthly Rate', value: `${stats.attendancePercentage}%` },
                  { label: 'Overall Rate', value: `${stats.overall.attendancePercentage}%` },
                  { label: 'Present Days', value: stats.presentDays },
                ],
              },
            ],
          };
        }

        if (actor.role === 'Teacher') {
          if (!actor.teacherId) {
            return { authorized: false, data: { error: 'Teacher identity could not be verified.' }, reactionHint: 'alert' };
          }
          const dash = dashboardService.getTeacherDashboard(actor.teacherId);
          if ('error' in dash) {
            return { authorized: true, data: { error: dash.error }, reactionHint: 'alert' };
          }
          const activeSession = dbStore.getActiveSessionForTeacher(actor.teacherId);
          const last7Days = Array.from({ length: 7 }, (_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            const dateStr = getISTDateString(d);
            const presentCount = scope.attendance.filter((a) => a.date === dateStr && a.status === 'Present').length;
            return {
              date: dateStr,
              present: presentCount,
              absent: Math.max(0, dash.stats.totalStudents - presentCount),
            };
          });

          return {
            authorized: true,
            reactionHint: dash.stats.attendancePercentage >= 75 ? 'happy' : 'helpful',
            data: {
              teacher: dash.teacher,
              stats: dash.stats,
              activeSession: activeSession || null,
              sevenDayTrend: last7Days,
            },
            structuredBlocks: [
              {
                type: 'stats',
                title: `${dash.stats.assignedClass} · Today`,
                summaryStats: [
                  { label: 'Total Students', value: dash.stats.totalStudents },
                  { label: 'Present Today', value: dash.stats.presentToday },
                  { label: 'Absent Today', value: dash.stats.absentToday },
                  { label: 'Attendance Rate', value: `${dash.stats.attendancePercentage}%` },
                ],
              },
            ],
          };
        }

        // Admin Overview
        const dash = dashboardService.getAdminDashboard();
        return {
          authorized: true,
          reactionHint: dash.stats.averageAttendance >= 75 ? 'happy' : 'helpful',
          data: {
            todayDate: getISTDateString(),
            stats: dash.stats,
            departmentStats: dash.departmentStats,
            attendanceTrend7Days: dash.attendanceTrend,
            classesCount: dash.classes.length,
          },
          structuredBlocks: [
            {
              type: 'stats',
              title: 'Institution Overview · Today',
              summaryStats: [
                { label: 'Students', value: dash.stats.totalStudents },
                { label: 'Teachers', value: dash.stats.totalTeachers },
                { label: 'Present Today', value: dash.stats.presentToday },
                { label: 'Absent Today', value: dash.stats.absentToday },
                { label: 'Overall Rate', value: `${dash.stats.averageAttendance}%` },
              ],
            },
          ],
        };
      }

      case 'get_attendance_summary_for_date': {
        if (actor.role === 'Student') {
          return {
            authorized: false,
            reactionHint: 'alert',
            data: {
              error:
                'Privacy restriction: Students cannot view class-wide present/absent rosters. You can ask about your own today status, attendance percentage, or personal history.',
            },
          };
        }

        const dateStr = normalizeDateInput(rawArgs.date);
        if (!dateStr) {
          return {
            authorized: true,
            reactionHint: 'alert',
            data: { error: `Invalid date format "${rawArgs.date}". Please use YYYY-MM-DD (e.g., ${getISTDateString()}).` },
          };
        }

        const teacherErr = validateTeacherFilterAccess(actor, scope.teacherRecord, {
          department: rawArgs.department,
          classFilter: rawArgs.classFilter,
          subject: rawArgs.subject,
        });
        if (teacherErr) {
          return { authorized: false, reactionHint: 'alert', data: { error: teacherErr } };
        }

        const targetStudents = filterStudentsByClassOrDept(scope.students, {
          department: rawArgs.department,
          classFilter: rawArgs.classFilter,
        });

        const dateAttendance = scope.attendance.filter((a) => {
          if (a.date !== dateStr) return false;
          if (rawArgs.subject) {
            return (a.subject || '').toLowerCase().includes(String(rawArgs.subject).trim().toLowerCase());
          }
          return true;
        });

        const presentList: Array<StructuredStudentRef & { time: string; subject: string; verifiedBy: string }> = [];
        const absentList: Array<StructuredStudentRef & { note: string }> = [];

        for (const student of targetStudents) {
          const rec = dateAttendance.find((a) => a.studentId === student.studentId);
          if (rec && rec.status === 'Present') {
            presentList.push({
              studentId: student.studentId,
              name: student.name,
              rollNo: student.rollNo,
              department: student.department,
              semester: student.semester,
              section: student.section,
              status: 'Present',
              time: rec.time || '-',
              subject: rec.subject || 'Daily Attendance',
              verifiedBy: rec.verifiedBy || 'face_recognition',
            });
          } else {
            absentList.push({
              studentId: student.studentId,
              name: student.name,
              rollNo: student.rollNo,
              department: student.department,
              semester: student.semester,
              section: student.section,
              status: 'Absent',
              note: rec ? 'Marked Absent' : 'Not Checked In',
            });
          }
        }

        const total = targetStudents.length;
        const presentCount = presentList.length;
        const absentCount = absentList.length;
        const rate = total > 0 ? Math.round((presentCount / total) * 100) : 0;
        const statusFilter = rawArgs.statusFilter || 'all';

        const blocks: StructuredBlock[] = [
          {
            type: 'stats',
            title: `Attendance Summary · ${dateStr}`,
            summaryStats: [
              { label: 'Total', value: total },
              { label: 'Present', value: presentCount },
              { label: 'Absent', value: absentCount },
              { label: 'Rate', value: `${rate}%` },
            ],
          },
        ];

        if ((statusFilter === 'present' || statusFilter === 'all') && presentList.length > 0) {
          blocks.push({
            type: 'table',
            title: `Present Students (${presentCount})`,
            columns: ['Roll No', 'Name', 'Department', 'Time', 'Subject'],
            rows: presentList.slice(0, 25).map((s) => ({
              'Roll No': s.rollNo,
              Name: s.name,
              Department: s.department,
              Time: s.time,
              Subject: s.subject,
              _studentId: s.studentId,
            })),
            students: presentList.slice(0, 25),
          });
        }

        if ((statusFilter === 'absent' || statusFilter === 'all') && absentList.length > 0) {
          blocks.push({
            type: 'table',
            title: `Absent Students (${absentCount})`,
            columns: ['Roll No', 'Name', 'Department', 'Class', 'Status'],
            rows: absentList.slice(0, 25).map((s) => ({
              'Roll No': s.rollNo,
              Name: s.name,
              Department: s.department,
              Class: `${s.semester || ''} ${s.section ? `(${s.section})` : ''}`.trim(),
              Status: s.note,
              _studentId: s.studentId,
            })),
            students: absentList.slice(0, 25),
          });
        }

        return {
          authorized: true,
          reactionHint: absentCount > 0 && statusFilter === 'absent' ? 'alert' : 'happy',
          data: {
            date: dateStr,
            totalStudents: total,
            presentCount,
            absentCount,
            attendanceRate: rate,
            presentStudents: statusFilter === 'absent' ? [] : presentList.slice(0, 50),
            absentStudents: statusFilter === 'present' ? [] : absentList.slice(0, 50),
            note: total === 0 ? 'No registered students found matching this filter.' : undefined,
          },
          structuredBlocks: blocks,
        };
      }

      case 'get_student_attendance_details': {
        const month = rawArgs.month && MONTH_REGEX.test(String(rawArgs.month).trim())
          ? String(rawArgs.month).trim()
          : getISTMonthString();

        if (actor.role === 'Student') {
          if (!actor.studentId) {
            return { authorized: false, reactionHint: 'alert', data: { error: 'Student identity not verified.' } };
          }
          const me = dbStore.getStudentById(actor.studentId);
          if (!me) {
            return { authorized: true, reactionHint: 'alert', data: { error: 'Student profile not found.' } };
          }
          // Block querying other students
          const q = (rawArgs.query || '').trim().toLowerCase();
          if (
            q &&
            q !== 'me' &&
            q !== 'my' &&
            q !== 'self' &&
            !me.name.toLowerCase().includes(q) &&
            !me.rollNo.toLowerCase().includes(q)
          ) {
            return {
              authorized: false,
              reactionHint: 'alert',
              data: {
                error: `Access restricted: Students can only view their own attendance records, not "${rawArgs.query}".`,
              },
            };
          }

          const dash = dashboardService.getStudentDashboard(me.studentId, month);
          if ('error' in dash) {
            return { authorized: true, reactionHint: 'alert', data: { error: dash.error } };
          }

          return {
            authorized: true,
            reactionHint: dash.stats.isEligible ? 'happy' : 'alert',
            data: {
              student: {
                name: dash.student.name,
                rollNo: dash.student.rollNo,
                department: dash.student.department,
                semester: dash.student.semester,
                section: dash.student.section,
              },
              stats: dash.stats,
              subjectWiseStats: dash.subjectWiseStats,
              recentHistory: dash.history.slice(0, 15),
            },
            structuredBlocks: [
              {
                type: 'stats',
                title: `${dash.student.name} (${dash.student.rollNo})`,
                summaryStats: [
                  { label: 'Today', value: dash.stats.todayStatus },
                  { label: 'Monthly %', value: `${dash.stats.attendancePercentage}%` },
                  { label: 'Overall %', value: `${dash.stats.overall.attendancePercentage}%` },
                  { label: 'Present Days', value: dash.stats.presentDays },
                ],
              },
              ...(dash.history.length > 0
                ? [
                    {
                      type: 'table' as const,
                      title: 'Recent Attendance History',
                      columns: ['Date', 'Time', 'Subject', 'Status'],
                      rows: dash.history.slice(0, 10).map((h) => ({
                        Date: h.date,
                        Time: h.time || '-',
                        Subject: h.subject,
                        Status: h.status,
                      })),
                    },
                  ]
                : []),
            ],
          };
        }

        // Teacher or Admin searching for a student
        const q = String(rawArgs.query || '').trim().toLowerCase();
        if (!q) {
          return {
            authorized: true,
            reactionHint: 'helpful',
            data: { error: 'Please specify a student name or roll number to look up.' },
          };
        }

        const matches = scope.students.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.rollNo.toLowerCase().includes(q) ||
            s.rollNo.toLowerCase() === q
        );

        if (matches.length === 0) {
          return {
            authorized: true,
            reactionHint: 'alert',
            data: {
              found: false,
              message:
                actor.role === 'Teacher'
                  ? `No student matching "${rawArgs.query}" was found in your assigned class roster.`
                  : `No registered student matching "${rawArgs.query}" was found in the database.`,
            },
          };
        }

        const todayStr = getISTDateString();
        const distinctDates = new Set(scope.attendance.map((a) => a.date)).size;

        if (matches.length > 1 && !matches.some((m) => m.name.toLowerCase() === q || m.rollNo.toLowerCase() === q)) {
          const candidates = matches.slice(0, 10).map((s) => {
            const metrics = computeStudentMetrics(s, scope.attendance, distinctDates);
            const todayRec = scope.attendance.find((a) => a.studentId === s.studentId && a.date === todayStr);
            return {
              ...metrics,
              todayStatus: todayRec ? todayRec.status : 'Absent / Not Marked',
            };
          });

          return {
            authorized: true,
            reactionHint: 'helpful',
            data: {
              multipleMatches: true,
              count: matches.length,
              students: candidates,
            },
            structuredBlocks: [
              {
                type: 'table',
                title: `Matching Students (${matches.length})`,
                columns: ['Roll No', 'Name', 'Department', 'Today', 'Overall %'],
                rows: candidates.map((c) => ({
                  'Roll No': c.rollNo,
                  Name: c.name,
                  Department: c.department,
                  Today: c.todayStatus,
                  'Overall %': `${c.attendancePercentage}%`,
                  _studentId: c.studentId,
                })),
                students: candidates.map((c) => ({
                  studentId: c.studentId,
                  name: c.name,
                  rollNo: c.rollNo,
                  department: c.department,
                  semester: c.semester,
                  section: c.section,
                  status: c.todayStatus,
                  percentage: c.attendancePercentage,
                })),
              },
            ],
          };
        }

        const target =
          matches.find((m) => m.rollNo.toLowerCase() === q || m.name.toLowerCase() === q) || matches[0];
        const dash = dashboardService.getStudentDashboard(target.studentId, month);
        const metrics = computeStudentMetrics(target, scope.attendance, distinctDates);
        const todayRec = scope.attendance.find((a) => a.studentId === target.studentId && a.date === todayStr);
        const history = !('error' in dash) ? dash.history.slice(0, 15) : [];
        const subjectWiseStats = !('error' in dash) ? dash.subjectWiseStats : [];

        return {
          authorized: true,
          reactionHint: todayRec?.status === 'Present' ? 'happy' : 'helpful',
          data: {
            found: true,
            student: {
              studentId: target.studentId,
              name: target.name,
              rollNo: target.rollNo,
              department: target.department,
              semester: target.semester,
              section: target.section,
            },
            todayDate: todayStr,
            todayStatus: todayRec ? todayRec.status : 'Absent (Not Checked In)',
            todayTime: todayRec ? todayRec.time : null,
            attendancePercentage: metrics.attendancePercentage,
            presentDays: metrics.presentDays,
            totalTrackedDays: metrics.totalTrackedDays,
            below75: metrics.attendancePercentage < scope.minThreshold,
            subjectWiseStats,
            recentHistory: history,
          },
          structuredBlocks: [
            {
              type: 'student_card',
              title: `${target.name} · ${target.rollNo}`,
              summaryStats: [
                { label: 'Today', value: todayRec ? todayRec.status : 'Absent' },
                { label: 'Check-In Time', value: todayRec?.time || '-' },
                { label: 'Attendance %', value: `${metrics.attendancePercentage}%` },
                { label: 'Days Present', value: metrics.presentDays },
              ],
              students: [
                {
                  studentId: target.studentId,
                  name: target.name,
                  rollNo: target.rollNo,
                  department: target.department,
                  semester: target.semester,
                  section: target.section,
                  status: todayRec ? todayRec.status : 'Absent',
                  percentage: metrics.attendancePercentage,
                },
              ],
            },
            ...(history.length > 0
              ? [
                  {
                    type: 'table' as const,
                    title: `Recent History · ${target.name}`,
                    columns: ['Date', 'Time', 'Subject', 'Status'],
                    rows: history.slice(0, 8).map((h) => ({
                      Date: h.date,
                      Time: h.time || '-',
                      Subject: h.subject,
                      Status: h.status,
                    })),
                  },
                ]
              : []),
          ],
        };
      }

      case 'get_attendance_rankings_and_threshold': {
        if (actor.role === 'Student') {
          return {
            authorized: false,
            reactionHint: 'alert',
            data: {
              error:
                'Privacy restriction: Students cannot access class rankings or other students’ attendance percentages. Ask about your own attendance percentage instead.',
            },
          };
        }

        const teacherErr = validateTeacherFilterAccess(actor, scope.teacherRecord, {
          department: rawArgs.department,
          classFilter: rawArgs.classFilter,
        });
        if (teacherErr) {
          return { authorized: false, reactionHint: 'alert', data: { error: teacherErr } };
        }

        const mode = rawArgs.mode || 'below_threshold';
        const threshold = typeof rawArgs.threshold === 'number' && rawArgs.threshold > 0 && rawArgs.threshold <= 100
          ? rawArgs.threshold
          : scope.minThreshold;
        const limit = typeof rawArgs.limit === 'number' && rawArgs.limit > 0 ? Math.min(50, rawArgs.limit) : 15;

        const targetStudents = filterStudentsByClassOrDept(scope.students, {
          department: rawArgs.department,
          classFilter: rawArgs.classFilter,
        });

        const distinctDates = new Set(scope.attendance.map((a) => a.date)).size;
        const calculated = targetStudents.map((s) => computeStudentMetrics(s, scope.attendance, distinctDates));

        let filtered = calculated;
        let title = 'Student Attendance Summary';

        if (mode === 'below_threshold') {
          filtered = calculated
            .filter((s) => s.attendancePercentage < threshold)
            .sort((a, b) => a.attendancePercentage - b.attendancePercentage);
          title = `Students Below ${threshold}% Attendance`;
        } else if (mode === 'highest') {
          filtered = [...calculated].sort((a, b) => b.attendancePercentage - a.attendancePercentage);
          title = 'Highest Attendance Students';
        } else if (mode === 'lowest') {
          filtered = [...calculated].sort((a, b) => a.attendancePercentage - b.attendancePercentage);
          title = 'Lowest Attendance Students';
        } else {
          filtered = [...calculated].sort((a, b) => b.attendancePercentage - a.attendancePercentage);
        }

        const sliced = filtered.slice(0, limit);

        return {
          authorized: true,
          reactionHint: mode === 'below_threshold' && sliced.length > 0 ? 'alert' : 'happy',
          data: {
            mode,
            threshold,
            totalInScope: targetStudents.length,
            matchingCount: filtered.length,
            distinctTrackedDates: distinctDates,
            students: sliced,
          },
          structuredBlocks: sliced.length > 0
            ? [
                {
                  type: 'table',
                  title: `${title} (${filtered.length})`,
                  columns: ['Roll No', 'Name', 'Department', 'Present', 'Rate %'],
                  rows: sliced.map((s) => ({
                    'Roll No': s.rollNo,
                    Name: s.name,
                    Department: s.department,
                    Present: `${s.presentDays}/${s.totalTrackedDays}`,
                    'Rate %': `${s.attendancePercentage}%`,
                    _studentId: s.studentId,
                  })),
                  students: sliced.map((s) => ({
                    studentId: s.studentId,
                    name: s.name,
                    rollNo: s.rollNo,
                    department: s.department,
                    semester: s.semester,
                    section: s.section,
                    percentage: s.attendancePercentage,
                  })),
                },
              ]
            : undefined,
        };
      }

      case 'get_subject_and_class_breakdown': {
        if (actor.role === 'Student') {
          if (!actor.studentId) {
            return { authorized: false, reactionHint: 'alert', data: { error: 'Unauthorized.' } };
          }
          const dash = dashboardService.getStudentDashboard(actor.studentId);
          if ('error' in dash) return { authorized: true, data: { error: dash.error } };
          return {
            authorized: true,
            reactionHint: 'helpful',
            data: {
              scope: 'student_personal_subjects',
              subjectWiseStats: dash.subjectWiseStats,
            },
            structuredBlocks: [
              {
                type: 'table',
                title: 'Your Subject-Wise Attendance',
                columns: ['Subject', 'Present', 'Conducted', 'Rate %'],
                rows: dash.subjectWiseStats.map((s) => ({
                  Subject: s.subject,
                  Present: s.present,
                  Conducted: s.conducted,
                  'Rate %': `${s.percentage}%`,
                })),
              },
            ],
          };
        }

        const teacherErr = validateTeacherFilterAccess(actor, scope.teacherRecord, {
          department: rawArgs.department,
          subject: rawArgs.subject,
        });
        if (teacherErr) {
          return { authorized: false, reactionHint: 'alert', data: { error: teacherErr } };
        }

        const groupBy = rawArgs.groupBy || 'subject';
        const targetDate = rawArgs.date ? normalizeDateInput(rawArgs.date) : null;
        if (rawArgs.date && !targetDate) {
          return { authorized: true, reactionHint: 'alert', data: { error: 'Invalid date format. Use YYYY-MM-DD.' } };
        }

        if (groupBy === 'department') {
          if (actor.role === 'Teacher') {
            const deptName = scope.teacherRecord?.department || actor.department || 'Assigned Department';
            const total = scope.students.length;
            const todayStr = targetDate || getISTDateString();
            const presentToday = scope.attendance.filter((a) => a.date === todayStr && a.status === 'Present').length;
            const distinctDates = new Set(scope.attendance.map((a) => a.date)).size;
            let avg = 0;
            if (total > 0 && distinctDates > 0) {
              const sum = scope.students.reduce(
                (acc, s) => acc + computeStudentMetrics(s, scope.attendance, distinctDates).attendancePercentage,
                0
              );
              avg = Math.round(sum / total);
            }
            return {
              authorized: true,
              reactionHint: 'helpful',
              data: {
                scope: 'teacher_department',
                department: deptName,
                studentCount: total,
                presentToday,
                absentToday: Math.max(0, total - presentToday),
                averageAttendanceRate: avg,
              },
            };
          }

          const deptStats = reportService.getDepartmentReportData();
          return {
            authorized: true,
            reactionHint: 'happy',
            data: { departments: deptStats },
            structuredBlocks: [
              {
                type: 'table',
                title: 'Department-Wise Attendance',
                columns: ['Department', 'Students', 'Present Today', 'Absent Today', 'Avg Rate %'],
                rows: deptStats.map((d) => ({
                  Department: d.department,
                  Students: d.studentCount,
                  'Present Today': d.presentToday,
                  'Absent Today': d.absentToday,
                  'Avg Rate %': `${d.averageAttendanceRate}%`,
                })),
              },
            ],
          };
        }

        if (groupBy === 'class') {
          const dateToCheck = targetDate || getISTDateString();
          const distinctDates = new Set(scope.attendance.map((a) => a.date)).size;
          const classSummaries = scope.classes.map((cls) => {
            const clsStudents = scope.students.filter(
              (s) =>
                s.department.toLowerCase() === cls.department.toLowerCase() &&
                s.semester.toLowerCase() === cls.semester.toLowerCase() &&
                s.section.toUpperCase() === cls.section.toUpperCase()
            );
            const clsIds = new Set(clsStudents.map((s) => s.studentId));
            const presentOnDate = scope.attendance.filter(
              (a) => a.date === dateToCheck && a.status === 'Present' && clsIds.has(a.studentId)
            ).length;
            const avgRate =
              clsStudents.length > 0 && distinctDates > 0
                ? Math.round(
                    clsStudents.reduce(
                      (acc, s) => acc + computeStudentMetrics(s, scope.attendance, distinctDates).attendancePercentage,
                      0
                    ) / clsStudents.length
                  )
                : 0;

            return {
              className: cls.name,
              department: cls.department,
              semester: cls.semester,
              section: cls.section,
              teacherName: cls.teacherName || 'Unassigned',
              totalStudents: clsStudents.length,
              presentOnDate,
              absentOnDate: Math.max(0, clsStudents.length - presentOnDate),
              averageRate: avgRate,
            };
          });

          return {
            authorized: true,
            reactionHint: 'happy',
            data: { date: dateToCheck, classes: classSummaries },
            structuredBlocks: [
              {
                type: 'table',
                title: `Class-Wise Attendance (${dateToCheck})`,
                columns: ['Class', 'Students', 'Present', 'Absent', 'Avg Rate %'],
                rows: classSummaries.map((c) => ({
                  Class: `${c.department} · ${c.semester} (${c.section})`,
                  Students: c.totalStudents,
                  Present: c.presentOnDate,
                  Absent: c.absentOnDate,
                  'Avg Rate %': `${c.averageRate}%`,
                })),
              },
            ],
          };
        }

        // groupBy === 'subject'
        const dateFilter = targetDate;
        const subjectNames = Array.from(
          new Set([
            ...(actor.role === 'Teacher' && scope.teacherRecord?.assignedSubjects?.length
              ? scope.teacherRecord.assignedSubjects
              : scope.subjects.map((s) => s.name)),
            ...scope.attendance.map((a) => a.subject).filter((s): s is string => Boolean(s)),
          ])
        );

        const filteredSubjectNames = rawArgs.subject
          ? subjectNames.filter((s) => s.toLowerCase().includes(String(rawArgs.subject).trim().toLowerCase()))
          : subjectNames;

        const subjectStats = filteredSubjectNames.map((subj) => {
          const recs = scope.attendance.filter(
            (a) =>
              (a.subject || '').toLowerCase() === subj.toLowerCase() &&
              (!dateFilter || a.date === dateFilter)
          );
          const present = recs.filter((a) => a.status === 'Present').length;
          const absent = recs.filter((a) => a.status === 'Absent').length;
          const datesConducted = new Set(recs.map((a) => a.date)).size;
          const totalLogs = present + absent;
          const rate = totalLogs > 0 ? Math.round((present / totalLogs) * 100) : 0;

          return {
            subject: subj,
            sessionsOrDays: datesConducted,
            presentMarks: present,
            absentMarks: absent,
            totalRecords: totalLogs,
            attendanceRate: rate,
          };
        });

        return {
          authorized: true,
          reactionHint: 'helpful',
          data: { dateFilter: dateFilter || 'all_dates', subjects: subjectStats },
          structuredBlocks: [
            {
              type: 'table',
              title: dateFilter ? `Subject-Wise Attendance (${dateFilter})` : 'Subject-Wise Attendance',
              columns: ['Subject', 'Days Logged', 'Present', 'Absent', 'Rate %'],
              rows: subjectStats.map((s) => ({
                Subject: s.subject,
                'Days Logged': s.sessionsOrDays,
                Present: s.presentMarks,
                Absent: s.absentMarks,
                'Rate %': `${s.attendanceRate}%`,
              })),
            },
          ],
        };
      }

      case 'compare_dates_or_range_report': {
        const d1 = normalizeDateInput(rawArgs.startDate);
        const d2 = normalizeDateInput(rawArgs.endDate);
        if (!d1 || !d2) {
          return {
            authorized: true,
            reactionHint: 'alert',
            data: { error: 'Both startDate and endDate must be valid YYYY-MM-DD dates.' },
          };
        }

        const teacherErr = validateTeacherFilterAccess(actor, scope.teacherRecord, {
          department: rawArgs.department,
          subject: rawArgs.subject,
        });
        if (teacherErr) {
          return { authorized: false, reactionHint: 'alert', data: { error: teacherErr } };
        }

        const compareMode = rawArgs.compareMode || 'date_range_trend';
        const targetStudents = filterStudentsByClassOrDept(scope.students, { department: rawArgs.department });
        const targetIds = new Set(targetStudents.map((s) => s.studentId));
        const filteredAtt = scope.attendance.filter(
          (a) =>
            targetIds.has(a.studentId) &&
            (!rawArgs.subject || (a.subject || '').toLowerCase().includes(String(rawArgs.subject).trim().toLowerCase()))
        );

        if (compareMode === 'compare_two_dates') {
          const total = targetStudents.length;
          const p1 = filteredAtt.filter((a) => a.date === d1 && a.status === 'Present').length;
          const p2 = filteredAtt.filter((a) => a.date === d2 && a.status === 'Present').length;
          const r1 = total > 0 ? Math.round((p1 / total) * 100) : 0;
          const r2 = total > 0 ? Math.round((p2 / total) * 100) : 0;

          return {
            authorized: true,
            reactionHint: r2 >= r1 ? 'happy' : 'alert',
            data: {
              compareMode: 'compare_two_dates',
              totalStudents: total,
              dateA: { date: d1, present: p1, absent: Math.max(0, total - p1), rate: r1 },
              dateB: { date: d2, present: p2, absent: Math.max(0, total - p2), rate: r2 },
              presentDifference: p2 - p1,
              rateDifferencePct: r2 - r1,
            },
            structuredBlocks: [
              {
                type: 'table',
                title: `Date Comparison: ${d1} vs ${d2}`,
                columns: ['Date', 'Present', 'Absent', 'Total', 'Rate %'],
                rows: [
                  { Date: d1, Present: p1, Absent: Math.max(0, total - p1), Total: total, 'Rate %': `${r1}%` },
                  { Date: d2, Present: p2, Absent: Math.max(0, total - p2), Total: total, 'Rate %': `${r2}%` },
                ],
              },
            ],
          };
        }

        const start = d1 <= d2 ? d1 : d2;
        const end = d1 <= d2 ? d2 : d1;
        const rangeRecords = filteredAtt.filter((a) => a.date >= start && a.date <= end);
        const datesInRange = Array.from(new Set(rangeRecords.map((a) => a.date))).sort();
        const totalStudents = targetStudents.length;

        const dailySummary = datesInRange.map((dt) => {
          const present = rangeRecords.filter((r) => r.date === dt && r.status === 'Present').length;
          const absent = Math.max(0, totalStudents - present);
          const rate = totalStudents > 0 ? Math.round((present / totalStudents) * 100) : 0;
          return { date: dt, present, absent, rate };
        });

        return {
          authorized: true,
          reactionHint: 'helpful',
          data: {
            startDate: start,
            endDate: end,
            totalStudentsInScope: totalStudents,
            activeDaysInRange: datesInRange.length,
            totalRecordsInRange: rangeRecords.length,
            dailyBreakdown: dailySummary.slice(-20),
          },
          structuredBlocks: dailySummary.length > 0
            ? [
                {
                  type: 'table',
                  title: `Attendance Report (${start} to ${end})`,
                  columns: ['Date', 'Present', 'Absent', 'Rate %'],
                  rows: dailySummary.slice(-15).map((d) => ({
                    Date: d.date,
                    Present: d.present,
                    Absent: d.absent,
                    'Rate %': `${d.rate}%`,
                  })),
                },
              ]
            : undefined,
        };
      }

      case 'search_students': {
        if (actor.role === 'Student') {
          return {
            authorized: false,
            reactionHint: 'alert',
            data: { error: 'Privacy restriction: Students cannot search other students in the directory.' },
          };
        }

        const q = String(rawArgs.query || '').trim().toLowerCase();
        if (!q) {
          return { authorized: true, data: { students: [], count: 0 }, reactionHint: 'helpful' };
        }

        const matches = scope.students
          .filter(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.rollNo.toLowerCase().includes(q) ||
              s.department.toLowerCase().includes(q)
          )
          .slice(0, 15);

        const distinctDates = new Set(scope.attendance.map((a) => a.date)).size;
        const results = matches.map((s) => computeStudentMetrics(s, scope.attendance, distinctDates));

        return {
          authorized: true,
          reactionHint: results.length > 0 ? 'happy' : 'helpful',
          data: { count: results.length, students: results },
          structuredBlocks: results.length > 0
            ? [
                {
                  type: 'table',
                  title: `Student Search Results (${results.length})`,
                  columns: ['Roll No', 'Name', 'Department', 'Class', 'Rate %'],
                  rows: results.map((s) => ({
                    'Roll No': s.rollNo,
                    Name: s.name,
                    Department: s.department,
                    Class: `${s.semester} (${s.section})`,
                    'Rate %': `${s.attendancePercentage}%`,
                    _studentId: s.studentId,
                  })),
                  students: results.map((s) => ({
                    studentId: s.studentId,
                    name: s.name,
                    rollNo: s.rollNo,
                    department: s.department,
                    semester: s.semester,
                    section: s.section,
                    percentage: s.attendancePercentage,
                  })),
                },
              ]
            : undefined,
        };
      }

      default:
        return {
          authorized: true,
          reactionHint: 'alert',
          data: { error: `Unknown tool "${toolName}".` },
        };
    }
  },

  /**
   * Builds role-scoped quick context & suggested starter prompts for the UI
   */
  getWelcomeContext(actor: ChatbotActor) {
    const todayStr = getISTDateString();

    if (actor.role === 'Student') {
      const dash = actor.studentId ? dashboardService.getStudentDashboard(actor.studentId) : null;
      const hasError = !dash || 'error' in dash;
      return {
        role: actor.role,
        todayDate: todayStr,
        quickStats: hasError
          ? []
          : [
              { label: 'Today', value: dash.stats.todayStatus },
              { label: 'Monthly %', value: `${dash.stats.attendancePercentage}%` },
              { label: 'Overall %', value: `${dash.stats.overall.attendancePercentage}%` },
            ],
        suggestedQuestions: [
          'What is my attendance percentage?',
          'Am I marked present today?',
          'Show my attendance history',
          'Which subjects have my lowest attendance?',
          'How do I mark attendance with the live camera?',
        ],
        filters: {
          subjects: hasError ? [] : dash.subjectWiseStats.map((s) => s.subject),
          classes: [],
        },
      };
    }

    if (actor.role === 'Teacher') {
      const dash = actor.teacherId ? dashboardService.getTeacherDashboard(actor.teacherId) : null;
      const hasError = !dash || 'error' in dash;
      return {
        role: actor.role,
        todayDate: todayStr,
        quickStats: hasError
          ? []
          : [
              { label: 'Class Size', value: dash.stats.totalStudents },
              { label: 'Present Today', value: dash.stats.presentToday },
              { label: 'Absent Today', value: dash.stats.absentToday },
              { label: 'Rate', value: `${dash.stats.attendancePercentage}%` },
            ],
        suggestedQuestions: [
          'Who is absent in my class today?',
          'Show today’s attendance summary',
          'Which students have attendance below 75%?',
          'Show subject-wise attendance',
          'Compare attendance between yesterday and today',
        ],
        filters: {
          subjects: hasError ? [] : dash.teacher.assignedSubjects || [],
          classes: hasError ? [] : [dash.stats.assignedClass],
        },
      };
    }

    const adminDash = dashboardService.getAdminDashboard();
    return {
      role: actor.role,
      todayDate: todayStr,
      quickStats: [
        { label: 'Students', value: adminDash.stats.totalStudents },
        { label: 'Teachers', value: adminDash.stats.totalTeachers },
        { label: 'Present Today', value: adminDash.stats.presentToday },
        { label: 'Overall Rate', value: `${adminDash.stats.averageAttendance}%` },
      ],
      suggestedQuestions: [
        'Who is absent today?',
        'What is the overall attendance percentage?',
        'Show students below 75% attendance',
        'Show department-wise attendance',
        'Identify 7-day attendance trends',
      ],
      filters: {
        subjects: dbStore.getSubjects().map((s) => s.name),
        classes: dbStore.getClasses().map((c) => c.name),
      },
    };
  },
};
