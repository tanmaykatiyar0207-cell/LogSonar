import { RankedCluster, RootCauseHypothesis } from '../types.ts';
import { SEVERITY_STYLES } from './severityBadge.ts';

interface HypothesesProps {
  insufficientEvidence: boolean;
  summary: string;
  hypotheses: RootCauseHypothesis[];
  evidence: RankedCluster[];
  selectedEvidenceId: string | null;
  onSelectEvidence: (id: string) => void;
}

export function Hypotheses({
  insufficientEvidence,
  summary,
  hypotheses,
  evidence,
  selectedEvidenceId,
  onSelectEvidence,
}: HypothesesProps) {
  const activeCluster =
    evidence.find((e) => e.evidenceId === selectedEvidenceId) ?? evidence[0] ?? null;

  return (
    <section className="space-y-4">
      <div className="frosted-panel rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#0b2545]">
            3. Root-Cause Hypotheses
          </h2>
          <p className="text-sm text-[#335c81] mt-1">{summary}</p>
        </div>

        {insufficientEvidence ? (
          <div className="rounded-xl bg-amber-50/90 border border-amber-300 px-4 py-3 text-sm text-amber-950">
            <p className="font-semibold">Not enough evidence to determine a root cause.</p>
            <p className="text-xs mt-1 text-amber-900">
              LogSonar refuses to guess when logs lack a clear failure signal. Review the condensed
              evidence below or check the next steps to gather missing logs.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {hypotheses.map((hyp, index) => (
              <article
                key={`${hyp.title}-${index}`}
                className="rounded-xl bg-white/80 border border-teal-200 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-teal-600 text-white text-xs font-bold">
                      #{index + 1}
                    </span>
                    <h3 className="text-sm font-bold text-[#0b2545]">{hyp.title}</h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 rounded-full bg-teal-100 overflow-hidden">
                      <div
                        className="h-full bg-teal-600 rounded-full"
                        style={{ width: `${Math.min(100, Math.max(0, hyp.confidence))}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-teal-900">
                      {Math.round(hyp.confidence)}% confidence
                    </span>
                  </div>
                </div>

                <p className="text-sm text-[#335c81] leading-relaxed">{hyp.reasoning}</p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-xs font-medium text-[#335c81] mr-1">Evidence:</span>
                  {hyp.evidenceIds.map((id) => {
                    const isSelected = selectedEvidenceId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectEvidence(id)}
                        className={`cursor-pointer text-xs font-mono font-semibold px-2.5 py-0.5 rounded-md border transition ${
                          isSelected
                            ? 'bg-teal-600 text-white border-teal-700'
                            : 'bg-teal-50 text-teal-900 border-teal-200 hover:bg-teal-100'
                        }`}
                      >
                        {id}
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Evidence Inspector: verify every cited E# against real redacted log data */}
      {evidence.length > 0 && (
        <div className="frosted-panel rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#0b2545]">
                Condensed Evidence Inspector
              </h3>
              <p className="text-xs text-[#335c81]">
                Click any evidence badge above or below to verify the exact redacted log cluster.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {evidence.map((item) => {
                const isSelected = activeCluster?.evidenceId === item.evidenceId;
                return (
                  <button
                    key={item.evidenceId}
                    type="button"
                    onClick={() => onSelectEvidence(item.evidenceId)}
                    className={`cursor-pointer text-xs font-mono font-semibold px-2.5 py-1 rounded-lg border transition ${
                      isSelected
                        ? 'bg-teal-600 text-white border-teal-700'
                        : 'bg-white/80 text-[#0b2545] border-teal-200 hover:bg-teal-50'
                    }`}
                  >
                    {item.evidenceId} · {item.level} (×{item.count})
                  </button>
                );
              })}
            </div>
          </div>

          {activeCluster && (
            <div className="rounded-xl bg-white/85 border border-teal-200 p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-teal-900 bg-teal-100 px-2 py-0.5 rounded">
                  {activeCluster.evidenceId}
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-semibold border ${
                    (SEVERITY_STYLES[activeCluster.level] ?? SEVERITY_STYLES.UNKNOWN).badge
                  }`}
                >
                  {activeCluster.level}
                </span>
                <span className="font-semibold text-[#0b2545]">{activeCluster.service}</span>
                <span className="text-[#335c81]">count: {activeCluster.count}</span>
                <span className="text-[#335c81]">
                  lines {activeCluster.firstLineNumber}–{activeCluster.lastLineNumber}
                </span>
                {activeCluster.isPreSpikeWarning && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-semibold">
                    Pre-Spike Rare Warning
                  </span>
                )}
              </div>

              {activeCluster.firstSeen && (
                <p className="text-[#335c81] font-mono">
                  First seen: {activeCluster.firstSeen} · Last seen: {activeCluster.lastSeen}
                </p>
              )}

              <div>
                <p className="font-semibold text-[#0b2545] mb-1">Grouped Template:</p>
                <pre className="whitespace-pre-wrap break-words rounded-lg bg-cyan-50/70 border border-teal-100 p-2.5 font-mono text-[11px] text-[#0b2545]">
                  {activeCluster.template}
                </pre>
              </div>

              <div>
                <p className="font-semibold text-[#0b2545] mb-1">Redacted Example:</p>
                <pre className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 border border-slate-200 p-2.5 font-mono text-[11px] text-slate-800">
                  {activeCluster.exampleLine}
                </pre>
              </div>

              {activeCluster.stackTrace && (
                <div>
                  <p className="font-semibold text-[#0b2545] mb-1">Stack Trace:</p>
                  <pre className="whitespace-pre-wrap break-words rounded-lg bg-rose-50/70 border border-rose-200 p-2.5 font-mono text-[11px] text-rose-950">
                    {activeCluster.stackTrace}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
