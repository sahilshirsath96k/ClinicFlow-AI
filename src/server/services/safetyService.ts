import type { EscalationStatus } from '../../shared/types.js';

export interface EmergencyEvaluation {
  isEmergency: boolean;
  flags: string[];
  escalationStatus: EscalationStatus;
  emergencyMessage: string | null;
}

const RED_FLAG_RULES: Array<{ label: string; patterns: RegExp[] }> = [
  {
    label: 'Severe chest pain or cardiac warning sign',
    patterns: [
      /\bchest\s+pain\b/i,
      /\bchest\s+tightness\b/i,
      /\bpressure\s+in\s+(my\s+)?chest\b/i,
      /\bcrushing\s+pain\b/i,
      /\bpain\s+radiating\s+to\s+(left\s+)?(arm|jaw|shoulder)\b/i,
    ],
  },
  {
    label: 'Serious breathing difficulty',
    patterns: [
      /\bdifficulty\s+breathing\b/i,
      /\bshortness\s+of\s+breath\b/i,
      /\btrouble\s+breathing\b/i,
      /\bcan'?t\s+breathe\b/i,
      /\bcannot\s+breathe\b/i,
      /\bgasping\s+for\s+air\b/i,
      /\bsevere\s+wheezing\b/i,
      /\blips\s+turning\s+blue\b/i,
    ],
  },
  {
    label: 'Possible stroke or acute neurological warning sign',
    patterns: [
      /\bface\s+droop(ing)?\b/i,
      /\bfacial\s+droop\b/i,
      /\barm\s+weakness\b/i,
      /\bsudden\s+weakness\s+on\s+one\s+side\b/i,
      /\bslurred\s+speech\b/i,
      /\bsudden\s+confusion\b/i,
      /\bsudden\s+numbness\b/i,
      /\bworst\s+headache\s+of\s+(my\s+)?life\b/i,
      /\bloss\s+of\s+consciousness\b/i,
      /\bunconscious\b/i,
      /\bseizure(s)?\b/i,
    ],
  },
  {
    label: 'Severe bleeding or acute allergic airway emergency',
    patterns: [
      /\bsevere\s+bleeding\b/i,
      /\buncontrolled\s+bleeding\b/i,
      /\bcoughing\s+up\s+blood\b/i,
      /\bvomiting\s+blood\b/i,
      /\bthroat\s+swelling\b/i,
      /\bswelling\s+of\s+(the\s+)?(tongue|throat|lips)\b/i,
      /\banaphylaxis\b/i,
    ],
  },
];

export function evaluateEmergencySigns(...texts: Array<string | undefined | null>): EmergencyEvaluation {
  const combined = texts
    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    .join(' \n ');

  if (!combined) {
    return {
      isEmergency: false,
      flags: [],
      escalationStatus: 'routine',
      emergencyMessage: null,
    };
  }

  const matchedFlags: string[] = [];
  for (const rule of RED_FLAG_RULES) {
    if (rule.patterns.some((re) => re.test(combined))) {
      matchedFlags.push(rule.label);
    }
  }

  if (matchedFlags.length === 0) {
    return {
      isEmergency: false,
      flags: [],
      escalationStatus: 'routine',
      emergencyMessage: null,
    };
  }

  return {
    isEmergency: true,
    flags: matchedFlags,
    escalationStatus: 'urgent_emergency',
    emergencyMessage:
      `URGENT EMERGENCY GUIDANCE: You reported symptoms that match predefined emergency warning signs (${matchedFlags.join('; ')}). ` +
      'Please call emergency medical services immediately (112 / 108 in India, or your local emergency number) or go to the nearest hospital emergency department right away. ' +
      'Do not wait for a routine clinic appointment. Note: This automated safety screen does not rule out an emergency and is not a medical diagnosis.',
  };
}
