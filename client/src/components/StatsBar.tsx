import { PipelineStats } from '../types.ts';

interface StatsBarProps {
  stats: PipelineStats;
}

export function StatsBar({ stats }: StatsBarProps) {
  const cards = [
    {
      label: 'Compression',
      value: `${stats.tokenReductionPercent}% fewer tokens`,
      sub: `${stats.rawEstimatedTokens.toLocaleString()} → ${stats.summaryEstimatedTokens.toLocaleString()} est. tokens`,
    },
    {
      label: 'Log Grouping',
      value: `${stats.totalEvents.toLocaleString()} → ${stats.uniqueClusters} groups`,
      sub: `${stats.nonEmptyLines.toLocaleString()} lines (${stats.unparsedLines} raw fallback)`,
    },
    {
      label: 'Spike Onset',
      value: stats.spikeStart ? stats.spikeStart.replace('T', ' ').replace('Z', ' UTC') : 'None detected',
      sub: `${stats.includedClusters} ranked clues sent to LLM`,
    },
    {
      label: 'Privacy Scrubbing',
      value: `${stats.redactionsApplied} secret${stats.redactionsApplied === 1 ? '' : 's'} redacted`,
      sub: 'Masked before grouping & LLM',
    },
  ];

  return (
    <section aria-label="Pipeline statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((card) => (
        <div key={card.label} className="frosted-panel rounded-xl px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
            {card.label}
          </p>
          <p className="text-base font-bold text-[#0b2545] mt-0.5 truncate">{card.value}</p>
          <p className="text-xs text-[#335c81] mt-0.5">{card.sub}</p>
        </div>
      ))}
    </section>
  );
}
