import { useState } from 'react';
import { TimelineItem } from '../types.ts';
import { SEVERITY_STYLES } from './severityBadge.ts';

interface TimelineProps {
  items: TimelineItem[];
  selectedEvidenceId: string | null;
  onSelectEvidence: (id: string) => void;
}

export function Timeline({ items, selectedEvidenceId, onSelectEvidence }: TimelineProps) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <section className="frosted-panel rounded-2xl p-5">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="cursor-pointer w-full flex items-center justify-between text-left"
      >
        <div>
          <h2 className="text-base font-semibold text-[#0b2545]">
            2. Incident Timeline ({items.length})
          </h2>
          <p className="text-xs text-[#335c81]">
            Chronological milestones extracted from condensed evidence.
          </p>
        </div>
        <span className="text-xs font-semibold text-teal-800 px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200">
          {isOpen ? 'Collapse ▲' : 'Expand ▼'}
        </span>
      </button>

      {isOpen && (
        <div className="mt-4">
          {items.length === 0 ? (
            <p className="text-sm text-[#335c81]">No significant timeline events returned.</p>
          ) : (
            <ol className="relative border-l-2 border-teal-200 ml-2.5 space-y-3 pl-5">
              {items.map((item, idx) => {
                const sev = SEVERITY_STYLES[item.level] ?? SEVERITY_STYLES.UNKNOWN;
                const isSelected = selectedEvidenceId === item.evidenceId;

                return (
                  <li key={`${item.evidenceId}-${idx}`} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[27px] top-1.5 h-3 w-3 rounded-full ring-2 ring-white ${sev.dot}`}
                    />
                    <div className="rounded-xl bg-white/75 border border-teal-100 px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold border ${sev.badge}`}
                          >
                            {sev.label}
                          </span>
                          <span className="font-mono text-[#335c81]">{item.timestamp}</span>
                          <span className="font-semibold text-teal-900 bg-teal-50 px-2 py-0.5 rounded">
                            {item.service}
                          </span>
                        </div>
                        <p className="text-sm text-[#0b2545]">{item.event}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectEvidence(item.evidenceId)}
                        className={`cursor-pointer shrink-0 text-xs font-mono font-semibold px-2.5 py-1 rounded-lg border transition ${
                          isSelected
                            ? 'bg-teal-600 text-white border-teal-700'
                            : 'bg-teal-50 text-teal-900 border-teal-200 hover:bg-teal-100'
                        }`}
                      >
                        {item.evidenceId}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
