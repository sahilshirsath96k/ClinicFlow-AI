import { randomUUID } from 'node:crypto';
import type { AssistantChatResponse, AuthUser, ToolExecutionEvent } from '../../shared/types.js';
import type { ClinicRepository } from '../repositories/types.js';
import { CLINICFLOW_TOOL_DECLARATIONS, executeAgentTool } from './agentTools.js';
import {
  classifyGeminiError,
  getConfiguredGeminiModel,
  getGeminiClient,
  isGeminiConfigured,
  validateConfiguredModel,
  withBoundedRetry,
} from './geminiClient.js';
import { evaluateEmergencySigns } from './safetyService.js';

interface SessionMemory {
  userId: string;
  previousInteractionId?: string;
  recentTurns: Array<{ role: 'user' | 'assistant'; text: string }>;
  updatedAt: number;
}

const sessionStore = new Map<string, SessionMemory>();

const SYSTEM_INSTRUCTION = `You are ClinicFlow Assistant, a helpful, concise digital clinic receptionist for ClinicFlow AI (timezone: Asia/Kolkata).
Strict medical safety rules:
- You are NOT a doctor. NEVER diagnose diseases, prescribe medications, recommend dosages, or claim symptoms prove a condition.
- NEVER claim an automated check rules out an emergency.
- Always rely ONLY on actual tool results for doctor lists, slots, appointments, and confirmations. Never invent slots or booking IDs.
Workflows:
1. Appointment booking: Identify specialization (ask if missing) -> call search_doctors -> show real doctors -> call check_availability -> show real IST slots -> summarize booking and ask explicit confirmation -> ONLY then call book_appointment(confirmed=true).
2. Symptom collection: Ask structured follow-up questions (duration, severity Mild/Moderate/Severe, associated symptoms, optional medical history/medications) -> call check_emergency_signs -> call collect_symptoms -> call generate_doctor_summary -> confirm saved for doctor review.
Keep replies concise, structured, and warm.`;

function getOrCreateSession(userId: string, requestedSessionId?: string): { sessionId: string; memory: SessionMemory } {
  if (requestedSessionId) {
    const existing = sessionStore.get(requestedSessionId);
    if (existing && existing.userId === userId) {
      return { sessionId: requestedSessionId, memory: existing };
    }
  }
  const sessionId = randomUUID();
  const memory: SessionMemory = {
    userId,
    recentTurns: [],
    updatedAt: Date.now(),
  };
  sessionStore.set(sessionId, memory);
  return { sessionId, memory };
}

function appendSessionTurn(memory: SessionMemory, role: 'user' | 'assistant', text: string): void {
  memory.recentTurns.push({ role, text: text.slice(0, 800) });
  // Retain only recent 8 turns to optimize Gemini free-tier token consumption
  if (memory.recentTurns.length > 8) {
    memory.recentTurns = memory.recentTurns.slice(-8);
  }
  memory.updatedAt = Date.now();
}

export class AgentService {
  constructor(private repo: ClinicRepository) {}

  async handleChat(
    actor: AuthUser,
    message: string,
    requestedSessionId?: string
  ): Promise<AssistantChatResponse> {
    const { sessionId, memory } = getOrCreateSession(actor.id, requestedSessionId);
    const trimmed = message.trim();

    // Deterministic immediate safety pre-screen (never delay emergency guidance)
    const preScreen = evaluateEmergencySigns(trimmed);
    if (preScreen.isEmergency) {
      appendSessionTurn(memory, 'user', trimmed);
      appendSessionTurn(memory, 'assistant', preScreen.emergencyMessage!);
      await this.repo.recordAuditLog(actor.id, 'EMERGENCY_SCREEN_TRIGGERED', 'assistant_chat', sessionId);
      return {
        sessionId,
        reply: preScreen.emergencyMessage!,
        toolsExecuted: [
          {
            name: 'check_emergency_signs',
            label: 'Screening safety warning signs...',
            status: 'completed',
            summary: preScreen.flags.join('; '),
          },
        ],
        emergencyAlert: {
          triggered: true,
          message: preScreen.emergencyMessage!,
          flags: preScreen.flags,
        },
        suggestedActions: [{ label: 'View My Appointments', path: '/patient/appointments' }],
      };
    }

    const modelValidation = validateConfiguredModel();
    if (!isGeminiConfigured() || !modelValidation.ok) {
      const errorMsg = !isGeminiConfigured()
        ? 'ClinicFlow AI assistant is temporarily unavailable because GEMINI_API_KEY is not configured on the server. You can continue using Find Doctors, Book Appointment, and Symptom Intake forms.'
        : modelValidation.error!;
      return {
        sessionId,
        reply: errorMsg,
        toolsExecuted: [],
        emergencyAlert: null,
        quotaFallback: true,
        errorCode: !isGeminiConfigured() ? 'API_KEY_ERROR' : 'MODEL_UNAVAILABLE',
        suggestedActions: [
          { label: 'Book Appointment', path: '/patient/book' },
          { label: 'Submit Symptoms', path: '/patient/symptoms' },
        ],
      };
    }

    const ai = getGeminiClient();
    const model = getConfiguredGeminiModel();
    const toolsExecuted: ToolExecutionEvent[] = [];
    let latestEmergencyAlert: AssistantChatResponse['emergencyAlert'] = null;

    try {
      const contextHeader = memory.previousInteractionId
        ? trimmed
        : memory.recentTurns.length > 0
          ? `Recent conversation:\n${memory.recentTurns
              .map((t) => `${t.role === 'user' ? 'Patient' : 'Assistant'}: ${t.text}`)
              .join('\n')}\n\nPatient (${actor.fullName}): ${trimmed}`
          : `Patient (${actor.fullName}): ${trimmed}`;

      let interaction = await withBoundedRetry(() =>
        ai.interactions.create({
          model,
          input: contextHeader,
          system_instruction: SYSTEM_INSTRUCTION,
          tools: CLINICFLOW_TOOL_DECLARATIONS,
          ...(memory.previousInteractionId
            ? { previous_interaction_id: memory.previousInteractionId }
            : {}),
        })
      );

      // Execute up to 4 rounds of server-side function calling
      for (let round = 0; round < 4; round++) {
        const calls = (interaction.steps ?? []).filter(
          (s): s is Extract<typeof s, { type: 'function_call' }> => s.type === 'function_call'
        );
        if (calls.length === 0) break;

        const resultSteps: Array<{
          type: 'function_result';
          call_id: string;
          name: string;
          result: string;
        }> = [];
        for (const call of calls) {
          const args =
            call.arguments && typeof call.arguments === 'object'
              ? (call.arguments as Record<string, unknown>)
              : {};
          const executed = await executeAgentTool(call.name, args, actor, this.repo);
          toolsExecuted.push(executed.event);
          if (executed.emergencyAlert?.triggered) {
            latestEmergencyAlert = executed.emergencyAlert;
          }
          resultSteps.push({
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(executed.output),
          });
        }

        const prevId = interaction.id;
        interaction = await withBoundedRetry(() =>
          ai.interactions.create({
            model,
            previous_interaction_id: prevId,
            input: resultSteps,
            system_instruction: SYSTEM_INSTRUCTION,
            tools: CLINICFLOW_TOOL_DECLARATIONS,
          })
        );
      }

      memory.previousInteractionId = interaction.id;
      const replyText =
        interaction.output_text?.trim() ||
        'I have processed your request. Please check your appointments or symptom submissions for the latest details.';

      appendSessionTurn(memory, 'user', trimmed);
      appendSessionTurn(memory, 'assistant', replyText);

      return {
        sessionId,
        reply: latestEmergencyAlert ? `${latestEmergencyAlert.message}\n\n${replyText}` : replyText,
        toolsExecuted,
        emergencyAlert: latestEmergencyAlert,
        suggestedActions: [
          { label: 'My Appointments', path: '/patient/appointments' },
          { label: 'Symptom Form', path: '/patient/symptoms' },
        ],
      };
    } catch (err) {
      // If stateful previous_interaction_id expired, clear it so next message recovers cleanly
      memory.previousInteractionId = undefined;
      const classified = classifyGeminiError(err);
      return {
        sessionId,
        reply: classified.message,
        toolsExecuted,
        emergencyAlert: latestEmergencyAlert,
        quotaFallback: true,
        errorCode: classified.code,
        suggestedActions: [
          { label: 'Book Appointment', path: '/patient/book' },
          { label: 'Submit Symptoms', path: '/patient/symptoms' },
        ],
      };
    }
  }
}
