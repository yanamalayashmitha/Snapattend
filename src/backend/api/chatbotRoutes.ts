import { Router, Response } from 'express';
import { authenticateAny, AuthenticatedRequest } from '../core/authMiddleware';
import { dbStore } from '../core/db';
import { chatbotToolsService, ChatbotActor } from '../services/chatbotToolsService';
import { chatbotAIService, ChatHistoryTurn } from '../services/chatbotAIService';

const router = Router();
const inFlightRequests = new Set<string>();

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function resolveAuthenticatedActor(req: AuthenticatedRequest): ChatbotActor | null {
  if (req.admin) {
    return {
      role: 'Admin',
      uid: req.admin.uid,
      name: req.admin.name,
    };
  }
  if (req.teacher) {
    const fullTeacher = dbStore.getTeacherById(req.teacher.teacherId);
    return {
      role: 'Teacher',
      teacherId: req.teacher.teacherId,
      name: fullTeacher?.name || req.teacher.name,
      department: fullTeacher?.department || req.teacher.department,
      assignedClass: fullTeacher?.assignedClass,
      assignedClassDept: fullTeacher?.assignedClassDept,
      assignedClassSemester: fullTeacher?.assignedClassSemester,
      assignedClassSection: fullTeacher?.assignedClassSection,
      assignedSubjects: fullTeacher?.assignedSubjects || req.teacher.assignedSubjects || [],
    };
  }
  if (req.student) {
    return {
      role: 'Student',
      studentId: req.student.studentId,
      name: req.student.name,
      department: req.student.department,
    };
  }
  return null;
}

function getActorKey(actor: ChatbotActor): string {
  if (actor.role === 'Admin') return `admin:${actor.uid}`;
  if (actor.role === 'Teacher') return `teacher:${actor.teacherId}`;
  return `student:${actor.studentId}`;
}

/**
 * GET /api/chatbot/context
 * Returns role-scoped quick stats, suggested prompts, and available filters
 */
router.get('/context', authenticateAny, (req: AuthenticatedRequest, res: Response) => {
  const actor = resolveAuthenticatedActor(req);
  if (!actor) {
    return res.status(401).json({ error: 'Authentication required for SnapBot.' });
  }

  const context = chatbotToolsService.getWelcomeContext(actor);
  return res.json(context);
});

/**
 * POST /api/chatbot/message
 * Sends a natural-language query to SnapBot and returns AI response + structured database results
 */
router.post('/message', authenticateAny, async (req: AuthenticatedRequest, res: Response) => {
  const actor = resolveAuthenticatedActor(req);
  if (!actor) {
    return res.status(401).json({ error: 'Authentication required for SnapBot.' });
  }

  const { message, history, filters } = req.body || {};

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Please enter a message for SnapBot.' });
  }

  const cleanMessage = message.trim();
  if (cleanMessage.length > 1500) {
    return res.status(400).json({ error: 'Message is too long. Please keep questions under 1500 characters.' });
  }

  // Validate optional filters
  const sanitizedFilters: { date?: string; subject?: string; classFilter?: string } = {};
  if (filters && typeof filters === 'object') {
    if (typeof filters.date === 'string' && filters.date.trim()) {
      const d = filters.date.trim();
      if (!DATE_REGEX.test(d)) {
        return res.status(400).json({ error: 'Invalid date filter format. Expected YYYY-MM-DD.' });
      }
      sanitizedFilters.date = d;
    }
    if (typeof filters.subject === 'string' && filters.subject.trim()) {
      sanitizedFilters.subject = filters.subject.trim().slice(0, 120);
    }
    if (typeof filters.classFilter === 'string' && filters.classFilter.trim()) {
      sanitizedFilters.classFilter = filters.classFilter.trim().slice(0, 120);
    }
  }

  // Sanitize conversation history
  const sanitizedHistory: ChatHistoryTurn[] = [];
  if (Array.isArray(history)) {
    for (const item of history.slice(-10)) {
      if (
        item &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.text === 'string' &&
        item.text.trim()
      ) {
        sanitizedHistory.push({
          role: item.role,
          text: item.text.trim().slice(0, 2500),
        });
      }
    }
  }

  const dedupeKey = `${getActorKey(actor)}::${cleanMessage.toLowerCase()}`;
  if (inFlightRequests.has(dedupeKey)) {
    return res.status(429).json({ error: 'A matching question is already being processed. Please wait a moment.' });
  }

  inFlightRequests.add(dedupeKey);
  try {
    const result = await chatbotAIService.processMessage({
      actor,
      message: cleanMessage,
      history: sanitizedHistory,
      filters: sanitizedFilters,
    });
    return res.json(result);
  } catch (error: any) {
    console.error('SnapBot error:', error?.message || error);
    const statusCode = error?.statusCode && Number.isInteger(error.statusCode) ? error.statusCode : 500;
    return res.status(statusCode).json({
      error: error?.message || 'SnapBot encountered an issue processing your request. Please try again.',
    });
  } finally {
    inFlightRequests.delete(dedupeKey);
  }
});

export default router;
