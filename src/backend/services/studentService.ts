import { dbStore, Student } from '../core/db';
import { hashPassword } from '../core/security';
import { extractFaceEmbedding } from '../recognition/recognitionService';

export const studentService = {
  async registerStudent(data: {
    name: string;
    rollNo: string;
    email?: string;
    department: string;
    semester?: string;
    section?: string;
    password?: string;
    photoURL: string; // Base64 or URL
  }): Promise<Student | { error: string }> {
    // Check if student with same Roll Number exists
    const existing = dbStore.getStudentByRollNo(data.rollNo);
    if (existing) {
      return { error: `Student with Roll Number ${data.rollNo.toUpperCase()} is already registered.` };
    }

    const studentId = `STU_${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const passwordHash = hashPassword(data.password || 'student123');
    const embedding = extractFaceEmbedding(data.photoURL);

    const newStudent: Student = {
      studentId,
      name: data.name.trim(),
      rollNo: data.rollNo.trim().toUpperCase(),
      email: data.email?.trim() || `${data.rollNo.toLowerCase()}@student.university.edu`,
      department: data.department.trim(),
      semester: data.semester || 'Semester 4',
      section: data.section || 'A',
      passwordHash,
      photoURL: data.photoURL,
      embedding,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    dbStore.addStudent(newStudent);
    return newStudent;
  },

  getAllStudents(filter?: { department?: string; semester?: string }) {
    let list = dbStore.getStudents();
    if (filter?.department) {
      list = list.filter(s => s.department.toLowerCase() === filter.department?.toLowerCase());
    }
    if (filter?.semester) {
      list = list.filter(s => s.semester.toLowerCase() === filter.semester?.toLowerCase());
    }
    return list.map(({ passwordHash, embedding, ...rest }) => rest);
  },

  getStudentById(id: string) {
    const student = dbStore.getStudentById(id);
    if (!student) return null;
    const { passwordHash, embedding, ...rest } = student;
    return rest;
  },

  updateStudent(id: string, data: any) {
    const updates: any = { ...data };
    if (updates.rollNo) {
      updates.rollNo = updates.rollNo.toUpperCase();
    }
    if (updates.password) {
      updates.passwordHash = hashPassword(updates.password);
      delete updates.password;
    }
    if (updates.photoURL) {
      updates.embedding = extractFaceEmbedding(updates.photoURL);
    }
    return dbStore.updateStudent(id, updates);
  },

  deleteStudent(id: string) {
    return dbStore.deleteStudent(id);
  }
};

