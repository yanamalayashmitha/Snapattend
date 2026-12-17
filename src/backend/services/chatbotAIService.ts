import { GoogleGenAI } from '@google/genai';
import {
  chatbotToolsService,
  ChatbotActor,
  StructuredBlock,
} from './chatbotToolsService';
import { getISTDateString } from '../../utils/dateUtils';

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatbotResponsePayload {
  reply: string;
  reaction: 'happy' | 'thinking' | 'alert' | 'helpful' | 'celebrate';
  structuredData: StructuredBlock[];
  toolsUsed: string[];
  timestamp: string;
}

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const PRIMARY_TIMEOUT_MS = 30000;
const FALLBACK_TIMEOUT_MS = 60000;
const PRIMARY_COOLDOWN_MS = 5 * 60 * 1000;
const MAX_TOOL_TURNS = 5;

let aiClient: GoogleGenAI | null = null;
let primaryCooldownUntil = 0;

function getAIClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function isRetryableWithFallback(err: any): boolean {
  const status = err?.status || err?.statusCode;
  const msg = String(err?.message || err?.body || '');
  return (
    status === 429 ||
    status === 503 ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('too_many_requests') ||
    msg.includes('Rate limit exceeded') ||
    msg.includes('service_unavailable') ||
    msg.includes('high demand') ||
    msg.includes('took too long to respond')
  );
}

function buildSystemInstruction(
  actor: ChatbotActor,
  contextHints?: { date?: string; subject?: string; classFilter?: string }
): string {
  const todayIST = getISTDateString();
  const roleScopeDescription =
    actor.role === 'Student'
      ? `You are speaking with a Student (${actor.name}). STRICT RULE: Students may ONLY access their own personal attendance stats, today status, subject breakdown, and personal attendance history. If they ask for other students' names, class-wide present/absent lists, or teacher/admin reports, politely refuse due to student privacy rules.`
      : actor.role === 'Teacher'
      ? `You are speaking with a Teacher (${actor.name}, Department: ${actor.department || 'N/A'}, Assigned Class: ${actor.assignedClass || 'Department Class'}, Assigned Subjects: ${(actor.assignedSubjects || []).join(', ') || 'General'}). STRICT RULE: Teachers may ONLY access attendance data for their authorized class, department, and assigned subjects.`
      : `You are speaking with an Administrator (${actor.name}). Administrators have institution-wide access to student/teacher totals, attendance percentages, department/class/subject breakdowns, trends, and date-range reports.`;

  const activeFilterNote =
    contextHints && (contextHints.date || contextHints.subject || contextHints.classFilter)
      ? `\nActive user UI filters (use when relevant unless user asks otherwise): Date=${contextHints.date || todayIST}${contextHints.subject ? `, Subject=${contextHints.subject}` : ''}${contextHints.classFilter ? `, Class=${contextHints.classFilter}` : ''}.`
      : '';

  return `You are **SnapBot – Your Smart Attendance Assistant**, the official AI assistant inside the **SnapAttend** AI-based facial recognition attendance platform.

Current Date (IST): ${todayIST}
${roleScopeDescription}${activeFilterNote}

Core Rules:
1. **ZERO FABRICATION**: NEVER invent student names, roll numbers, counts, dates, or percentages. Always call the appropriate backend tool(s) to retrieve real database facts before answering any attendance, student, teacher, class, or statistics question.
2. **CONVERSATIONAL & SPELLING TOLERANT**: Understand casual phrasing, spelling typos (e.g. "attandance", "absnt", "studnts"), and follow-up questions referencing earlier turns.
3. **HOW TO USE SNAPATTEND**: When asked how SnapAttend works, explain accurately:
   - Facial recognition check-in runs via the **Biometric Scanner** (webcam capture or photo upload, with continuous auto-scan in Teacher Classroom Console).
   - Teachers can start/end subject sessions, mark or adjust daily attendance sheets, and export CSV reports.
   - Students can view their monthly/overall attendance percentage, subject breakdown, calendar, and CSV export on their dashboard.
   - Admins manage students, teachers, class assignments, departments, subjects, thresholds (75% default), and reports.
4. **CLEAR FORMATTING**: Keep replies crisp, accurate, and easy to scan. Summarize totals clearly (e.g., "There are X students present today") and use clean markdown tables or bullet lists when presenting records. Never expose passwords, tokens, hashes, or internal database paths.
5. **EMPTY OR UNAVAILABLE DATA**: If the database has no matching records or 0 registered students for a query, explicitly state that instead of guessing.`;
}

function extractTextFromInteraction(interaction: any): string {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  const textParts: string[] = [];
  for (const step of steps) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === 'text' && typeof block.text === 'string') {
          textParts.push(block.text);
        }
      }
    }
  }
  return textParts.join('\n').trim();
}

async function runInteractionLoop(params: {
  ai: GoogleGenAI;
  model: string;
  timeoutMs: number;
  actor: ChatbotActor;
  initialInput: any[];
  systemInstruction: string;
  tools: any[];
  message: string;
}): Promise<ChatbotResponsePayload> {
  const { ai, model, timeoutMs, actor, initialInput, systemInstruction, tools, message } = params;

  const collectedBlocks: StructuredBlock[] = [];
  const toolsUsed: string[] = [];
  let finalReaction: ChatbotResponsePayload['reaction'] = 'helpful';
  let finalReply = '';

  let previousInteractionId: string | undefined;
  let nextInput: any = initialInput;

  for (let stepIdx = 0; stepIdx < MAX_TOOL_TURNS; stepIdx++) {
    const interaction: any = await withTimeout(
      ai.interactions.create({
        model,
        ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {}),
        input: nextInput,
        system_instruction: systemInstruction,
        tools,
        generation_config: {
          thinking_level: 'low',
        },
      }),
      timeoutMs,
      'SnapBot took too long to respond. Please try again.'
    );

    const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
    const functionCalls = steps.filter((s: any) => s?.type === 'function_call');

    if (functionCalls.length === 0) {
      finalReply = extractTextFromInteraction(interaction);
      break;
    }

    let deniedErrorMessage: string | null = null;

    const resultSteps = await Promise.all(
      functionCalls.map(async (call: any) => {
        const fnName = String(call.name || '');
        const fnArgs =
          call.arguments && typeof call.arguments === 'object' ? call.arguments : {};
        toolsUsed.push(fnName);

        const outcome = await chatbotToolsService.executeTool(actor, fnName, fnArgs);
        if (outcome.structuredBlocks && outcome.structuredBlocks.length > 0) {
          collectedBlocks.push(...outcome.structuredBlocks);
        }
        if (!outcome.authorized) {
          finalReaction = 'alert';
          if (typeof outcome.data?.error === 'string' && !deniedErrorMessage) {
            deniedErrorMessage = outcome.data.error;
          }
        } else if (outcome.reactionHint === 'alert') {
          finalReaction = 'alert';
        } else if (outcome.reactionHint === 'happy' && finalReaction !== 'alert') {
          finalReaction = 'happy';
        }

        return {
          type: 'function_result' as const,
          call_id: call.id,
          name: fnName,
          result: JSON.stringify(outcome.data),
        };
      })
    );

    if (deniedErrorMessage && collectedBlocks.length === 0) {
      finalReply = deniedErrorMessage;
      break;
    }

    previousInteractionId = interaction.id;
    nextInput = resultSteps;
  }

  if (!finalReply) {
    finalReply =
      collectedBlocks.length > 0
        ? 'Here are the attendance details retrieved from your database.'
        : 'I could not complete that request right now. Please rephrase your question or try again.';
  }

  if (toolsUsed.length === 0 && /thank|thanks|awesome|great/i.test(message)) {
    finalReaction = 'celebrate';
  }

  return {
    reply: finalReply,
    reaction: finalReaction,
    structuredData: collectedBlocks,
    toolsUsed: Array.from(new Set(toolsUsed)),
    timestamp: new Date().toISOString(),
  };
}

export const chatbotAIService = {
  async processMessage(params: {
    actor: ChatbotActor;
    message: string;
    history?: ChatHistoryTurn[];
    filters?: { date?: string; subject?: string; classFilter?: string };
  }): Promise<ChatbotResponsePayload> {
    const ai = getAIClient();
    if (!ai) {
      const err: any = new Error(
        'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.'
      );
      err.statusCode = 503;
      throw err;
    }

    const { actor, message, history = [], filters } = params;
    const tools = chatbotToolsService.getRoleToolDeclarations(actor.role) as any[];
    const systemInstruction = buildSystemInstruction(actor, filters);

    const initialInput: any[] = [];
    for (const turn of history.slice(-10)) {
      const cleanText = String(turn.text || '').trim();
      if (!cleanText) continue;
      if (turn.role === 'user') {
        initialInput.push({
          type: 'user_input',
          content: [{ type: 'text', text: cleanText.slice(0, 1500) }],
        });
      } else {
        initialInput.push({
          type: 'model_output',
          content: [{ type: 'text', text: cleanText.slice(0, 2500) }],
        });
      }
    }

    initialInput.push({
      type: 'user_input',
      content: [{ type: 'text', text: message }],
    });

    const useFallbackDirectly = Date.now() < primaryCooldownUntil;
    if (useFallbackDirectly) {
      try {
        return await runInteractionLoop({
          ai,
          model: FALLBACK_MODEL,
          timeoutMs: FALLBACK_TIMEOUT_MS,
          actor,
          initialInput,
          systemInstruction,
          tools,
          message,
        });
      } catch (fallbackErr: any) {
        return normalizeAndThrowAIError(fallbackErr);
      }
    }

    try {
      return await runInteractionLoop({
        ai,
        model: PRIMARY_MODEL,
        timeoutMs: PRIMARY_TIMEOUT_MS,
        actor,
        initialInput,
        systemInstruction,
        tools,
        message,
      });
    } catch (primaryErr: any) {
      if (isRetryableWithFallback(primaryErr)) {
        primaryCooldownUntil = Date.now() + PRIMARY_COOLDOWN_MS;
        try {
          return await runInteractionLoop({
            ai,
            model: FALLBACK_MODEL,
            timeoutMs: FALLBACK_TIMEOUT_MS,
            actor,
            initialInput,
            systemInstruction,
            tools,
            message,
          });
        } catch (fallbackErr: any) {
          return normalizeAndThrowAIError(fallbackErr);
        }
      }
      return normalizeAndThrowAIError(primaryErr);
    }
  },
};

function normalizeAndThrowAIError(apiErr: any): never {
  const msg = String(apiErr?.message || 'AI service error');
  const status = apiErr?.status || apiErr?.statusCode;
  if (status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    const err: any = new Error(
      'AI service authentication failed. Please check your GEMINI_API_KEY in Settings > Secrets.'
    );
    err.statusCode = 502;
    throw err;
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('too_many_requests')) {
    const err: any = new Error(
      'AI service rate limit reached. Please wait a moment and retry your message.'
    );
    err.statusCode = 429;
    throw err;
  }
  if (status === 503 || msg.includes('service_unavailable') || msg.includes('high demand')) {
    const err: any = new Error(
      'SnapBot’s AI service is temporarily busy due to high demand. Please wait a few seconds and retry.'
    );
    err.statusCode = 503;
    throw err;
  }
  throw apiErr;
}
