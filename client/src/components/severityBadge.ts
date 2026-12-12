import { LogLevel } from '../types.ts';

export const SEVERITY_STYLES: Record<LogLevel, { badge: string; dot: string; label: string }> = {
  CRITICAL: {
    badge: 'bg-rose-100 text-rose-900 border-rose-300',
    dot: 'bg-rose-600',
    label: 'CRITICAL',
  },
  ERROR: {
    badge: 'bg-red-100 text-red-900 border-red-300',
    dot: 'bg-red-600',
    label: 'ERROR',
  },
  WARN: {
    badge: 'bg-amber-100 text-amber-900 border-amber-300',
    dot: 'bg-amber-500',
    label: 'WARN',
  },
  INFO: {
    badge: 'bg-sky-100 text-sky-900 border-sky-300',
    dot: 'bg-sky-500',
    label: 'INFO',
  },
  DEBUG: {
    badge: 'bg-slate-100 text-slate-700 border-slate-300',
    dot: 'bg-slate-400',
    label: 'DEBUG',
  },
  UNKNOWN: {
    badge: 'bg-slate-100 text-slate-700 border-slate-300',
    dot: 'bg-slate-500',
    label: 'UNKNOWN',
  },
};
