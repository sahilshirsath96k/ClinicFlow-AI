import { GoogleGenAI } from '@google/genai';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const DISALLOWED_EXPENSIVE_MODELS = new Set([
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-pro',
  'gemini-4-neon',
  'gemini-4-carbon',
  'gemini-4-argon',
  'gemini-3.1-pro-preview',
]);

export function getConfiguredGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return configured;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function validateConfiguredModel(): { ok: boolean; model: string; error?: string } {
  const model = getConfiguredGeminiModel();
  if (DISALLOWED_EXPENSIVE_MODELS.has(model)) {
    return {
      ok: false,
      model,
      error: `Configured GEMINI_MODEL (${model}) is disallowed by free-quota policy. Set GEMINI_MODEL=gemini-3.5-flash-lite.`,
    };
  }
  return { ok: true, model };
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export interface ClassifiedGeminiError {
  code: 'QUOTA_EXHAUSTED' | 'MODEL_UNAVAILABLE' | 'API_KEY_ERROR' | 'UPSTREAM_ERROR';
  status: number;
  message: string;
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
  const raw = err instanceof Error ? err.message : String(err);
  console.error('[Gemini API Error]', raw);
  const lower = raw.toLowerCase();

  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      code: 'QUOTA_EXHAUSTED',
      status: 429,
      message:
        'ClinicFlow AI assistant has reached its temporary AI quota limit. Standard appointment booking, rescheduling, and symptom intake forms remain fully available.',
    };
  }
  if (lower.includes('404') || lower.includes('not_found') || lower.includes('unsupported model')) {
    return {
      code: 'MODEL_UNAVAILABLE',
      status: 503,
      message: `Configured Gemini model (${getConfiguredGeminiModel()}) is unavailable for this API project. Check GEMINI_MODEL configuration.`,
    };
  }
  if (
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key')
  ) {
    return {
      code: 'API_KEY_ERROR',
      status: 503,
      message: 'Gemini API key is missing or invalid in server configuration.',
    };
  }

  return {
    code: 'UPSTREAM_ERROR',
    status: 502,
    message: 'AI assistant is temporarily unavailable. Please use the standard appointment and symptom forms.',
  };
}

export async function withBoundedRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const classified = classifyGeminiError(err);
    // Bounded single retry only for transient upstream/429 glitches after short delay
    if (classified.code === 'UPSTREAM_ERROR') {
      await new Promise((r) => setTimeout(r, 400));
      return await fn();
    }
    throw err;
  }
}
