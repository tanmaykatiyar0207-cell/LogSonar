import { useState } from 'react';
import { NextStep } from '../types.ts';

interface NextStepsProps {
  steps: NextStep[];
}

const PRIORITY_BADGE: Record<NextStep['priority'], string> = {
  high: 'bg-rose-100 text-rose-900 border-rose-300',
  medium: 'bg-amber-100 text-amber-900 border-amber-300',
  low: 'bg-teal-100 text-teal-900 border-teal-300',
};

export function NextSteps({ steps }: NextStepsProps) {
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  function toggleStep(idx: number) {
    setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }));
  }

  return (
    <section className="frosted-panel rounded-2xl p-5 space-y-3">
      <div>
        <h2 className="text-base font-semibold text-[#0b2545]">4. Next Debugging Steps</h2>
        <p className="text-xs text-[#335c81]">
          Concrete checks to confirm the root cause or verify mitigation.
        </p>
      </div>

      {steps.length === 0 ? (
        <p className="text-sm text-[#335c81]">No next steps provided.</p>
      ) : (
        <ul className="space-y-2.5">
          {steps.map((step, idx) => {
            const done = Boolean(checked[idx]);
            return (
              <li
                key={`${step.action}-${idx}`}
                className={`rounded-xl border px-4 py-3 transition ${
                  done
                    ? 'bg-teal-50/60 border-teal-200 opacity-75'
                    : 'bg-white/80 border-teal-200'
                }`}
              >
                <label className="cursor-pointer flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => toggleStep(idx)}
                    className="mt-1 h-4 w-4 accent-teal-600 rounded"
                  />
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded border ${
                          PRIORITY_BADGE[step.priority]
                        }`}
                      >
                        {step.priority}
                      </span>
                      <span
                        className={`text-sm font-semibold text-[#0b2545] ${
                          done ? 'line-through' : ''
                        }`}
                      >
                        {step.action}
                      </span>
                    </div>
                    <p className="text-xs text-[#335c81]">{step.reason}</p>
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
