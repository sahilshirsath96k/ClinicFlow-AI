import { AppError } from './errors.js';
import type { SymptomSeverity } from '../../shared/types.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function assertString(value: unknown, field: string, minLen = 1, maxLen = 1000): string {
  if (typeof value !== 'string') {
    throw new AppError(`${field} must be a valid string`, 400, 'VALIDATION_ERROR');
  }
  const trimmed = value.trim();
  if (trimmed.length < minLen) {
    throw new AppError(`${field} is required (minimum ${minLen} characters)`, 400, 'VALIDATION_ERROR');
  }
  if (trimmed.length > maxLen) {
    throw new AppError(`${field} exceeds maximum length (${maxLen})`, 400, 'VALIDATION_ERROR');
  }
  return trimmed;
}

export function optionalString(value: unknown, maxLen = 2000): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    throw new AppError('Invalid text field provided', 400, 'VALIDATION_ERROR');
  }
  return value.trim().slice(0, maxLen);
}

export function assertEmail(value: unknown): string {
  const email = assertString(value, 'Email', 5, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) {
    throw new AppError('Please enter a valid email address', 400, 'VALIDATION_ERROR');
  }
  return email;
}

export function assertDateString(value: unknown, field = 'Date'): string {
  const s = assertString(value, field, 10, 10);
  if (!DATE_RE.test(s) || Number.isNaN(new Date(`${s}T00:00:00Z`).getTime())) {
    throw new AppError(`${field} must be in YYYY-MM-DD format`, 400, 'VALIDATION_ERROR');
  }
  return s;
}

export function assertSeverity(value: unknown): SymptomSeverity {
  if (value === 'Mild' || value === 'Moderate' || value === 'Severe') {
    return value;
  }
  throw new AppError('Severity must be Mild, Moderate, or Severe', 400, 'VALIDATION_ERROR');
}

export function assertPositiveInt(value: unknown, field: string, min = 0, max = 1000): number {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new AppError(`${field} must be an integer between ${min} and ${max}`, 400, 'VALIDATION_ERROR');
  }
  return num;
}

export function assertIsoTimestamp(value: unknown, field: string): string {
  const s = assertString(value, field, 10, 64);
  const ms = new Date(s).getTime();
  if (Number.isNaN(ms)) {
    throw new AppError(`${field} must be a valid ISO timestamp`, 400, 'VALIDATION_ERROR');
  }
  return new Date(ms).toISOString();
}
