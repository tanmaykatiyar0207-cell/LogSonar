export type LogLevel = 'CRITICAL' | 'ERROR' | 'WARN' | 'INFO' | 'DEBUG' | 'UNKNOWN';

export interface LogEvent {
  lineNumber: number;
  endLineNumber: number;
  timestamp: string | null;
  timestampMs: number | null;
  level: LogLevel;
  service: string;
  message: string;
  stackTrace?: string;
  parsed: boolean;
}

export interface ParseResult {
  events: LogEvent[];
  totalLines: number;
  nonEmptyLines: number;
  unparsedLines: number;
  redactionsApplied: number;
}

export interface LogCluster {
  clusterKey: string;
  level: LogLevel;
  service: string;
  template: string;
  count: number;
  firstSeen: string | null;
  lastSeen: string | null;
  firstSeenMs: number | null;
  lastSeenMs: number | null;
  firstLineNumber: number;
  lastLineNumber: number;
  exampleLine: string;
  stackTrace?: string;
}

export interface GroupResult {
  clusters: LogCluster[];
  totalEvents: number;
  uniqueClusters: number;
}

export interface RankedCluster extends LogCluster {
  evidenceId: string;
  score: number;
  isPreSpikeWarning: boolean;
  scoreBreakdown: {
    severity: number;
    rarity: number;
    spikeProximity: number;
    preSpikeBonus: number;
  };
}

export interface PipelineStats {
  totalLines: number;
  nonEmptyLines: number;
  totalEvents: number;
  uniqueClusters: number;
  includedClusters: number;
  unparsedLines: number;
  redactionsApplied: number;
  rawEstimatedTokens: number;
  summaryEstimatedTokens: number;
  tokenReductionPercent: number;
  spikeStart: string | null;
}

export interface CondensedSummary {
  stats: PipelineStats;
  evidence: RankedCluster[];
  serializedPromptData: string;
}

export interface TimelineItem {
  timestamp: string;
  level: LogLevel;
  service: string;
  event: string;
  evidenceId: string;
}

export interface RootCauseHypothesis {
  title: string;
  confidence: number;
  reasoning: string;
  evidenceIds: string[];
}

export interface NextStep {
  action: string;
  reason: string;
  priority: 'high' | 'medium' | 'low';
}

export interface AnalysisOutput {
  insufficientEvidence: boolean;
  summary: string;
  timeline: TimelineItem[];
  hypotheses: RootCauseHypothesis[];
  nextSteps: NextStep[];
}

export interface AnalyzeResponse {
  stats: PipelineStats;
  evidence: RankedCluster[];
  analysis: AnalysisOutput;
  validationWarnings: string[];
}

export const MAX_LOG_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_LOG_LINES = 20_000;
export const DEFAULT_TOKEN_BUDGET = 1800;
