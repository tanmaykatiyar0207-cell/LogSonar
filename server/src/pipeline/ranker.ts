import {
  CondensedSummary,
  DEFAULT_TOKEN_BUDGET,
  GroupResult,
  LogCluster,
  LogEvent,
  LogLevel,
  ParseResult,
  RankedCluster,
} from '../types.js';

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

const SEVERITY_WEIGHT: Record<LogLevel, number> = {
  CRITICAL: 100,
  ERROR: 70,
  WARN: 40,
  INFO: 10,
  DEBUG: 5,
  UNKNOWN: 15,
};

interface SpikeAnchor {
  ms: number | null;
  iso: string | null;
  line: number | null;
}

/**
 * Finds the onset of the error spike by locating the earliest 10-second burst
 * of >=3 ERROR/CRITICAL events (or the earliest ERROR/CRITICAL event if sparse).
 */
export function detectSpikeStart(events: LogEvent[]): SpikeAnchor {
  const errEvents = events.filter((e) => e.level === 'ERROR' || e.level === 'CRITICAL');
  if (errEvents.length === 0) {
    return { ms: null, iso: null, line: null };
  }

  const timedErrors = errEvents
    .filter((e) => e.timestampMs !== null)
    .sort((a, b) => (a.timestampMs ?? 0) - (b.timestampMs ?? 0));

  if (timedErrors.length === 0) {
    const first = errEvents[0];
    return { ms: null, iso: null, line: first.lineNumber };
  }

  // Group errors into 10-second buckets to find where the burst begins
  const bucketCounts = new Map<number, LogEvent[]>();
  for (const ev of timedErrors) {
    const bucket = Math.floor((ev.timestampMs as number) / 10_000);
    const list = bucketCounts.get(bucket) ?? [];
    list.push(ev);
    bucketCounts.set(bucket, list);
  }

  const sortedBuckets = Array.from(bucketCounts.entries()).sort((a, b) => a[0] - b[0]);
  const burstBucket = sortedBuckets.find(([, list]) => list.length >= 3);
  const anchorEvent = burstBucket ? burstBucket[1][0] : timedErrors[0];
  const anchorMs = anchorEvent.timestampMs as number;

  // If a single CRITICAL/ERROR triggered within 15s before the burst, step back to it
  const leadError = timedErrors.find(
    (e) => (e.timestampMs as number) >= anchorMs - 15_000 && (e.timestampMs as number) <= anchorMs
  );

  const chosen = leadError ?? anchorEvent;
  return {
    ms: chosen.timestampMs,
    iso: chosen.timestamp,
    line: chosen.lineNumber,
  };
}

function isPreSpikeWarning(cluster: LogCluster, spike: SpikeAnchor): boolean {
  if (cluster.level !== 'WARN' || cluster.count > 3) return false;

  if (spike.ms !== null && cluster.firstSeenMs !== null) {
    const deltaSec = (spike.ms - cluster.firstSeenMs) / 1000;
    return deltaSec >= 0 && deltaSec <= 60;
  }

  if (spike.line !== null) {
    const deltaLines = spike.line - cluster.firstLineNumber;
    return deltaLines >= 0 && deltaLines <= 25;
  }

  return false;
}

function computeSpikeProximity(cluster: LogCluster, spike: SpikeAnchor): number {
  if (spike.ms !== null && cluster.firstSeenMs !== null) {
    const deltaSec = (cluster.firstSeenMs - spike.ms) / 1000;
    if (deltaSec >= -30 && deltaSec <= 10) {
      return Number((35 * Math.exp(-Math.abs(deltaSec) / 15)).toFixed(2));
    }
    if (deltaSec > 10) {
      return Number((15 * Math.exp(-deltaSec / 60)).toFixed(2));
    }
    return 0;
  }

  // Fallback for unparsed/un-timestamped events (e.g. kernel lines)
  if (spike.line !== null) {
    const deltaLines = Math.abs(cluster.firstLineNumber - spike.line);
    if (deltaLines <= 20) {
      return Number((30 * Math.exp(-deltaLines / 8)).toFixed(2));
    }
  }

  return 0;
}

function scoreCluster(cluster: LogCluster, spike: SpikeAnchor): RankedCluster {
  const severity = SEVERITY_WEIGHT[cluster.level];
  const rarityEligible = cluster.level !== 'INFO' && cluster.level !== 'DEBUG';
  const rarity = rarityEligible ? Number((25 / Math.sqrt(cluster.count)).toFixed(2)) : 0;
  const spikeProximity = computeSpikeProximity(cluster, spike);
  const preSpike = isPreSpikeWarning(cluster, spike);
  const preSpikeBonus = preSpike ? 25 : 0;

  const score = Number((severity + rarity + spikeProximity + preSpikeBonus).toFixed(2));

  return {
    ...cluster,
    evidenceId: '',
    score,
    isPreSpikeWarning: preSpike,
    scoreBreakdown: {
      severity,
      rarity,
      spikeProximity,
      preSpikeBonus,
    },
  };
}

function formatClusterForPrompt(c: RankedCluster): string {
  const lines = [
    `[${c.evidenceId}] level=${c.level} service=${c.service} count=${c.count} firstSeen=${c.firstSeen ?? 'unknown'} lastSeen=${c.lastSeen ?? 'unknown'}${c.isPreSpikeWarning ? ' tag=PRE_SPIKE_RARE_WARN' : ''}`,
    `template: ${c.template}`,
    `example: ${c.exampleLine.slice(0, 260)}`,
  ];
  if (c.stackTrace) {
    lines.push(`stackTrace:\n${c.stackTrace.slice(0, 600)}`);
  }
  return lines.join('\n');
}

function serializeEvidence(
  selected: RankedCluster[],
  spikeStart: string | null,
  totalEvents: number,
  uniqueClusters: number
): string {
  const header = [
    `SUMMARY_STATS: totalEvents=${totalEvents} uniqueClusters=${uniqueClusters} includedEvidence=${selected.length} spikeStart=${spikeStart ?? 'none_detected'}`,
    'EVIDENCE_CLUSTERS:',
  ].join('\n');

  const body = selected.map(formatClusterForPrompt).join('\n---\n');
  return `${header}\n${body}`;
}

/**
 * Ranks grouped clusters by severity, rarity, and proximity to spike onset,
 * preserves rare pre-spike warnings, and packs the top clusters into a token budget.
 */
export function rankAndCondense(
  rawText: string,
  parseResult: ParseResult,
  groupResult: GroupResult,
  tokenBudget: number = DEFAULT_TOKEN_BUDGET
): CondensedSummary {
  const spike = detectSpikeStart(parseResult.events);
  const scored = groupResult.clusters
    .map((c) => scoreCluster(c, spike))
    .sort((a, b) => b.score - a.score || a.firstLineNumber - b.firstLineNumber);

  // Guarantee slots for up to 3 rare pre-spike warnings first, then fill by rank
  const preSpikeWarnings = scored.filter((c) => c.isPreSpikeWarning).slice(0, 3);
  const remaining = scored.filter((c) => !preSpikeWarnings.includes(c));
  const candidateOrder = [...preSpikeWarnings, ...remaining];

  const selected: RankedCluster[] = [];
  const headerReserveTokens = 45;
  let usedTokens = headerReserveTokens;

  for (const item of candidateOrder) {
    const tentativeId = `E${selected.length + 1}`;
    const preview = formatClusterForPrompt({ ...item, evidenceId: tentativeId });
    const itemTokens = estimateTokens(preview) + 2;

    if (selected.length > 0 && usedTokens + itemTokens > tokenBudget) {
      continue;
    }

    selected.push(item);
    usedTokens += itemTokens;

    if (selected.length >= 20) break;
  }

  // Re-sort final selected list by score descending and assign final E1..En IDs
  selected.sort((a, b) => b.score - a.score || a.firstLineNumber - b.firstLineNumber);
  selected.forEach((item, index) => {
    item.evidenceId = `E${index + 1}`;
  });

  const serializedPromptData = serializeEvidence(
    selected,
    spike.iso,
    groupResult.totalEvents,
    groupResult.uniqueClusters
  );

  const rawEstimatedTokens = estimateTokens(rawText);
  const summaryEstimatedTokens = estimateTokens(serializedPromptData);
  const tokenReductionPercent =
    rawEstimatedTokens > 0
      ? Number(
          Math.max(0, ((rawEstimatedTokens - summaryEstimatedTokens) / rawEstimatedTokens) * 100).toFixed(1)
        )
      : 0;

  return {
    stats: {
      totalLines: parseResult.totalLines,
      nonEmptyLines: parseResult.nonEmptyLines,
      totalEvents: groupResult.totalEvents,
      uniqueClusters: groupResult.uniqueClusters,
      includedClusters: selected.length,
      unparsedLines: parseResult.unparsedLines,
      redactionsApplied: parseResult.redactionsApplied,
      rawEstimatedTokens,
      summaryEstimatedTokens,
      tokenReductionPercent,
      spikeStart: spike.iso,
    },
    evidence: selected,
    serializedPromptData,
  };
}
