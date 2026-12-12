import { CondensedSummary, DEFAULT_TOKEN_BUDGET } from '../types.js';
import { parseLogs } from './parser.js';
import { groupEvents } from './grouper.js';
import { rankAndCondense } from './ranker.js';

/**
 * Runs deterministic log condensation (steps 1-6):
 * parse + redact -> group templates -> rank & pack within token budget.
 */
export function condenseLogs(
  rawText: string,
  tokenBudget: number = DEFAULT_TOKEN_BUDGET
): CondensedSummary {
  const parsed = parseLogs(rawText);
  const grouped = groupEvents(parsed.events);
  return rankAndCondense(rawText, parsed, grouped, tokenBudget);
}
