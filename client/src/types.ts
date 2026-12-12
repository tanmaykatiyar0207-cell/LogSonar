export type LogLevel = 'CRITICAL' | 'ERROR' | 'WARN' | 'INFO' | 'DEBUG' | 'UNKNOWN';

export interface SampleLog {
  id: string;
  name: string;
  filename: string;
  content: string;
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

export interface RankedCluster {
  evidenceId: string;
  level: LogLevel;
  service: string;
  template: string;
  count: number;
  firstSeen: string | null;
  lastSeen: string | null;
  firstLineNumber: number;
  lastLineNumber: number;
  exampleLine: string;
  stackTrace?: string;
  score: number;
  isPreSpikeWarning: boolean;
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
